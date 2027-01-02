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
import { CITY_OBJECTS, type CityObjectAnchor } from "./cityObjects";
import { usePortal } from "./Portals";

const HIT_RADIUS = 0.72;
const DISCOVERY_DISTANCE = 14.0;
const MAX_CLICK_DRAG_PX = 6;

/**
 * Interactive 3D hover highlight & click-to-inspect vocabulary overlay for
 * outdoor Maple City objects (buildings, streets, furniture, cathedral & royal park).
 *
 * Shares 3 geometries and 4 materials across all outdoor anchors and reads
 * camera distance imperatively in `useFrame` so walking never triggers React renders.
 */
export function CityObjectHighlights() {
  const { gl } = useThree();
  const beaconRefs = useRef<(Group | null)[]>([]);
  const dotRefs = useRef<(Mesh | null)[]>([]);
  const ringRefs = useRef<(Mesh | null)[]>([]);
  const lastCursorPointer = useRef(false);

  const shared = useMemo(() => {
    const hitGeo = new SphereGeometry(HIT_RADIUS, 8, 8);
    const dotGeo = new OctahedronGeometry(0.11, 0);
    const ringGeo = new RingGeometry(0.28, 0.36, 20);
    const hitMat = new MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const idleDotMat = new MeshStandardMaterial({
      color: "#f5c85b",
      emissive: "#d49a1e",
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.78,
    });
    const activeDotMat = new MeshStandardMaterial({
      color: "#ffe58f",
      emissive: "#ffbf2e",
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.96,
    });
    const ringMat = new MeshBasicMaterial({
      color: "#ffe082",
      transparent: true,
      opacity: 0.82,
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
    const busy =
      Boolean(state.visit) || state.talking || Boolean(state.inspectingId);
    const hoveredId = state.hoveredObject?.id ?? null;

    const wantPointer = !busy && hoveredId !== null;
    if (wantPointer !== lastCursorPointer.current) {
      lastCursorPointer.current = wantPointer;
      gl.domElement.style.cursor = wantPointer ? "pointer" : "";
    }

    const t = clock.elapsedTime;
    const learnedIds = state.learnedCafeObjectIds;
    for (let i = 0; i < CITY_OBJECTS.length; i += 1) {
      const obj = CITY_OBJECTS[i];
      const grp = beaconRefs.current[i];
      if (!grp) continue;
      if (busy || learnedIds.includes(obj.id)) {
        grp.visible = false;
        continue;
      }
      const dist = Math.hypot(
        camera.position.x - obj.pos[0],
        camera.position.z - obj.pos[2],
      );
      const isActive = hoveredId === obj.id;
      const showBeacon = isActive || dist < DISCOVERY_DISTANCE;
      grp.visible = showBeacon;
      if (!showBeacon) continue;

      const pulse = 1 + Math.sin(t * 3.1 + i * 0.5) * 0.14;
      const dot = dotRefs.current[i];
      if (dot) {
        const targetMat = isActive ? shared.activeDotMat : shared.idleDotMat;
        if (dot.material !== targetMat) dot.material = targetMat;
        dot.position.y = Math.sin(t * 2.2 + i) * 0.09;
        dot.scale.setScalar(isActive ? 1.45 * pulse : 0.9 * pulse);
      }
      const ring = ringRefs.current[i];
      if (ring) {
        ring.visible = isActive;
        if (isActive) {
          ring.rotation.z = t * 0.9;
          ring.scale.setScalar(1 + Math.sin(t * 4.2) * 0.08);
        }
      }
    }
  });

  function onHover(obj: CityObjectAnchor, entering: boolean) {
    const state = usePortal.getState();
    if (state.visit || state.talking || state.inspectingId) return;
    if (entering) {
      usePortal.setState({ hoveredObject: obj });
    } else if (state.hoveredObject?.id === obj.id) {
      usePortal.setState({ hoveredObject: null });
    }
  }

  function onInspect(obj: CityObjectAnchor) {
    const state = usePortal.getState();
    if (state.visit || state.talking || state.inspectingId) return;
    usePortal.setState({ inspectingId: obj.id, hoveredObject: null });
  }

  return (
    <group>
      {CITY_OBJECTS.map((obj, idx) => (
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
            visible={false}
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
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -0.14, 0]}
              visible={false}
            />
          </group>
        </group>
      ))}
    </group>
  );
}
