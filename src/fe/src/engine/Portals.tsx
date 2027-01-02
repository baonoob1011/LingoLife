import type { InteriorLayout } from "../contracts/interior";
import type { CafeCatalogData } from "../contracts/cafeCatalog";
import { setInteriorColliders } from "./interior/layoutRuntime";
import { localInteriorModel } from "./interior/assetRegistry";
import { action, store, seats, setStoreInteriorLayout } from "./store/layout";
import { presence } from "./store/presence";
import { pharmacyAction, pharmacySeats, usePharmacy } from "./pharmacy/layout";
import { pharmacyPresence } from "./pharmacy/presence";
import { focusedGasObject } from "./gas/layout";
import { useGasSim } from "./gas/state";
import { cinemaAction, interact, useCinema, setCinema } from "./cinema/state";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BufferGeometry, Group, Material, MathUtils, type Camera } from "three";
import { create } from "zustand";
import {
  entrance,
  outside,
  portals,
  roomClear,
  type Building,
} from "./buildings";
import { cab } from "./ride";
import { motor, doorChime, enable } from "./sound";
import { Resident, type ResidentPose } from "./Residents";
import { conversation, syncOutdoorNpcSnapshot } from "./people";
import type { NpcDto } from "../contracts/npc";
import type { WorldEnterDto } from "../contracts/world";
import { npcToPerson } from "./npcPerson";
import { OUTDOOR_SCENE_CODE } from "./sceneCodes";
import { loadPortalResources, portalEntryError } from "./portalResources";
import { markPerformance, startPerformanceSpan } from "./performanceMarks";
const CafeInterior = lazy(() =>
  import("./CafeInterior").then((m) => ({ default: m.CafeInterior })),
);
import { PHARMACY_BRAND } from "./pharmacyBrand";
import { BARBER_BRAND } from "./barberBrand";
import { VINMEC_BRAND } from "./vinmecBrand";
import { HONDA_HEAD_BRAND } from "./hondaBrand";
import { PNJ_BRAND } from "./pnjBrand";
import { preloadRealCafeAssets } from "./RealCafeAssets";
import { startCafeLofi, stopCafeLofi } from "./lofi";
import {
  addStrawToPlayerDrink,
  disposePlayerCup,
  pickupPlayerDrink,
  resetCafeSimulation,
  simActors,
  sipPlayerDrink,
  takeTableDrinkOnStandUp,
  togglePlayerCupLid,
  useCafeSim,
} from "./cafeSimulation";
import {
  focusedCafeObject,
  configureCafeSeats,
  nearestCafeSeat,
  playerRoomPos,
  type CafeObjectAnchor,
  type CafeSeat,
} from "./cafeObjects";
import { localPlayerRuntime } from "./multiplayerRuntime";

type Visit = {
  building: Building;
  scene: Group;
  sceneId: number;
  npcs: NpcDto[];
  interior: InteriorLayout | null;
  cafeCatalog?: CafeCatalogData | null;
  back: [number, number, number];
};

type State = {
  visit?: Visit;
  outdoorNpcs: NpcDto[];
  npcError: string;
  loading: boolean;
  cafeReady: boolean;
  error: string;
  prompt: string;
  talking: boolean;
  talkTarget: "barista" | "server" | "ai";
  greeting: boolean;
  seated: CafeSeat | null;
  focusedObject: CafeObjectAnchor | null;
  hoveredObject: CafeObjectAnchor | null;
  inspectingId: string | null;
  learnedCafeObjectIds: string[];
  pointMode: boolean;
};
export const usePortal = create<State>(() => ({
  outdoorNpcs: [],
  npcError: "",
  loading: false,
  cafeReady: false,
  prompt: "",
  error: "",
  talking: false,
  talkTarget: "barista",
  greeting: false,
  seated: null,
  focusedObject: null,
  hoveredObject: null,
  inspectingId: null,
  learnedCafeObjectIds: [],
  pointMode: false,
}));
const update = usePortal.setState;

function applyInteriorLayout(
  building: Building,
  layout: InteriorLayout | null,
) {
  if (!building.room) return;
  setInteriorColliders(building.room.asset, layout);
  if (building.id === "cafe") configureCafeSeats(layout);
  if (building.id === "market") setStoreInteriorLayout(layout);
}

function loadSceneInterior(
  building: Building,
  sceneId: number,
  load: (sceneId: number) => Promise<InteriorLayout>,
): Promise<InteriorLayout | null> {
  const request = load(sceneId);
  if (building.id === "cafe" || building.id === "market") return request;
  // Legacy shops can still open while their optional layout is unavailable.
  return request.catch(() => null);
}

function waitForCafeReady(timeoutMs = 12000) {
  return new Promise<void>((resolve) => {
    const finish = () =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    if (usePortal.getState().cafeReady) {
      finish();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      unsub();
      window.clearTimeout(timer);
      finish();
    };
    const unsub = usePortal.subscribe((s) => {
      if (s.cafeReady || !s.visit) done();
    });
    const timer = window.setTimeout(done, timeoutMs);
  });
}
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

function loadBuildingScene(
  building: Building,
  layout: InteriorLayout | null,
): Promise<Group> {
  if (
    ["cafe", "market", "pharmacy", "gas-station", "cinema"].includes(
      building.id,
    )
  ) {
    return Promise.resolve(new Group());
  }
  const scene = layout?.scene;
  const shell = localInteriorModel(
    scene?.shellAssetUri,
    scene?.shellAssetType,
    scene?.shellAssetStatus,
  );
  return load(shell ?? building.fullInteriorAsset);
}

const close = (x: number, z: number, [a, b]: number[], r: number) =>
  Math.hypot(x - a, z - b) < r;

type ActionTarget =
  | { kind: "store"; label: string }
  | { kind: "pharmacy"; label: string }
  | { kind: "none"; label: "" }
  | { kind: "enter"; label: string }
  | { kind: "exit"; label: "Exit Building" }
  | { kind: "talk"; label: string }
  | { kind: "order-table"; label: string }
  | { kind: "stand"; label: "Stand Up" }
  | { kind: "sit"; label: string; seat: CafeSeat }
  | { kind: "pickup-drink"; label: string }
  | { kind: "grab-straw"; label: string }
  | { kind: "toss-cup"; label: string }
  | { kind: "inspect"; label: string; object: CafeObjectAnchor }
  | { kind: "inspect-gas"; label: string; objectId: string }
  | { kind: "cinema"; label: string };

function getPlayerXZ(camera: Camera): { x: number; z: number } {
  if (localPlayerRuntime.thirdPerson) {
    return { x: localPlayerRuntime.avatarX, z: localPlayerRuntime.avatarZ };
  }
  return camera.position;
}

function resolveAction(camera: Camera): ActionTarget {
  const { visit, loading, talking, inspectingId, seated } =
    usePortal.getState();
  if (
    loading ||
    talking ||
    inspectingId ||
    document.querySelector('[role="dialog"]') ||
    document.activeElement instanceof HTMLInputElement
  )
    return { kind: "none", label: "" };
  const { x, z } = getPlayerXZ(camera);
  if (!visit) {
    if (cab.phase !== "CRUISING") return { kind: "none", label: "" };
    const entry = entrance(x, z);
    return entry
      ? {
          kind: "enter",
          label:
            entry.id === "pharmacy"
              ? PHARMACY_BRAND.enterPrompt
              : entry.id === "barber-shop"
                ? BARBER_BRAND.enterPrompt
                : entry.id === "auto-repair"
                  ? HONDA_HEAD_BRAND.enterPrompt
                  : entry.id === VINMEC_BRAND.buildingId
                    ? VINMEC_BRAND.enterPrompt
                    : entry.id === PNJ_BRAND.buildingId
                      ? PNJ_BRAND.enterPrompt
                      : "Enter " + entry.name,
        }
      : { kind: "none", label: "" };
  }
  if (seated) {
    return { kind: "stand", label: "Stand Up" };
  }
  if (visit.building.id === "cinema") {
    const label = cinemaAction(x, z);
    if (!label) return { kind: "none", label: "" };
    if (label === "Exit Building")
      return { kind: "exit", label: "Exit Building" };
    return { kind: "cinema", label };
  }
  const room = visit.building.room!;
  if (visit.building.id === "market") {
    if (close(x, z, room.exit, 1.5)) {
      return { kind: "exit", label: "Exit Building" };
    }
    const seat = seats.find((s) => close(x, z, s.trigger, 0.77));
    if (seat) return { kind: "sit", label: "Sit down", seat };
    const label = action(x, z);
    if (label) return { kind: "store", label };
    return { kind: "none", label: "" };
  }
  if (visit.building.id === "pharmacy") {
    if (usePharmacy.getState().panel) return { kind: "none", label: "" };
    const seat = pharmacySeats.find((s) => close(x, z, s.trigger, 0.85));
    if (seat) return { kind: "sit", label: "Sit · " + seat.label, seat };
    const label = pharmacyAction(x, z);
    if (label) return { kind: "pharmacy", label };
    return close(x, z, room.exit, 1.6)
      ? { kind: "exit", label: "Exit Building" }
      : { kind: "none", label: "" };
  }
  if (close(x, z, room.exit, 1.5))
    return { kind: "exit", label: "Exit Building" };
  if (visit.building.id === "cafe") {
    const sim = useCafeSim.getState();
    if (
      sim.playerOrderPhase === "READY_AT_PICKUP" &&
      close(x, z, [0.22, -7.25], 1.45)
    ) {
      return {
        kind: "pickup-drink",
        label:
          sim.pagerNumber !== null
            ? `Pick up #${sim.pagerNumber} · ${sim.playerDrinkName}`
            : `Pick up ${sim.playerDrinkName}`,
      };
    }
    if (
      sim.playerOrderPhase === "HOLDING" &&
      !sim.playerHasStraw &&
      close(x, z, [5.1, -3.85], 1.5)
    ) {
      return { kind: "grab-straw", label: "Grab straw & napkin" };
    }
    if (
      sim.playerOrderPhase === "EMPTY_CUP" &&
      close(x, z, [5.1, -3.05], 1.5)
    ) {
      return { kind: "toss-cup", label: "Toss cup in Recycling Bin" };
    }
  }
  if (visit.building.id === "cafe" && usePortal.getState().pointMode) {
    const obj = focusedCafeObject(camera, true);
    if (obj)
      return {
        kind: "inspect",
        label: obj.label + " · Inspect",
        object: obj,
      };
  }
  if (close(x, z, room.talk, 1.65))
    return { kind: "talk", label: "Talk to " + room.role };
  if (visit.building.id === "cafe") {
    const seat = nearestCafeSeat(x, z);
    if (seat) return { kind: "sit", label: "Sit · " + seat.label, seat };
    const obj = focusedCafeObject(camera, false);
    if (obj)
      return { kind: "inspect", label: obj.label + " · Inspect", object: obj };
  }
  if (visit.building.id === "gas-station") {
    const gasObj = focusedGasObject(camera);
    if (gasObj)
      return {
        kind: "inspect-gas",
        label: gasObj.label + " · Inspect",
        objectId: gasObj.id,
      };
  }
  return { kind: "none", label: "" };
}

function safeExitPosition(
  building: Building,
  candidate?: [number, number],
): [number, number] {
  if (candidate && outside(candidate[0], candidate[1])) {
    return candidate;
  }
  const ex = building.entrancePortal[0];
  const ez = building.entrancePortal[1] - building.side * 0.75;
  return [ex, ez];
}

async function loadCafeCatalogSafely(
  loadCafeCatalog: (locale: string) => Promise<CafeCatalogData>,
  locale: string,
): Promise<CafeCatalogData | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await loadCafeCatalog(locale);
    } catch {
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      }
    }
  }
  return null;
}

export function Portals({
  worldEnter,
  loadNpcs,
  loadNpcsByCode,
  loadInterior,
  loadCafeCatalog,
  cafeLocale,
}: {
  worldReady?: boolean;
  worldEnter: WorldEnterDto;
  loadNpcs: (worldId: number, sceneId: number) => Promise<NpcDto[]>;
  loadNpcsByCode: (worldId: number, sceneCode: string) => Promise<NpcDto[]>;
  loadInterior: (sceneId: number) => Promise<InteriorLayout>;
  loadCafeCatalog: (locale: string) => Promise<CafeCatalogData>;
  cafeLocale: string;
}) {
  const camera = useThree((s) => s.camera);
  const activeVisit = usePortal((s) => s.visit);

  useEffect(() => {
    if (
      !activeVisit ||
      activeVisit.building.id !== "cafe" ||
      activeVisit.cafeCatalog
    ) {
      return;
    }
    let cancelled = false;
    const delays = [500, 1500, 3000];
    void (async () => {
      for (const delay of delays) {
        await new Promise((resolve) => window.setTimeout(resolve, delay));
        if (cancelled) return;
        try {
          const catalog = await loadCafeCatalog(cafeLocale);
          if (cancelled) return;
          update((state) =>
            state.visit &&
            state.visit.building.id === "cafe" &&
            !state.visit.cafeCatalog
              ? { visit: { ...state.visit, cafeCatalog: catalog } }
              : state,
          );
          return;
        } catch {
          // Retry on next backoff step.
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeVisit, loadCafeCatalog, cafeLocale]);
  useEffect(() => {
    let cancelled = false;
    const isOutdoor = worldEnter.sceneCode === OUTDOOR_SCENE_CODE;
    const isCafeScene = worldEnter.sceneCode === "cafe";
    update({ loading: true, npcError: "" });
    void Promise.all([
      loadNpcs(worldEnter.worldId, worldEnter.sceneId),
      isOutdoor
        ? Promise.resolve<NpcDto[] | null>(null)
        : loadNpcsByCode(worldEnter.worldId, OUTDOOR_SCENE_CODE),
    ])
      .then(async ([npcs, outdoorNpcs]) => {
        if (cancelled) return;
        if (isOutdoor) {
          if (!syncOutdoorNpcSnapshot(npcs)) {
            throw new Error(
              "Outdoor NPC catalog does not match the pedestrian runtime",
            );
          }
          update({ outdoorNpcs: npcs, npcError: "" });
          return;
        }
        const building = portals.find(
          (item) => item.id === worldEnter.sceneCode,
        );
        if (!building?.room) {
          throw new Error(
            `No building is registered for scene ${worldEnter.sceneCode}`,
          );
        }
        const interior = await loadSceneInterior(
          building,
          worldEnter.sceneId,
          loadInterior,
        );
        const cafeCatalog = isCafeScene
          ? await loadCafeCatalogSafely(loadCafeCatalog, cafeLocale)
          : null;
        if (cancelled) return;
        applyInteriorLayout(building, interior);
        const scene = await loadBuildingScene(building, interior);
        if (cancelled) return;
        if (!outdoorNpcs || !syncOutdoorNpcSnapshot(outdoorNpcs)) {
          throw new Error("Outdoor NPC catalog could not be restored");
        }
        update({
          visit: {
            building,
            scene,
            sceneId: worldEnter.sceneId,
            npcs,
            interior,
            cafeCatalog,
            back: [
              ...safeExitPosition(building),
              building.side === 1 ? Math.PI : 0,
            ],
          },
          outdoorNpcs: outdoorNpcs ?? [],
          npcError: "",
        });
      })
      .catch(() => {
        if (!cancelled) {
          update({ npcError: "NPC data could not be loaded for this scene." });
        }
      })
      .finally(() => {
        if (!cancelled) update({ loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [
    loadNpcs,
    loadNpcsByCode,
    loadInterior,
    loadCafeCatalog,
    cafeLocale,
    worldEnter,
  ]);
  useFrame(() => {
    const { visit, prompt, error, focusedObject } = usePortal.getState();
    if (visit) {
      if (visit.building.id === "market")
        Object.assign(presence.getState(), {
          x: camera.position.x,
          z: camera.position.z,
          yaw: camera.rotation.y,
        });
      if (visit.building.id === "pharmacy")
        pharmacyPresence.setState({
          x: camera.position.x,
          z: camera.position.z,
          yaw: camera.rotation.y,
        });
      playerRoomPos.x = camera.position.x;
      playerRoomPos.z = camera.position.z;
    }
    const target = resolveAction(camera);
    const nextObj = target.kind === "inspect" ? target.object : null;
    if (target.label !== prompt || nextObj?.id !== focusedObject?.id) {
      update({
        prompt: target.label,
        error: target.label ? error : "",
        focusedObject: nextObj,
      });
    }
  });
  useEffect(() => {
    let next = 0;
    async function key(e: KeyboardEvent) {
      const { visit, talking, inspectingId, seated } = usePortal.getState();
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
      if (e.code === "Escape") {
        if (useGasSim.getState().showExitSummary) {
          useGasSim.getState().dismissExitSummary();
          return;
        }
        if (inspectingId) {
          update({ inspectingId: null });
          return;
        }
        if (talking) {
          update({ talking: false });
          return;
        }
        if (seated) {
          takeTableDrinkOnStandUp(seated.id);
          camera.position.set(seated.standPos[0], 1.62, seated.standPos[1]);
          camera.rotation.x = 0;
          update({ seated: null });
          return;
        }
      }
      if (
        e.code === "KeyO" &&
        !e.repeat &&
        visit?.building.id === "cafe" &&
        !talking &&
        !inspectingId &&
        !(e.target instanceof HTMLInputElement)
      ) {
        if (togglePlayerCupLid()) {
          e.stopImmediatePropagation();
        }
        return;
      }
      if (
        e.code === "KeyF" &&
        !e.repeat &&
        visit?.building.id === "cafe" &&
        !talking &&
        !inspectingId &&
        !(e.target instanceof HTMLInputElement)
      ) {
        if (sipPlayerDrink()) {
          e.stopImmediatePropagation();
        }
        return;
      }
      if (
        e.code === "KeyQ" &&
        !e.repeat &&
        visit?.building.id === "cafe" &&
        !talking &&
        !inspectingId &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        update((s) => ({ pointMode: !s.pointMode }));
        e.stopImmediatePropagation();
        return;
      }
      if (e.code !== "KeyE" || e.repeat) return;
      const target = resolveAction(camera);
      if (target.kind === "none") return;
      e.stopImmediatePropagation();
      if (performance.now() < next) return;
      if (target.kind === "store") {
        store.setState({ panel: target.label });
        return;
      }
      if (target.kind === "pharmacy") {
        if (target.label === "Pick up Shopping Basket") {
          usePharmacy.setState({ basket: true });
        } else {
          usePharmacy.setState({ panel: target.label });
        }
        return;
      }
      if (target.kind === "cinema") {
        interact(target.label, camera);
        return;
      }
      if (target.kind === "pickup-drink") {
        pickupPlayerDrink();
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "grab-straw") {
        addStrawToPlayerDrink();
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "toss-cup") {
        disposePlayerCup();
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "order-table") {
        update({ talking: true, talkTarget: "server", greeting: false });
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "stand" && seated) {
        takeTableDrinkOnStandUp(seated.id);
        camera.position.set(seated.standPos[0], 1.62, seated.standPos[1]);
        camera.rotation.x = 0;
        update({ seated: null });
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "sit") {
        camera.position.set(...target.seat.seatPos);
        camera.rotation.set(0, target.seat.lookYaw, 0);
        update({ seated: target.seat, greeting: false });
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "inspect") {
        update({ inspectingId: target.object.id, greeting: false });
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "inspect-gas") {
        update({ inspectingId: target.objectId, greeting: false });
        next = performance.now() + 250;
        return;
      }
      if (target.kind === "talk") {
        update({ talking: true, talkTarget: "barista", greeting: false });
        return;
      }
      const { x, z } = getPlayerXZ(camera);
      const backYaw = localPlayerRuntime.thirdPerson
        ? localPlayerRuntime.lookYaw
        : camera.rotation.y;
      const building = entrance(x, z);
      const enteringCafe = !visit && building?.id === "cafe";
      const endCafeEntrySpan = enteringCafe
        ? startPerformanceSpan("cafe-entry")
        : undefined;
      if (enteringCafe) markPerformance("cafe-entry-request");
      enable();
      doorChime();
      motor(0, false);
      update({
        loading: true,
        prompt: "",
        error: "",
        npcError: "",
        seated: null,
        inspectingId: null,
        focusedObject: null,
        pointMode: false,
      });
      try {
        if (!enteringCafe) await new Promise((r) => setTimeout(r, 190));
        if (visit) {
          applyInteriorLayout(visit.building, null);
          const [rawA, rawB, yaw] = visit.back;
          const [a, b] = safeExitPosition(visit.building, [rawA, rawB]);
          const leavingGas = visit.building.id === "gas-station";
          camera.position.set(a, 1.62, b);
          camera.rotation.set(0, yaw, 0);
          usePharmacy.setState({ panel: "" });
          update({
            visit: undefined,
            greeting: false,
            cafeReady: false,
            npcError: "",
          });
          if (leavingGas) {
            useGasSim.getState().triggerExitSummaryIfNeeded();
          }
        } else if (building?.room) {
          if (building.worldId === null || building.interiorSceneId === null) {
            throw new Error("Building is missing its backend scene mapping");
          }
          const [resources, cafeCatalog] = await Promise.all([
            loadPortalResources(
              loadNpcs(building.worldId, building.interiorSceneId),
              loadInterior(building.interiorSceneId),
            ),
            enteringCafe
              ? loadCafeCatalogSafely(loadCafeCatalog, cafeLocale)
              : Promise.resolve(null),
          ]);
          const { npcs, interior, warning } = resources;
          update({ npcError: warning });
          const loadedScene = await loadBuildingScene(building, interior);
          applyInteriorLayout(building, interior);
          if (building.id === "cinema") {
            setCinema({ room: -1, panel: "", status: "", playing: false });
            update({
              visit: {
                building,
                scene: loadedScene,
                sceneId: building.interiorSceneId,
                npcs,
                interior,
                cafeCatalog,
                back: [x, z, backYaw],
              },
            });
            camera.position.set(0, 1.62, 7.6);
            camera.rotation.set(0, 0, 0);
          } else {
            if (enteringCafe) {
              preloadRealCafeAssets({ urgent: true });
              update({ cafeReady: false });
            }
            const room = building.room;
            const scene = loadedScene;
            const [a, b] = room.spawn;
            if (!roomClear(room, a, b)) throw Error("Blocked entrance");
            update({
              visit: {
                building,
                scene,
                sceneId: building.interiorSceneId,
                npcs,
                interior,
                cafeCatalog,
                back: [x, z, backYaw],
              },
            });
            if (enteringCafe) markPerformance("cafe-interior-visit-set");
            camera.position.set(a, 1.62, b);
            camera.rotation.set(0, 0, 0);
            if (enteringCafe) {
              await waitForCafeReady();
              markPerformance("cafe-entry-ready");
            }
          }
        }
        if (!enteringCafe) await new Promise((r) => setTimeout(r, 160));
      } catch (error) {
        update({ error: portalEntryError(error) });
      } finally {
        endCafeEntrySpan?.();
        next = performance.now() + 350;
        update({ loading: false });
      }
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [camera, loadNpcs, loadInterior, loadCafeCatalog, cafeLocale]);
  return null;
}

function shortestAngleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function Interior({
  visit,
  time = "Morning",
}: {
  visit: Visit;
  time?: string;
}) {
  const room = visit.building.room!;
  const isCafe = visit.building.id === "cafe";
  const talking = usePortal((s) => s.talking);
  const talkTarget = usePortal((s) => s.talkTarget);
  const greeting = usePortal((s) => s.greeting);
  const talkingToBarista = talking && talkTarget === "barista";
  const markCafeReady = useCallback(() => update({ cafeReady: true }), []);
  const staffNpc = visit.npcs.find(
    (npc) => npc.roleCode === "BARISTA" || npc.npcType === "EMPLOYEE",
  );
  const staff = useMemo(
    () => (staffNpc ? npcToPerson(staffNpc, 1) : null),
    [staffNpc],
  );
  const baristaPose = useRef<ResidentPose>({
    npcCode: staffNpc?.npcCode,
    carry: "none",
    shirtColor: isCafe ? "#1b4d3e" : undefined,
  });
  useEffect(() => {
    if (!isCafe) return;
    startCafeLofi();
    return () => {
      stopCafeLofi();
      resetCafeSimulation();
    };
  }, [isCafe]);
  useEffect(() => {
    conversation.person =
      staff && (talkingToBarista || greeting) ? staff : null;
    return () => {
      if (staff && conversation.person === staff) conversation.person = null;
    };
  }, [talkingToBarista, greeting, staff]);
  useFrame(({ camera }, rawDt) => {
    if (!staff) return;
    const dt = Math.min(rawDt, 0.05);
    if (
      isCafe &&
      simActors.baristaBusy &&
      (simActors.baristaAction === "brew" || (!talkingToBarista && !greeting))
    ) {
      const dx = simActors.baristaTargetX - staff.x;
      const dz = simActors.baristaTargetZ - staff.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) {
        baristaPose.current.carry = "none";
        const step = Math.min(dist, 1.35 * dt);
        staff.x += (dx / dist) * step;
        staff.z += (dz / dist) * step;
        staff.moving = true;
        staff.phase += dt * 7.2;
        const walkYaw = Math.atan2(dx, dz);
        staff.yaw = MathUtils.damp(
          staff.yaw,
          staff.yaw + shortestAngleDelta(staff.yaw, walkYaw),
          10,
          dt,
        );
      } else {
        staff.moving = false;
        baristaPose.current.carry =
          simActors.baristaAction === "brew"
            ? "brew"
            : simActors.baristaAction === "pos"
              ? "pos"
              : "none";
        staff.yaw = MathUtils.damp(
          staff.yaw,
          staff.yaw + shortestAngleDelta(staff.yaw, simActors.baristaTargetYaw),
          8,
          dt,
        );
        if (simActors.baristaTalking && conversation.person !== staff) {
          conversation.person = staff;
        } else if (!simActors.baristaTalking && conversation.person === staff) {
          conversation.person = null;
        }
      }
      return;
    }

    if (isCafe) {
      if (talkingToBarista || greeting) conversation.person = staff;
      else if (conversation.person === staff) conversation.person = null;
    }

    // Default / talking with player: return cleanly to center station & face player
    baristaPose.current.carry = "none";
    if (isCafe) {
      const dx = room.staff[0] - staff.x;
      const dz = room.staff[1] - staff.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) {
        const step = Math.min(dist, 1.45 * dt);
        staff.x += (dx / dist) * step;
        staff.z += (dz / dist) * step;
        staff.moving = true;
        staff.phase += dt * 7.0;
      } else {
        staff.moving = false;
      }
    } else {
      staff.moving = false;
    }
    const targetYaw = Math.atan2(
      camera.position.x - staff.x,
      camera.position.z - staff.z,
    );
    const delta = shortestAngleDelta(staff.yaw, targetYaw);
    staff.yaw = MathUtils.damp(staff.yaw, staff.yaw + delta, 8, dt);
  });
  return (
    <>
      {isCafe ? (
        <Suspense fallback={null}>
          <CafeInterior
            time={time}
            npcs={visit.npcs}
            layout={visit.interior}
            catalog={visit.cafeCatalog ?? null}
            onReady={markCafeReady}
          />
        </Suspense>
      ) : (
        <>
          <primitive object={visit.scene} dispose={null} />
          <hemisphereLight args={["#ffeed8", "#ffdcb4", 1.75]} />
          <pointLight
            position={[0, 3, -5]}
            intensity={visit.building.interiorLightingProfile.intensity}
            distance={13}
            color={visit.building.interiorLightingProfile.color}
          />
        </>
      )}
      {staff && (
        <Resident
          p={staff}
          modelKey={staffNpc?.modelKey}
          pose={isCafe ? baristaPose.current : undefined}
        />
      )}
    </>
  );
}
