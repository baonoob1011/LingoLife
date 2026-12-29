import assert from "node:assert/strict";
import test from "node:test";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/dayCycle.ts", formats: ["es"] },
  },
});

const {
  DAY_CYCLE_DURATION_SECONDS,
  DAY_PHASE_OFFSETS,
  areLightsOn,
  computePhaseFromEpoch,
  dayCycleRuntime,
  getPhaseName,
  normalizePhase,
  sampleDayCycle,
  useDayCycleStore,
} = await import(
  `data:text/javascript;base64,${Buffer.from(output[0].code).toString("base64")}`
);

test("full day-night loop is 5 minutes (300 seconds)", () => {
  assert.equal(DAY_CYCLE_DURATION_SECONDS, 300);
});

test("normalizePhase wraps negative and >= 1 values cleanly into [0, 1)", () => {
  assert.equal(normalizePhase(0), 0);
  assert.equal(normalizePhase(1), 0);
  assert.ok(Math.abs(normalizePhase(1.25) - 0.25) < 1e-9);
  assert.ok(Math.abs(normalizePhase(-0.25) - 0.75) < 1e-9);
});

test("canonical phases map to Morning, Noon, Sunset, Night with expected clocks and lights", () => {
  const morning = sampleDayCycle(DAY_PHASE_OFFSETS.Morning);
  assert.equal(morning.phaseName, "Morning");
  assert.equal(morning.clockText, "06:00");
  assert.equal(morning.lightsOn, false);
  assert.equal(morning.starOpacity, 0);

  const noon = sampleDayCycle(DAY_PHASE_OFFSETS.Noon);
  assert.equal(noon.phaseName, "Noon");
  assert.equal(noon.clockText, "12:00");
  assert.equal(noon.lightsOn, false);
  assert.ok(noon.sunDirection[1] > 0.7, "sun should be high at noon");

  const sunset = sampleDayCycle(DAY_PHASE_OFFSETS.Sunset);
  assert.equal(sunset.phaseName, "Sunset");
  assert.equal(sunset.clockText, "18:00");
  assert.equal(sunset.lightsOn, false);

  const night = sampleDayCycle(DAY_PHASE_OFFSETS.Night);
  assert.equal(night.phaseName, "Night");
  assert.equal(night.clockText, "00:00");
  assert.equal(night.lightsOn, true);
  assert.ok(night.starOpacity > 0.8, "stars should be visible at midnight");
  assert.ok(night.moonDirection[1] > 0.7, "moon should be high at midnight");
});

test("night lights turn on automatically at dusk and turn off at dawn", () => {
  assert.equal(areLightsOn(0.25), false);
  assert.equal(areLightsOn(0.5), false);
  assert.equal(areLightsOn(0.52), true);
  assert.equal(areLightsOn(0.75), true);
  assert.equal(areLightsOn(0.95), true);
  assert.equal(areLightsOn(0.995), false);
});

test("continuous sampling across the full 5-minute loop stays valid and smooth", () => {
  const hexPattern = /^#[0-9a-f]{6}$/;
  for (let i = 0; i <= 100; i++) {
    const sample = sampleDayCycle(i / 100);
    assert.match(sample.horizonColor, hexPattern);
    assert.match(sample.zenithColor, hexPattern);
    assert.match(sample.cloudColor, hexPattern);
    assert.match(sample.dirLightColor, hexPattern);
    assert.ok(
      Number.isFinite(sample.hemiIntensity) && sample.hemiIntensity > 0,
    );
    assert.ok(
      Number.isFinite(sample.dirLightIntensity) && sample.dirLightIntensity > 0,
    );

    const sunLen = Math.hypot(...sample.sunDirection);
    assert.ok(Math.abs(sunLen - 1) < 1e-6, "sunDirection must be normalized");
    assert.ok(
      Math.abs(sample.sunDirection[0] + sample.moonDirection[0]) < 1e-6 &&
        Math.abs(sample.sunDirection[1] + sample.moonDirection[1]) < 1e-6 &&
        Math.abs(sample.sunDirection[2] + sample.moonDirection[2]) < 1e-6,
      "moonDirection must oppose sunDirection",
    );
  }
});

test("getPhaseName covers the full 24-hour cycle", () => {
  assert.equal(getPhaseName(0.05), "Morning");
  assert.equal(getPhaseName(0.3), "Noon");
  assert.equal(getPhaseName(0.5), "Sunset");
  assert.equal(getPhaseName(0.8), "Night");
  assert.equal(getPhaseName(0.99), "Morning");
});

test("stepPhase cycles Morning -> Noon -> Sunset -> Night -> Morning and syncs runtime", () => {
  const store = useDayCycleStore.getState();
  store.jumpToPhase("Morning");
  assert.equal(useDayCycleStore.getState().phaseName, "Morning");
  assert.equal(dayCycleRuntime.lightsOn, false);

  useDayCycleStore.getState().stepPhase();
  assert.equal(useDayCycleStore.getState().phaseName, "Noon");

  useDayCycleStore.getState().stepPhase();
  assert.equal(useDayCycleStore.getState().phaseName, "Sunset");

  useDayCycleStore.getState().stepPhase();
  assert.equal(useDayCycleStore.getState().phaseName, "Night");
  assert.equal(useDayCycleStore.getState().lightsOn, true);
  assert.equal(dayCycleRuntime.lightsOn, true);

  useDayCycleStore.getState().stepPhase();
  assert.equal(useDayCycleStore.getState().phaseName, "Morning");
  assert.equal(useDayCycleStore.getState().lightsOn, false);
  assert.equal(dayCycleRuntime.lightsOn, false);
});

test("computePhaseFromEpoch and syncServerWorldTime keep multiple clients synchronized despite clock skew", () => {
  const epochMs = 1_700_000_000_000;
  const serverTimeMs = epochMs + 225_000; // 75% through 300s cycle -> Night (00:00)

  assert.ok(
    Math.abs(computePhaseFromEpoch(serverTimeMs, epochMs, 300) - 0.75) < 1e-9,
  );

  // Client A has local clock 2 minutes ahead of server
  useDayCycleStore.getState().syncServerWorldTime(
    {
      dayCycleEpochMs: epochMs,
      dayCycleDurationSeconds: 300,
      serverTimeMs,
    },
    serverTimeMs + 120_000,
  );
  const phaseA = dayCycleRuntime.phase;
  const stateA = useDayCycleStore.getState();
  assert.equal(stateA.phaseName, "Night");
  assert.equal(stateA.clockText, "00:00");
  assert.equal(stateA.lightsOn, true);

  // Client B has local clock 45 seconds behind server
  useDayCycleStore.getState().syncServerWorldTime(
    {
      dayCycleEpochMs: epochMs,
      dayCycleDurationSeconds: 300,
      serverTimeMs,
    },
    serverTimeMs - 45_000,
  );
  const phaseB = dayCycleRuntime.phase;
  assert.ok(
    Math.abs(phaseA - phaseB) < 1e-9,
    "clients with skewed local clocks must derive the exact same world phase",
  );
});
