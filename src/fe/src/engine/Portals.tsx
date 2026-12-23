import { cinemaAction, interact, useCinema, setCinema } from "./cinema/state";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BufferGeometry, Material, Group } from "three";
import { create } from "zustand";
import { entrance, roomClear, type Building } from "./buildings";
import { cab } from "./ride";
import { motor, doorChime, enable } from "./sound";
import { Resident } from "./Residents";
import { people } from "./people";

type Visit = {
  building: Building;
  scene: Group;
  back: [number, number, number];
};
type State = {
  visit?: Visit;
  loading: boolean;
  error: string;
  prompt: string;
  talking: boolean;
};
export const usePortal = create<State>(() => ({
  loading: false,
  prompt: "",
  error: "",
  talking: false,
}));
const update = usePortal.setState;
const cache = new Map<string, Group>();
async function load(asset: string) {
  const hit = cache.get(asset);
  if (hit) return hit;
  const { scene } = await new GLTFLoader().loadAsync(asset);
  scene.traverse((o) => {
    o.receiveShadow = true;
    o.castShadow = true;
  });
  cache.set(asset, scene);
  if (cache.size > 2) {
    const [old, group] = cache.entries().next().value!;
    cache.delete(old);
    group.traverse((o) => {
      if ("geometry" in o && o.geometry instanceof BufferGeometry)
        o.geometry.dispose();
      if ("material" in o)
        for (const m of [o.material].flat())
          if (m instanceof Material) m.dispose();
    });
  }
  return scene;
}

const close = (x: number, z: number, [a, b]: number[], r: number) =>
  Math.hypot(x - a, z - b) < r;
function action(x: number, z: number) {
  const { visit, loading, talking } = usePortal.getState();
  if (
    loading ||
    talking ||
    document.querySelector('[role="dialog"]') ||
    document.activeElement instanceof HTMLInputElement
  )
    return "";
  if (!visit) {
    if (cab.phase !== "CRUISING") return "";
    const entry = entrance(x, z);
    return entry ? "Enter " + entry.name : "";
  }
  if (visit.building.id === "cinema") return cinemaAction(x, z);
  const room = visit.building.room!;
  if (close(x, z, room.exit, 1.5)) return "Exit Building";
  return close(x, z, room.talk, 1.65) ? "Talk to " + room.role : "";
}
export function Portals() {
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    const prompt = action(camera.position.x, camera.position.z);
    if (prompt !== usePortal.getState().prompt)
      update({ prompt, error: prompt ? usePortal.getState().error : "" });
  });
  useEffect(() => {
    let next = 0;
    async function key(e: KeyboardEvent) {
      const { visit, talking } = usePortal.getState();
      const cinema = visit?.building.id === "cinema";
      if (cinema && !e.repeat) {
        const { panel, room } = useCinema.getState();
        if (e.code === "Escape" && panel) {
          setCinema({ panel: "" });
          return;
        }
        if (
          e.code === "KeyP" &&
          room >= 0 &&
          !(e.target instanceof HTMLInputElement)
        ) {
          setCinema({ panel: panel ? "" : "Remote" });
          return;
        }
      }
      if (e.code === "Escape" && talking) {
        update({ talking: false });
        return;
      }
      if (e.code !== "KeyE" || e.repeat) return;
      const { x, z } = camera.position;
      const label = action(x, z);
      if (!label) return;
      e.stopImmediatePropagation();
      if (performance.now() < next) return;
      if (visit && label !== "Exit Building") {
        if (cinema) return interact(label, camera);
        update({ talking: true });
        return;
      }
      enable();
      doorChime();
      motor(0, false);
      update({ loading: true, prompt: "", error: "" });
      try {
        const building = entrance(x, z);
        await new Promise((r) => setTimeout(r, 190));
        if (visit) {
          const [a, b, yaw] = visit.back;
          camera.position.set(a, 1.62, b);
          camera.rotation.set(0, yaw, 0);
          update({ visit: undefined });
        } else if (building?.room) {
          if (building.id === "cinema") {
            setCinema({ room: -1, panel: "", status: "", playing: false });
            update({
              visit: {
                building,
                scene: new Group(),
                back: [x, z, camera.rotation.y],
              },
            });
            camera.position.set(0, 1.62, 7.6);
            camera.rotation.set(0, 0, 0);
          } else {
            const room = building.room;
            const scene = await load(building.fullInteriorAsset);
            const [a, b] = room.spawn;
            if (!roomClear(room, a, b)) throw Error("Blocked entrance");
            update({
              visit: { building, scene, back: [x, z, camera.rotation.y] },
            });
            camera.position.set(a, 1.62, b);
            camera.rotation.set(0, 0, 0);
          }
        }
        await new Promise((r) => setTimeout(r, 160));
      } catch {
        update({ error: "Unable to enter. Press E to retry." });
      } finally {
        next = performance.now() + 350;
        update({ loading: false });
      }
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [camera]);
  return null;
}
export function Interior({ visit }: { visit: Visit }) {
  const room = visit.building.room!;
  const staff = useMemo(
    () => ({
      ...people[1],
      id: 104 + visit.building.name.length,
      x: room.staff[0],
      z: room.staff[1],
      yaw: 0,
      moving: false,
      riding: false,
      state: "Idle" as const,
    }),
    [room, visit],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    staff.x = 0.42 * Math.sin(t * 0.65);
    staff.yaw = 0.22 * Math.sin(t * 0.65);
    staff.phase = t * 4;
    staff.moving = Math.abs(Math.cos(t * 0.65)) > 0.45;
  });
  return (
    <>
      <primitive object={visit.scene} dispose={null} />
      <hemisphereLight args={["#ffeed8", "#ffdcb4", 1.75]} />
      <pointLight
        position={[0, 3, -5]}
        intensity={visit.building.interiorLightingProfile.intensity}
        distance={13}
        color={visit.building.interiorLightingProfile.color}
      />
      <Resident p={staff} />
    </>
  );
}
