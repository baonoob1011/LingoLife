import { Suspense, useEffect, useLayoutEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import {
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Resident } from "../Residents";
import { people } from "../people";
import { pharmacyActors, pharmacyZones } from "./layout";
import { pharmacyPresence } from "./presence";
import { PharmacyShelfProducts } from "./PharmacyProducts";
import { usePortal } from "../Portals";
import { npcToPerson } from "../npcPerson";

const ARCH_GLB = "/assets/3d/rooms/pharmacy-architecture.glb";
const BADGE_URL = "/assets/brands/longchau/textures/staff-uniform-badge.png";

/**
 * Builds all crisp blue English department signs in a single batched draw call.
 */
function DepartmentSigns() {
  const { geometry, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    const labels = [
      "VITAMINS & SUPPLEMENTS",
      "ORAL CARE",
      "MOTHER & BABY CARE",
      "PERSONAL CARE",
      "SKINCARE",
      "FIRST AID",
      "MEDICAL EQUIPMENT",
      "STAFF ONLY · STORAGE",
    ];
    labels.forEach((label, i) => {
      const y = i * 128;
      ctx.fillStyle = i === 7 ? "#0A369D" : "#1250DC";
      ctx.fillRect(0, y, 1024, 128);
      ctx.fillStyle = "#91CAFF";
      ctx.fillRect(0, y + 118, 1024, 10);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '900 58px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label, 512, y + 60, 960);
    });
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;

    const faces: PlaneGeometry[] = [];
    const addSign = (
      slotIdx: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      yaw: number,
    ) => {
      const p = new PlaneGeometry(w, h);
      const uv = p.attributes.uv;
      for (let i = 0; i < 4; i++) {
        uv.setXY(
          i,
          0.01 + 0.98 * uv.getX(i),
          1 - (slotIdx + 0.04 + 0.92 * (1 - uv.getY(i))) / 8,
        );
      }
      faces.push(p.rotateY(yaw).translate(x, y, z));
    };

    // Double-sided gondola department signs
    pharmacyZones
      .filter((z) => !z.vertical && !z.prescriptionOnly)
      .forEach((z, idx) => {
        addSign(idx, z.x, 2.08, z.z + 0.09, z.w - 0.12, 0.22, 0);
        addSign(idx, z.x, 2.08, z.z - 0.09, z.w - 0.12, 0.22, Math.PI);
      });

    // Medical Equipment glass cabinet sign (facing -X)
    addSign(6, 8.08, 2.26, -13.0, 5.0, 0.22, -Math.PI / 2);

    // Staff-Only Storage Room sign (facing +Z toward customers)
    addSign(7, 6.7, 2.65, -20.1, 1.65, 0.28, 0);

    const merged = mergeGeometries(faces);
    faces.forEach((f) => f.dispose());
    return { geometry: merged, texture: tex };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      texture.dispose();
    },
    [geometry, texture],
  );

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/**
 * FPT Long Chau staff uniform coat overlay with authentic brand logo badge texture.
 */
function PharmacistUniformOverlay({
  x,
  z,
  yaw,
  badgeMap,
}: {
  x: number;
  z: number;
  yaw: number;
  badgeMap: ReturnType<TextureLoader["load"]>;
}) {
  return (
    <group position={[x, 0, z]} rotation-y={yaw}>
      {/* Clean white pharmacist coat torso + blue Long Chau collar */}
      <mesh position={[0, 1.04, 0]}>
        <boxGeometry args={[0.42, 0.56, 0.25]} />
        <meshStandardMaterial color="#F8FBFF" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.32, 0.02]}>
        <boxGeometry args={[0.38, 0.09, 0.23]} />
        <meshStandardMaterial color="#1250DC" roughness={0.45} />
      </mesh>
      {/* Authentic FPT Long Chau uniform logo badge on chest */}
      <mesh position={[0.09, 1.15, 0.132]}>
        <planeGeometry args={[0.14, 0.14]} />
        <meshBasicMaterial map={badgeMap} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function PharmacyScene() {
  const { scene } = useLoader(GLTFLoader, ARCH_GLB);
  const badgeMap = useLoader(TextureLoader, BADGE_URL);
  const others = pharmacyPresence((s) => s.others);
  const npcs = usePortal((s) => s.visit?.npcs ?? []);

  useLayoutEffect(() => {
    badgeMap.colorSpace = SRGBColorSpace;
    badgeMap.anisotropy = 4;
    scene.traverse((child) => {
      if (child instanceof Mesh) {
        child.receiveShadow = true;
        const mats = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const m of mats) {
          if (m instanceof MeshStandardMaterial) {
            if (m.map) m.map.anisotropy = 8;
            if (m.emissiveMap) m.emissiveMap.anisotropy = 8;
          }
        }
      }
    });
  }, [scene, badgeMap]);

  return (
    <group>
      {/* Bright, clean clinical healthcare lighting (zero excessive dynamic pointLights) */}
      <hemisphereLight args={["#F5FAFF", "#DCE8F7", 1.35]} />
      <directionalLight
        position={[4, 10, -8]}
        intensity={0.85}
        color="#FFFFFF"
      />
      <directionalLight
        position={[-6, 8, -20]}
        intensity={0.55}
        color="#E6F1FF"
      />

      <primitive object={scene} dispose={null} />
      <DepartmentSigns />

      <Suspense fallback={null}>
        <PharmacyShelfProducts />
      </Suspense>

      {/* Pharmacy NPCs (Pharmacists, Customer Service, Cashier, Customers) */}
      {pharmacyActors.flatMap((actor, i) => {
        const npc = npcs.find(
          (item) =>
            item.npcCode ===
            `PHARMACY_${actor.id.replaceAll("-", "_").toUpperCase()}`,
        );
        if (!npc) return [];
        const person = npcToPerson(npc, i);
        const isPharmacist = npc.roleCode.includes("PHARMACIST");
        return [
          <group key={npc.id}>
            <Resident
              p={person}
              modelKey={npc.modelKey}
              pose={{
                shirtColor:
                  npc.npcType === "EMPLOYEE"
                    ? isPharmacist
                      ? "#F8FBFF"
                      : "#1250DC"
                    : undefined,
                carry: "none",
              }}
            />
            {actor.staff && (
              <PharmacistUniformOverlay
                x={person.x}
                z={person.z}
                yaw={person.yaw}
                badgeMap={badgeMap}
              />
            )}
          </group>,
        ];
      })}

      {/* Multiplayer room visitors */}
      {others.map((visitor, i) => (
        <Resident
          key={visitor.key}
          p={{
            ...people[(i + 6) % people.length],
            id: 240 + i,
            riding: false,
            x: visitor.pose.x,
            z: visitor.pose.z,
            yaw: visitor.pose.yaw,
            moving: false,
            state: visitor.pose.seat >= 0 ? "Sitting" : "Idle",
          }}
        />
      ))}
    </group>
  );
}
