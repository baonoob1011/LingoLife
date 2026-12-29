import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Group, SkinnedMesh } from "three";
import { applyAvatarAppearance } from "../../engine/avatarAppearance";
import type { PlayerCharacterDto } from "../auth/types";

const SHARED_MODEL_URL = "/assets/3d/resident.glb";

function CharacterTurntable({
  character,
  yawOffset,
}: {
  character: PlayerCharacterDto;
  yawOffset: number;
}) {
  const model = useLoader(GLTFLoader, SHARED_MODEL_URL);
  const groupRef = useRef<Group>(null);

  const rig = useMemo(() => {
    const scene = clone(model.scene);
    const mesh = scene.getObjectByProperty(
      "isSkinnedMesh",
      true,
    ) as SkinnedMesh;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.geometry = mesh.geometry.clone();
    const appearance = applyAvatarAppearance(
      scene,
      mesh,
      "EXPLORER_CLASSIC",
      character,
    );
    return { scene, mesh, appearance };
  }, [model, character]);

  useEffect(
    () => () => {
      rig.appearance.dispose();
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton.dispose();
    },
    [rig],
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    // Gentle turntable sway + user drag rotation
    groupRef.current.rotation.y = yawOffset + Math.sin(t * 0.55) * 0.16;
    groupRef.current.position.y = -0.78 + Math.sin(t * 2.1) * 0.012;
  });

  return (
    <group ref={groupRef} position={[0, -0.78, 0]}>
      <primitive object={rig.scene} />
    </group>
  );
}

function StudioPedestal() {
  return (
    <group position={[0, -0.8, 0]}>
      <mesh receiveShadow position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.72, 0.8, 0.1, 36]} />
        <meshStandardMaterial
          color="#1e293b"
          roughness={0.45}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.62, 0.68, 36]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

export function CharacterPreview3D({
  character,
}: {
  character: PlayerCharacterDto;
}) {
  const [yaw, setYaw] = useState(0.28);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  return (
    <div
      className="relative h-[440px] w-full cursor-grab overflow-hidden rounded-2xl border border-primary/25 bg-[radial-gradient(circle_at_50%_42%,rgba(139,92,246,0.22),rgba(15,23,42,0.96)_72%)] active:cursor-grabbing lg:h-full lg:min-h-[580px]"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        setYaw((prev) => prev + dx * 0.012);
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        style={{ width: "100%", height: "100%", display: "block" }}
        camera={{ position: [0, 0.08, 3.25], fov: 35 }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight
          position={[2.5, 4.5, 3.5]}
          intensity={1.45}
          castShadow
        />
        <directionalLight
          position={[-3, 2, -2.5]}
          intensity={0.65}
          color="#a78bfa"
        />
        <StudioPedestal />
        <Suspense fallback={null}>
          <CharacterTurntable character={character} yawOffset={yaw} />
        </Suspense>
      </Canvas>
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-center justify-between text-[11px] text-slate-300/85">
        <span className="rounded-full bg-slate-950/65 px-2.5 py-1 backdrop-blur-sm">
          {character.modelKey === "FEMALE" ? "Nữ" : "Nam"} ·{" "}
          {character.displayName || "Player"}
        </span>
        <span className="rounded-full bg-slate-950/65 px-2.5 py-1 backdrop-blur-sm">
          Kéo ngang để xoay 360°
        </span>
      </div>
    </div>
  );
}
