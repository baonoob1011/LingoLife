import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Group } from "three";
import {
  prepareAvatarRig,
  resolveAvatarModelUrl,
} from "../../engine/avatarRig";
import type { PlayerCharacterDto } from "../auth/types";

function CharacterTurntable({
  character,
  modelUrl,
  avatarCode,
  yawOffset,
}: {
  character: PlayerCharacterDto;
  modelUrl: string;
  avatarCode: string;
  yawOffset: number;
}) {
  const model = useLoader(GLTFLoader, modelUrl);
  const groupRef = useRef<Group>(null);

  const rig = useMemo(
    () => prepareAvatarRig(model, modelUrl, avatarCode, character),
    [model, modelUrl, avatarCode, character],
  );

  useEffect(() => () => rig.dispose(), [rig]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    rig.playStudioPreview(delta);
    // Gentle turntable sway + user drag rotation
    groupRef.current.rotation.y = yawOffset + Math.sin(t * 0.55) * 0.14;
    groupRef.current.position.y = rig.isCustomModel
      ? -0.79
      : -0.78 + Math.sin(t * 2.1) * 0.012;
  });

  return (
    <group ref={groupRef} position={[0, -0.79, 0]}>
      <primitive object={rig.scene} dispose={null} />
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
  modelUrl,
  avatarCode,
  avatarLabel,
}: {
  character: PlayerCharacterDto;
  modelUrl?: string | null;
  avatarCode?: string | null;
  avatarLabel?: string | null;
}) {
  const [yaw, setYaw] = useState(0.18);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const resolvedUrl = resolveAvatarModelUrl(
    modelUrl ?? character.avatar?.modelUrl,
  );
  const resolvedCode =
    avatarCode ?? character.avatar?.code ?? "EXPLORER_CLASSIC";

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
        camera={{ position: [0, 0.02, 3.15], fov: 35 }}
      >
        <ambientLight intensity={0.85} />
        <directionalLight
          position={[2.5, 4.5, 3.5]}
          intensity={1.35}
          castShadow
        />
        <directionalLight
          position={[-3, 2, -2.5]}
          intensity={0.65}
          color="#a78bfa"
        />
        <StudioPedestal />
        <Suspense fallback={null}>
          <CharacterTurntable
            key={resolvedUrl}
            character={character}
            modelUrl={resolvedUrl}
            avatarCode={resolvedCode}
            yawOffset={yaw}
          />
        </Suspense>
      </Canvas>
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-center justify-between text-[11px] text-slate-300/85">
        <span className="rounded-full bg-slate-950/65 px-2.5 py-1 backdrop-blur-sm">
          {avatarLabel || (character.modelKey === "FEMALE" ? "Nữ" : "Nam")} ·{" "}
          {character.displayName || "Player"}
        </span>
        <span className="rounded-full bg-slate-950/65 px-2.5 py-1 backdrop-blur-sm">
          Kéo ngang để xoay 360°
        </span>
      </div>
    </div>
  );
}
