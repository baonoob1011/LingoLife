import { create } from "zustand";

export type DayPhaseName = "Morning" | "Noon" | "Sunset" | "Night";

/** Full 24-hour Minecraft-style loop duration in real-time seconds (5 minutes). */
export const DAY_CYCLE_DURATION_SECONDS = 300;

/**
 * Canonical phase offsets `[0, 1)` for each named period so clicking the HUD
 * time button jumps cleanly through Morning -> Noon -> Sunset -> Night -> Morning
 * while the continuous 5-minute cycle keeps advancing from that point.
 *
 * Clock mapping: phase `0.0` = 06:00 (Morning), `0.25` = 12:00 (Noon),
 * `0.50` = 18:00 (Sunset), `0.75` = 00:00 (Night).
 */
export const DAY_PHASE_OFFSETS: Readonly<Record<DayPhaseName, number>> = {
  Morning: 0.0,
  Noon: 0.25,
  Sunset: 0.5,
  Night: 0.75,
};

export const DAY_PHASE_ORDER: readonly DayPhaseName[] = [
  "Morning",
  "Noon",
  "Sunset",
  "Night",
];

/**
 * Streetlamps, building windows, park lanterns, shop signs, and vehicle
 * headlights turn on from dusk (~18:15, phase 0.51) until dawn (~05:45, phase 0.99).
 */
export const NIGHT_LIGHTS_START_PHASE = 0.51;

export const NIGHT_LIGHTS_END_PHASE = 0.99;

export type Vec3Tuple = readonly [number, number, number];

export interface DayCycleSample {
  phase: number;

  phaseName: DayPhaseName;

  lightsOn: boolean;

  /** Smooth `[0, 1]` factor indicating how dark/night-time the sky is. */
  nightFactor: number;

  /** Opacity `[0, 1]` for twinkling night stars in the sky dome. */
  starOpacity: number;

  /** 24-hour formatted clock string (`HH:MM`). */
  clockText: string;

  /** Quarter-hour bucket index (`0..95`) to throttle HUD clock updates. */
  clockStep: number;

  horizonColor: string;

  zenithColor: string;

  cloudColor: string;

  hemiGroundColor: string;

  hemiIntensity: number;

  dirLightColor: string;

  dirLightIntensity: number;

  /** Normalized sun direction vector in world space. */
  sunDirection: Vec3Tuple;

  /** Normalized moon direction vector in world space (opposite the sun). */
  moonDirection: Vec3Tuple;

  /** World-space position of the active directional light (sun by day, moon by night). */
  dirLightPosition: Vec3Tuple;
}

interface SkyKeyframe {
  phase: number;

  horizon: readonly [number, number, number];

  zenith: readonly [number, number, number];

  cloud: readonly [number, number, number];

  hemiGround: readonly [number, number, number];

  hemiIntensity: number;

  dirColor: readonly [number, number, number];

  dirIntensity: number;
}

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    ((1 << 24) | (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b))
      .toString(16)
      .slice(1)
  );
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpRgbHex(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): string {
  return rgbToHex(
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
  );
}

const SKY_KEYFRAMES: readonly SkyKeyframe[] = [
  // 06:00 — Fresh Morning (matches existing Morning palette)
  {
    phase: 0.0,
    horizon: hexToRgb("#d1e5ec"),
    zenith: hexToRgb("#4c99dd"),
    cloud: hexToRgb("#fffaf0"),
    hemiGround: hexToRgb("#ffe3cb"),
    hemiIntensity: 1.65,
    dirColor: hexToRgb("#fff1d5"),
    dirIntensity: 1.65,
  },
  // 12:00 — Bright Noon
  {
    phase: 0.25,
    horizon: hexToRgb("#c9e6f6"),
    zenith: hexToRgb("#267dcc"),
    cloud: hexToRgb("#ffffff"),
    hemiGround: hexToRgb("#ffe3cb"),
    hemiIntensity: 2.3,
    dirColor: hexToRgb("#fff7e6"),
    dirIntensity: 2.3,
  },
  // 16:30 — Warm Late Afternoon
  {
    phase: 0.4375,
    horizon: hexToRgb("#f2d7bc"),
    zenith: hexToRgb("#4c82c2"),
    cloud: hexToRgb("#fff4e4"),
    hemiGround: hexToRgb("#ffdcb8"),
    hemiIntensity: 1.7,
    dirColor: hexToRgb("#ffe2b8"),
    dirIntensity: 1.65,
  },
  // 18:00 — Golden Sunset
  {
    phase: 0.5,
    horizon: hexToRgb("#ffd2a6"),
    zenith: hexToRgb("#687ab6"),
    cloud: hexToRgb("#fff0dc"),
    hemiGround: hexToRgb("#e8b896"),
    hemiIntensity: 1.18,
    dirColor: hexToRgb("#ffbd78"),
    dirIntensity: 1.18,
  },
  // 19:30 — Deep Dusk / Twilight (lights are ON)
  {
    phase: 0.5625,
    horizon: hexToRgb("#4d567a"),
    zenith: hexToRgb("#151f42"),
    cloud: hexToRgb("#586485"),
    hemiGround: hexToRgb("#48556e"),
    hemiIntensity: 0.72,
    dirColor: hexToRgb("#9bb6f5"),
    dirIntensity: 0.65,
  },
  // 00:00 — Midnight
  {
    phase: 0.75,
    horizon: hexToRgb("#344766"),
    zenith: hexToRgb("#09132c"),
    cloud: hexToRgb("#3f5171"),
    hemiGround: hexToRgb("#3a465c"),
    hemiIntensity: 0.55,
    dirColor: hexToRgb("#aabfff"),
    dirIntensity: 0.55,
  },
  // 04:30 — Pre-dawn Blue Hour
  {
    phase: 0.9375,
    horizon: hexToRgb("#58688c"),
    zenith: hexToRgb("#1c2f59"),
    cloud: hexToRgb("#7f89a6"),
    hemiGround: hexToRgb("#7d7882"),
    hemiIntensity: 0.78,
    dirColor: hexToRgb("#d9c8e8"),
    dirIntensity: 0.72,
  },
  // 05:30 — Sunrise Glow
  {
    phase: 0.9792,
    horizon: hexToRgb("#f4c59e"),
    zenith: hexToRgb("#4e7ab8"),
    cloud: hexToRgb("#ffebd6"),
    hemiGround: hexToRgb("#f2cfb3"),
    hemiIntensity: 1.25,
    dirColor: hexToRgb("#ffd9ad"),
    dirIntensity: 1.2,
  },
];

export function normalizePhase(phase: number): number {
  const mod = phase % 1;
  return mod < 0 ? mod + 1 : mod;
}

export interface ServerWorldTimeSync {
  dayCycleEpochMs: number;

  dayCycleDurationSeconds: number;

  serverTimeMs: number;
}

export function computePhaseFromEpoch(
  nowMs: number,
  epochMs: number,
  durationSeconds: number,
): number {
  const durationMs =
    (durationSeconds > 0 ? durationSeconds : DAY_CYCLE_DURATION_SECONDS) * 1000;
  return normalizePhase((nowMs - epochMs) / durationMs);
}

export function getPhaseName(phase: number): DayPhaseName {
  const p = normalizePhase(phase);
  // 05:30 (0.9792) .. 10:30 (0.1875) -> Morning
  if (p < 0.1875 || p >= 0.9792) return "Morning";
  // 10:30 (0.1875) .. 16:30 (0.4375) -> Noon
  if (p < 0.4375) return "Noon";
  // 16:30 (0.4375) .. 19:30 (0.5625) -> Sunset
  if (p < 0.5625) return "Sunset";
  // 19:30 (0.5625) .. 05:30 (0.9792) -> Night
  return "Night";
}

export function areLightsOn(phase: number): boolean {
  const p = normalizePhase(phase);
  return p >= NIGHT_LIGHTS_START_PHASE && p < NIGHT_LIGHTS_END_PHASE;
}

export function formatPhaseClock(phase: number): {
  clockText: string;
  clockStep: number;
} {
  const p = normalizePhase(phase);
  const totalMinutes = Math.floor(((6 + p * 24) % 24) * 60);
  const roundedMinutes = Math.floor(totalMinutes / 15) * 15;
  const hours = Math.floor(roundedMinutes / 60) % 24;
  const minutes = roundedMinutes % 60;
  const clockStep = Math.floor(roundedMinutes / 15);
  return {
    clockText: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    clockStep,
  };
}

/**
 * Pure, allocation-light sampler for any normalized phase `[0, 1)`.
 * Computes smooth Minecraft-like sun/moon arcs, sky colors, stars, and lighting.
 */
export function sampleDayCycle(rawPhase: number): DayCycleSample {
  const phase = normalizePhase(rawPhase);

  // Locate surrounding keyframes (wrapping around 1.0 -> 0.0)
  let prev = SKY_KEYFRAMES[SKY_KEYFRAMES.length - 1];
  let next = SKY_KEYFRAMES[0];
  let prevPhase = prev.phase - 1;
  let nextPhase = next.phase;

  for (let i = 0; i < SKY_KEYFRAMES.length; i++) {
    const curr = SKY_KEYFRAMES[i];
    if (curr.phase <= phase) {
      prev = curr;
      prevPhase = curr.phase;
      if (i + 1 < SKY_KEYFRAMES.length) {
        next = SKY_KEYFRAMES[i + 1];
        nextPhase = next.phase;
      } else {
        next = SKY_KEYFRAMES[0];
        nextPhase = 1.0;
      }
    }
  }

  const span = Math.max(1e-5, nextPhase - prevPhase);
  const t = smoothstep(0, 1, (phase - prevPhase) / span);

  // Minecraft-like circular celestial orbit:
  // phase 0.00 (06:00) -> sun rises East (+X), slight elevation so Morning feels bright
  // phase 0.25 (12:00) -> sun overhead (+Y)
  // phase 0.50 (18:00) -> sun sets West (-X)
  // phase 0.75 (00:00) -> moon overhead (+Y)
  const angle = phase * Math.PI * 2 + 0.22;
  const sunX = Math.cos(angle);
  const sunY = Math.sin(angle);
  const sunZ = -0.35 * Math.cos(angle * 0.5) - 0.18;
  const sunLen = Math.hypot(sunX, sunY, sunZ) || 1;
  const sunDirection: Vec3Tuple = [sunX / sunLen, sunY / sunLen, sunZ / sunLen];
  const moonDirection: Vec3Tuple = [
    -sunDirection[0],
    -sunDirection[1],
    -sunDirection[2],
  ];

  // Night factor smoothly transitions as sun drops below horizon
  const nightFactor = smoothstep(0.14, -0.14, sunDirection[1]);
  const starOpacity = smoothstep(0.05, -0.18, sunDirection[1]);

  // Directional light follows sun by day and moon by night, clamped above horizon
  // so shadows remain stable and never flatten to infinite grazing angles.
  const activeDir = nightFactor > 0.5 ? moonDirection : sunDirection;
  const dirLightPosition: Vec3Tuple = [
    activeDir[0] * 36,
    Math.max(0.58, activeDir[1]) * 36,
    activeDir[2] * 36,
  ];

  const { clockText, clockStep } = formatPhaseClock(phase);

  return {
    phase,
    phaseName: getPhaseName(phase),
    lightsOn: areLightsOn(phase),
    nightFactor,
    starOpacity,
    clockText,
    clockStep,
    horizonColor: lerpRgbHex(prev.horizon, next.horizon, t),
    zenithColor: lerpRgbHex(prev.zenith, next.zenith, t),
    cloudColor: lerpRgbHex(prev.cloud, next.cloud, t),
    hemiGroundColor: lerpRgbHex(prev.hemiGround, next.hemiGround, t),
    hemiIntensity: lerp(prev.hemiIntensity, next.hemiIntensity, t),
    dirLightColor: lerpRgbHex(prev.dirColor, next.dirColor, t),
    dirLightIntensity: lerp(prev.dirIntensity, next.dirIntensity, t),
    sunDirection,
    moonDirection,
    dirLightPosition,
  };
}

/**
 * Mutable per-frame runtime state read by Three.js loops (e.g., Sky, Lights,
 * Vehicle headlights) without triggering React re-renders at 60 FPS.
 */
export const dayCycleRuntime = {
  phase: DAY_PHASE_OFFSETS.Morning,
  lightsOn: false,
  nightFactor: 0,
  epochMs: null as number | null,
  durationSeconds: DAY_CYCLE_DURATION_SECONDS,
  serverOffsetMs: 0,
};

interface DayCycleStoreState {
  phaseName: DayPhaseName;

  lightsOn: boolean;

  clockText: string;

  clockStep: number;

  autoCycle: boolean;

  jumpToPhase: (name: DayPhaseName) => number;

  stepPhase: () => number;

  syncServerWorldTime: (sync: ServerWorldTimeSync, localNowMs?: number) => void;

  syncFromRuntime: (sample: DayCycleSample) => void;

  setAutoCycle: (enabled: boolean) => void;
}

const initialSample = sampleDayCycle(dayCycleRuntime.phase);

export const useDayCycleStore = create<DayCycleStoreState>((set, get) => ({
  phaseName: initialSample.phaseName,
  lightsOn: initialSample.lightsOn,
  clockText: initialSample.clockText,
  clockStep: initialSample.clockStep,
  autoCycle: true,

  jumpToPhase(name) {
    const target = DAY_PHASE_OFFSETS[name];
    dayCycleRuntime.phase = target;
    if (dayCycleRuntime.epochMs !== null) {
      const estimatedServerNowMs = Date.now() + dayCycleRuntime.serverOffsetMs;
      dayCycleRuntime.epochMs =
        estimatedServerNowMs -
        Math.round(target * dayCycleRuntime.durationSeconds * 1000);
    }
    const sample = sampleDayCycle(target);
    dayCycleRuntime.lightsOn = sample.lightsOn;
    dayCycleRuntime.nightFactor = sample.nightFactor;
    set({
      phaseName: sample.phaseName,
      lightsOn: sample.lightsOn,
      clockText: sample.clockText,
      clockStep: sample.clockStep,
    });
    return target;
  },

  stepPhase() {
    const current = get().phaseName;
    const idx = DAY_PHASE_ORDER.indexOf(current);
    const next = DAY_PHASE_ORDER[(idx + 1) % DAY_PHASE_ORDER.length];
    return get().jumpToPhase(next);
  },

  syncServerWorldTime(sync, localNowMs = Date.now()) {
    if (!Number.isFinite(sync.dayCycleEpochMs) || sync.dayCycleEpochMs <= 0) {
      return;
    }
    const durationSeconds =
      Number.isFinite(sync.dayCycleDurationSeconds) &&
      sync.dayCycleDurationSeconds > 0
        ? sync.dayCycleDurationSeconds
        : DAY_CYCLE_DURATION_SECONDS;
    const serverOffsetMs = Number.isFinite(sync.serverTimeMs)
      ? sync.serverTimeMs - localNowMs
      : 0;
    dayCycleRuntime.epochMs = sync.dayCycleEpochMs;
    dayCycleRuntime.durationSeconds = durationSeconds;
    dayCycleRuntime.serverOffsetMs = serverOffsetMs;

    const phase = computePhaseFromEpoch(
      localNowMs + serverOffsetMs,
      sync.dayCycleEpochMs,
      durationSeconds,
    );
    dayCycleRuntime.phase = phase;
    const sample = sampleDayCycle(phase);
    dayCycleRuntime.lightsOn = sample.lightsOn;
    dayCycleRuntime.nightFactor = sample.nightFactor;
    set({
      phaseName: sample.phaseName,
      lightsOn: sample.lightsOn,
      clockText: sample.clockText,
      clockStep: sample.clockStep,
    });
  },

  syncFromRuntime(sample) {
    const state = get();
    if (
      state.phaseName === sample.phaseName &&
      state.lightsOn === sample.lightsOn &&
      state.clockStep === sample.clockStep
    ) {
      return;
    }
    set({
      phaseName: sample.phaseName,
      lightsOn: sample.lightsOn,
      clockText: sample.clockText,
      clockStep: sample.clockStep,
    });
  },

  setAutoCycle(enabled) {
    set({ autoCycle: enabled });
  },
}));
