import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CylinderGeometry,
  DoubleSide,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type Material,
  type Mesh,
} from "three";
import { useCafeSim } from "./cafeSimulation";
import { usePortal } from "./Portals";

const localPos = new Vector3();

/**
 * Cozy stylized rounded 3D hand for Juniper Coffee Point Mode (`👆 Chỉ tay` / `Q`).
 *
 * - Matches LingoLife's charming rounded character aesthetic (soft oval hand,
 *   sleek wristwatch, cream cuff, Siren-green sleeve, and subtle golden pointer
 *   spark when locked onto a learnable prop — no uncanny fingers).
 * - Automatically mirrors to the left hand when holding a coffee cup.
 * - Disposes all shared GPU resources on unmount with zero per-frame allocations.
 */
export function CafePointHand() {
  const { camera, gl } = useThree();
  const handRef = useRef<Group>(null);
  const sparkRef = useRef<Group>(null);
  const sparkRingRef = useRef<Mesh>(null);
  const raiseRef = useRef(0);
  const lockRef = useRef(0);

  const shared = useMemo(() => {
    const geos: BufferGeometry[] = [];
    const mats: Material[] = [];
    const regGeo = <T extends BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const regMat = <T extends Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const sleeveGeo = regGeo(new CylinderGeometry(0.036, 0.045, 0.19, 24));
    const cuffGeo = regGeo(new CylinderGeometry(0.033, 0.036, 0.028, 24));
    const buttonGeo = regGeo(new CylinderGeometry(0.0052, 0.0052, 0.003, 14));
    const wristGeo = regGeo(new CylinderGeometry(0.024, 0.028, 0.056, 22));
    const watchStrapGeo = regGeo(new TorusGeometry(0.0265, 0.004, 10, 26));
    const watchBezelGeo = regGeo(
      new CylinderGeometry(0.0145, 0.0145, 0.0055, 22),
    );
    const watchDialGeo = regGeo(
      new CylinderGeometry(0.0118, 0.0118, 0.0062, 20),
    );

    // Cute smooth rounded hand (Animal Crossing / cozy stylized silhouette)
    const handSphereGeo = regGeo(new SphereGeometry(0.036, 24, 20));
    const sparkCoreGeo = regGeo(new SphereGeometry(0.011, 16, 14));
    const sparkRingGeo = regGeo(new RingGeometry(0.017, 0.022, 24));

    const skinMat = regMat(
      new MeshStandardMaterial({
        color: "#e6b18a",
        roughness: 0.58,
        metalness: 0.02,
      }),
    );
    const sleeveMat = regMat(
      new MeshStandardMaterial({
        color: "#1c4a3e",
        roughness: 0.85,
      }),
    );
    const cuffMat = regMat(
      new MeshStandardMaterial({
        color: "#f4ebda",
        roughness: 0.72,
      }),
    );
    const leatherMat = regMat(
      new MeshStandardMaterial({
        color: "#3f271a",
        roughness: 0.62,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#d4af5a",
        roughness: 0.28,
        metalness: 0.78,
      }),
    );
    const dialMat = regMat(
      new MeshStandardMaterial({
        color: "#fbf7ee",
        roughness: 0.25,
      }),
    );
    const sparkCoreMat = regMat(
      new MeshBasicMaterial({
        color: "#fff0b3",
        transparent: true,
        opacity: 0.9,
      }),
    );
    const sparkRingMat = regMat(
      new MeshBasicMaterial({
        color: "#f5c85b",
        transparent: true,
        opacity: 0.75,
        side: DoubleSide,
      }),
    );

    return {
      geos,
      mats,
      sleeveGeo,
      cuffGeo,
      buttonGeo,
      wristGeo,
      watchStrapGeo,
      watchBezelGeo,
      watchDialGeo,
      handSphereGeo,
      sparkCoreGeo,
      sparkRingGeo,
      skinMat,
      sleeveMat,
      cuffMat,
      leatherMat,
      goldMat,
      dialMat,
      sparkCoreMat,
      sparkRingMat,
    };
  }, []);

  useEffect(() => {
    const dom = gl.domElement;
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const state = usePortal.getState();
      if (
        !state.pointMode ||
        state.talking ||
        state.inspectingId ||
        state.loading
      )
        return;
      const target = state.hoveredObject ?? state.focusedObject;
      if (target) {
        usePortal.setState({ inspectingId: target.id, hoveredObject: null });
      }
    };
    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointerup", onPointerUp);
    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointerup", onPointerUp);
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    };
  }, [gl, shared]);

  useFrame(({ clock }, rawDelta) => {
    const group = handRef.current;
    if (!group) return;
    const dt = Math.min(rawDelta, 0.05);
    const portal = usePortal.getState();
    const sim = useCafeSim.getState();

    const wantActive =
      portal.pointMode &&
      !portal.talking &&
      !portal.inspectingId &&
      !portal.loading;
    const hasTarget =
      wantActive && Boolean(portal.hoveredObject ?? portal.focusedObject);

    raiseRef.current = MathUtils.damp(
      raiseRef.current,
      wantActive ? 1 : 0,
      11,
      dt,
    );
    lockRef.current = MathUtils.damp(
      lockRef.current,
      hasTarget ? 1 : 0,
      10,
      dt,
    );

    if (raiseRef.current < 0.02) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const holdingCup =
      sim.playerOrderPhase === "HOLDING" ||
      sim.playerOrderPhase === "EMPTY_CUP";
    const side = holdingCup ? -1 : 1;
    const t = clock.elapsedTime;
    const bob = Math.sin(t * 2.4) * 0.005;
    const raise = raiseRef.current;
    const lock = lockRef.current;

    localPos.set(
      side * (0.215 - lock * 0.03),
      -0.46 + raise * 0.27 + lock * 0.025 + bob,
      -0.37 - lock * 0.055,
    );
    localPos.applyQuaternion(camera.quaternion).add(camera.position);

    group.position.copy(localPos);
    group.quaternion.copy(camera.quaternion);
    group.scale.set(side, 1, 1);
    group.rotateX(0.14 - (1 - raise) * 0.45 + lock * 0.06);
    group.rotateY(side * (-0.25 + lock * 0.08));
    group.rotateZ(side * 0.14);

    if (sparkRef.current) {
      sparkRef.current.visible = lock > 0.12;
      if (sparkRef.current.visible) {
        const pulse = 0.9 + Math.sin(t * 6.5) * 0.16;
        sparkRef.current.scale.setScalar(lock * pulse);
      }
    }
    if (sparkRingRef.current) {
      sparkRingRef.current.rotation.z = t * 2.2;
    }
  });

  return (
    <group ref={handRef} visible={false}>
      {/* Tailored Siren-Green sleeve */}
      <mesh
        geometry={shared.sleeveGeo}
        material={shared.sleeveMat}
        position={[0.008, -0.02, 0.148]}
        rotation={[Math.PI / 2 - 0.1, 0, -0.04]}
      />
      {/* Crisp cream cuff + brass button */}
      <mesh
        geometry={shared.cuffGeo}
        material={shared.cuffMat}
        position={[0.004, -0.012, 0.062]}
        rotation={[Math.PI / 2 - 0.1, 0, -0.04]}
      />
      <mesh
        geometry={shared.buttonGeo}
        material={shared.goldMat}
        position={[0.035, -0.01, 0.062]}
        rotation={[0, 0, Math.PI / 2]}
      />

      {/* Smooth wrist */}
      <mesh
        geometry={shared.wristGeo}
        material={shared.skinMat}
        position={[0.001, -0.008, 0.026]}
        rotation={[Math.PI / 2 - 0.06, 0, 0]}
      />

      {/* Minimalist leather + gold wristwatch */}
      <group position={[0.001, -0.008, 0.024]}>
        <mesh
          geometry={shared.watchStrapGeo}
          material={shared.leatherMat}
          scale={[1.05, 0.9, 1]}
        />
        <mesh
          geometry={shared.watchBezelGeo}
          material={shared.goldMat}
          position={[0, 0.023, 0]}
        />
        <mesh
          geometry={shared.watchDialGeo}
          material={shared.dialMat}
          position={[0, 0.0235, 0]}
        />
      </group>

      {/* Smooth stylized rounded hand */}
      <mesh
        geometry={shared.handSphereGeo}
        material={shared.skinMat}
        position={[0, -0.004, -0.022]}
        scale={[0.96, 0.86, 1.18]}
      />

      {/* Subtle golden pointer spark floating in front when locked onto a prop */}
      <group ref={sparkRef} position={[0, 0, -0.082]} visible={false}>
        <mesh geometry={shared.sparkCoreGeo} material={shared.sparkCoreMat} />
        <mesh
          ref={sparkRingRef}
          geometry={shared.sparkRingGeo}
          material={shared.sparkRingMat}
        />
      </group>
    </group>
  );
}
