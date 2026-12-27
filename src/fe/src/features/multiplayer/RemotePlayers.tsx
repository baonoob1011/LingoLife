import { memo, useEffect, useMemo, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  CanvasTexture,
  Color,
  Frustum,
  MathUtils,
  Matrix4,
  Object3D,
  SkinnedMesh,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import {
  INTERPOLATION_DELAY_MS,
  interpolateRemotePlayer,
  multiplayerMetrics,
  remotePlayers,
  subscribeRoster,
  type RemotePlayerRuntime,
} from "../../engine/multiplayerRuntime";
import { worldSocket } from "./worldSocket";

const AVATAR_SHIRT_COLORS: Record<string, string> = {
  EXPLORER_CLASSIC: "#ef7141",
  MAPLE_BARISTA: "#8b5a3c",
  CITY_STUDENT: "#4f86c6",
  PARK_RUNNER: "#49a890",
  CINEMA_BUFF: "#91579d",
  GARDEN_ARTIST: "#d4a338",
};

const AVATAR_HAIR_TINT: Record<string, number> = {
  EXPLORER_CLASSIC: 1.0,
  MAPLE_BARISTA: 0.48,
  CITY_STUDENT: 0.35,
  PARK_RUNNER: 1.2,
  CINEMA_BUFF: 0.55,
  GARDEN_ARTIST: 1.15,
};

const SHARED_MODEL_URL = "/assets/3d/resident.glb";
const _projScreenMatrix = new Matrix4();
const _frustum = new Frustum();
const _tempPos = new Vector3();

function createNameplateSprite(label: string): {
  sprite: Sprite;
  dispose: () => void;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(18, 25, 36, 0.78)";
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 224, 185, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff7ec";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const safeText = label.length > 18 ? `${label.slice(0, 17)}…` : label;
    ctx.fillText(safeText, 128, 33);
  }
  const texture = new CanvasTexture(canvas);
  const material = new SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new Sprite(material);
  sprite.scale.set(1.2, 0.3, 1);
  sprite.position.set(0, 2.05, 0);
  return {
    sprite,
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

function updateLodWithHysteresis(
  current: 0 | 1 | 2 | 3,
  dist: number,
): 0 | 1 | 2 | 3 {
  if (current === 0)
    return dist > 17 ? (dist > 37 ? (dist > 62 ? 3 : 2) : 1) : 0;
  if (current === 1) return dist < 13 ? 0 : dist > 37 ? (dist > 62 ? 3 : 2) : 1;
  if (current === 2) return dist < 33 ? (dist < 13 ? 0 : 1) : dist > 62 ? 3 : 2;
  return dist < 58 ? (dist < 33 ? (dist < 13 ? 0 : 1) : 2) : 3;
}

const RemoteHumanCharacter = memo(function RemoteHumanCharacter({
  playerId,
}: {
  playerId: number;
}) {
  const model = useLoader(GLTFLoader, SHARED_MODEL_URL);
  const initial = remotePlayers.get(playerId);
  const avatarCode = initial?.avatarCode ?? "EXPLORER_CLASSIC";
  const displayName = initial?.characterName ?? `Player ${playerId}`;

  const rig = useMemo(() => {
    const scene = clone(model.scene);
    const mesh = scene.getObjectByProperty(
      "isSkinnedMesh",
      true,
    ) as SkinnedMesh;
    mesh.castShadow = true;
    mesh.geometry = mesh.geometry.clone();

    const colorAttr = mesh.geometry.getAttribute("color");
    const shirt = new Color(
      AVATAR_SHIRT_COLORS[avatarCode] ?? AVATAR_SHIRT_COLORS.EXPLORER_CLASSIC,
    );
    const hairTint = AVATAR_HAIR_TINT[avatarCode] ?? 1.0;
    if (colorAttr) {
      for (let i = 0; i < colorAttr.count; i++) {
        if (colorAttr.getX(i) > 0.92 && colorAttr.getY(i) < 0.4) {
          colorAttr.setXYZ(i, shirt.r, shirt.g, shirt.b);
        } else if (colorAttr.getX(i) > 0.6 && colorAttr.getY(i) < 0.45) {
          colorAttr.setXYZ(
            i,
            colorAttr.getX(i) * hairTint,
            colorAttr.getY(i) * hairTint,
            colorAttr.getZ(i) * hairTint,
          );
        }
      }
      colorAttr.needsUpdate = true;
    }

    const bone = (name: string): Object3D | undefined =>
      scene.getObjectByName(name) ?? undefined;
    const head = bone("Head");
    const armL = bone("ArmL");
    const armR = bone("ArmR");
    const thighL = bone("ThighL");
    const kneeL = bone("KneeL");
    const thighR = bone("ThighR");
    const kneeR = bone("KneeR");

    const nameplate = createNameplateSprite(displayName);
    scene.add(nameplate.sprite);
    scene.scale.setScalar(0.86);

    return {
      scene,
      mesh,
      head,
      legs: [
        [armL, thighL, kneeL],
        [armR, thighR, kneeR],
      ] as Array<
        [Object3D | undefined, Object3D | undefined, Object3D | undefined]
      >,
      nameplate,
    };
  }, [model, avatarCode, displayName]);

  useEffect(
    () => () => {
      rig.nameplate.dispose();
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton.dispose();
    },
    [rig],
  );

  useFrame(({ camera, clock }, dt) => {
    const player: RemotePlayerRuntime | undefined = remotePlayers.get(playerId);
    if (!player) {
      rig.scene.visible = false;
      return;
    }

    const renderTimeMs =
      worldSocket.getEstimatedServerTimeMs() - INTERPOLATION_DELAY_MS;
    interpolateRemotePlayer(player, renderTimeMs);

    const dx = camera.position.x - player.renderX;
    const dz = camera.position.z - player.renderZ;
    const dist = Math.hypot(dx, dz);

    player.lodLevel = updateLodWithHysteresis(player.lodLevel, dist);
    if (player.lodLevel === 3) {
      rig.scene.visible = false;
      return;
    }

    // Frustum culling without per-frame allocations
    _projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    _frustum.setFromProjectionMatrix(_projScreenMatrix);
    _tempPos.set(player.renderX, player.renderY + 1.0, player.renderZ);
    const inFrustum = dist < 4.0 || _frustum.containsPoint(_tempPos);
    rig.scene.visible = inFrustum;
    if (!inFrustum) return;

    // Shadow optimization: cast shadows only at LOD0
    rig.mesh.castShadow = player.lodLevel === 0;
    rig.nameplate.sprite.visible = player.lodLevel <= 1;

    const moving = player.anim === "WALKING" || player.anim === "RUNNING";
    const running = player.anim === "RUNNING";
    const jumping = player.anim === "JUMPING";

    if (moving) {
      player.walkPhase += dt * (running ? 11.5 : 7.5);
    }

    const bob = moving
      ? 0.042 * Math.abs(Math.sin(player.walkPhase))
      : 0.006 * Math.sin(clock.elapsedTime * 3 + playerId);
    rig.scene.position.set(
      player.renderX,
      player.renderY + bob,
      player.renderZ,
    );
    rig.scene.rotation.y = player.renderRotY + Math.PI;

    // Animation throttling by LOD: LOD0 every frame, LOD1 20Hz, LOD2 8Hz
    const nowMs = performance.now();
    const minInterval =
      player.lodLevel === 0 ? 0 : player.lodLevel === 1 ? 50 : 125;
    if (nowMs - player.lastAnimUpdateMs < minInterval) return;
    player.lastAnimUpdateMs = nowMs;

    if (rig.head) {
      rig.head.rotation.x = Math.sin(clock.elapsedTime * 3 + playerId) * 0.035;
    }
    const swing = moving
      ? Math.sin(player.walkPhase) * (running ? 0.85 : 0.55)
      : 0;

    rig.legs.forEach(([arm, thigh, knee], i) => {
      const stride = i ? swing : -swing;
      const damp = (cur: number, target: number) =>
        MathUtils.damp(cur, target, 14, Math.max(dt, 0.016));
      if (arm) {
        arm.rotation.x = damp(arm.rotation.x, jumping ? -0.9 : stride);
      }
      if (thigh) {
        thigh.rotation.x = damp(thigh.rotation.x, jumping ? -0.35 : -stride);
      }
      if (knee) {
        const targetKnee = jumping
          ? 0.6
          : moving
            ? Math.max(0, stride) * 0.7
            : 0;
        knee.rotation.x = damp(knee.rotation.x, targetKnee);
      }
    });
  });

  return <primitive object={rig.scene} dispose={null} />;
});

export function RemotePlayers() {
  const [playerIds, setPlayerIds] = useState<number[]>(() =>
    Array.from(remotePlayers.keys()),
  );

  useEffect(() => {
    const sync = () => setPlayerIds(Array.from(remotePlayers.keys()));
    sync();
    return subscribeRoster(sync);
  }, []);

  useFrame(({ gl }, delta) => {
    let visibleCount = 0;
    let activeRigs = 0;
    remotePlayers.forEach((p) => {
      if (p.lodLevel < 3) {
        visibleCount += 1;
        if (p.lodLevel <= 2) activeRigs += 1;
      }
    });
    multiplayerMetrics.visibleRemotePlayers = visibleCount;
    multiplayerMetrics.activeAnimRigs = activeRigs;
    multiplayerMetrics.drawCalls = gl.info.render.calls;
    multiplayerMetrics.triangles = gl.info.render.triangles;
    multiplayerMetrics.frameTimeMs = Math.round(delta * 10000) / 10;
    multiplayerMetrics.fps = delta > 0 ? Math.round(1 / delta) : 60;
  });

  return (
    <group userData={{ mapExclude: true }}>
      {playerIds.map((id) => (
        <RemoteHumanCharacter key={id} playerId={id} />
      ))}
    </group>
  );
}
