import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  type Group,
  type Mesh,
} from "three";
import { CAFE_OBJECTS, type CafeObjectAnchor } from "./cafeObjects";
import { usePortal } from "./Portals";

const HIT_RADIUS = 0.42;
const DISCOVERY_DISTANCE = 4.6;
const MAX_CLICK_DRAG_PX = 6;

/**
 * Interactive 3D hover highlight & click-to-inspect overlay for all learnable
 * Juniper Coffee props (FR-13).
 *
 * Performance:
 * - Shares 3 geometries and 4 materials across all 14 props (7 GPU objects instead
 *   of 84) with explicit GPU disposal on unmount.
 * - Reads gaze/hover state imperatively inside `useFrame` so camera movement never
 *   triggers React reconciliations.
 */
export function CafeObjectHighlights() {
  const { gl } = useThree();
  const beaconRefs = useRef<(Group | null)[]>([]);
  const dotRefs = useRef<(Mesh | null)[]>([]);
  const ringRefs = useRef<(Mesh | null)[]>([]);
  const lastCursorPointer = useRef(false);

  const shared = useMemo(() => {
    const hitGeo = new SphereGeometry(HIT_RADIUS, 10, 10);
    const dotGeo = new OctahedronGeometry(0.042, 0);
    const ringGeo = new RingGeometry(0.16, 0.21, 24);
    const hitMat = new MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const idleDotMat = new MeshStandardMaterial({
      color: "#f5c85b",
      emissive: "#d49a1e",
      emissiveIntensity: 1.05,
      transparent: true,
      opacity: 0.72,
    });
    const activeDotMat = new MeshStandardMaterial({
      color: "#ffe58f",
      emissive: "#ffbf2e",
      emissiveIntensity: 2.1,
      transparent: true,
      opacity: 0.95,
    });
    const ringMat = new MeshBasicMaterial({
      color: "#ffe082",
      transparent: true,
      opacity: 0.78,
      side: DoubleSide,
    });
    return {
      hitGeo,
      dotGeo,
      ringGeo,
      hitMat,
      idleDotMat,
      activeDotMat,
      ringMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      gl.domElement.style.cursor = "";
      usePortal.setState({ hoveredObject: null });
      shared.hitGeo.dispose();
      shared.dotGeo.dispose();
      shared.ringGeo.dispose();
      shared.hitMat.dispose();
      shared.idleDotMat.dispose();
      shared.activeDotMat.dispose();
      shared.ringMat.dispose();
    };
  }, [gl, shared]);

  useFrame(({ camera, clock }) => {
    const state = usePortal.getState();
    const busy = state.talking || Boolean(state.inspectingId);
    const hoveredId = state.hoveredObject?.id ?? null;
    const activeId = hoveredId ?? state.focusedObject?.id ?? null;

    const wantPointer = !busy && hoveredId !== null;
    if (wantPointer !== lastCursorPointer.current) {
      lastCursorPointer.current = wantPointer;
      gl.domElement.style.cursor = wantPointer ? "pointer" : "";
    }

    const t = clock.elapsedTime;
    const learnedIds = state.learnedCafeObjectIds;
    CAFE_OBJECTS.forEach((obj, i) => {
      const grp = beaconRefs.current[i];
      if (!grp) return;
      if (learnedIds.includes(obj.id)) {
        grp.visible = false;
        return;
      }
      const dist = Math.hypot(
        camera.position.x - obj.pos[0],
        camera.position.z - obj.pos[2],
      );
      const isActive = !busy && activeId === obj.id;
      const showBeacon = !busy && (isActive || dist < DISCOVERY_DISTANCE);
      grp.visible = showBeacon;
      if (!showBeacon) return;

      const pulse = 1 + Math.sin(t * 3.4 + i * 0.7) * 0.14;
      const dot = dotRefs.current[i];
      if (dot) {
        const targetMat = isActive ? shared.activeDotMat : shared.idleDotMat;
        if (dot.material !== targetMat) dot.material = targetMat;
        dot.position.y = Math.sin(t * 2.4 + i) * 0.045;
        dot.scale.setScalar(isActive ? 1.45 * pulse : 0.88 * pulse);
      }
      const ring = ringRefs.current[i];
      if (ring) {
        ring.visible = isActive;
        if (isActive) {
          ring.rotation.z = t * 0.9;
          ring.scale.setScalar(1 + Math.sin(t * 4.2) * 0.08);
        }
      }
    });
  });

  function onHover(obj: CafeObjectAnchor, entering: boolean) {
    const state = usePortal.getState();
    if (state.talking || state.inspectingId) return;
    if (entering) {
      usePortal.setState({ hoveredObject: obj });
    } else if (state.hoveredObject?.id === obj.id) {
      usePortal.setState({ hoveredObject: null });
    }
  }

  function onInspect(obj: CafeObjectAnchor) {
    const state = usePortal.getState();
    if (state.talking || state.inspectingId) return;
    usePortal.setState({ inspectingId: obj.id, hoveredObject: null });
  }

  return (
    <group>
      {CAFE_OBJECTS.map((obj, idx) => (
        <group key={obj.id} position={obj.pos}>
          <mesh
            geometry={shared.hitGeo}
            material={shared.hitMat}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(obj, true);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              onHover(obj, false);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta > MAX_CLICK_DRAG_PX) return;
              onInspect(obj);
            }}
          />

          <group
            ref={(el) => {
              beaconRefs.current[idx] = el;
            }}
            position={[0, 0.28, 0]}
          >
            <mesh
              ref={(el) => {
                dotRefs.current[idx] = el;
              }}
              geometry={shared.dotGeo}
              material={shared.idleDotMat}
            />
            <mesh
              ref={(el) => {
                ringRefs.current[idx] = el;
              }}
              geometry={shared.ringGeo}
              material={shared.ringMat}
              position={[0, -0.24, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              visible={false}
            />
          </group>
        </group>
      ))}
    </group>
  );
}
