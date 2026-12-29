import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  ShaderMaterial,
  Vector3,
} from "three";
import {
  computePhaseFromEpoch,
  dayCycleRuntime,
  normalizePhase,
  sampleDayCycle,
  useDayCycleStore,
} from "./dayCycle";

const SKY_VERTEX_SHADER = `
varying vec3 ray;
void main() {
  ray = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FRAGMENT_SHADER = `
varying vec3 ray;
uniform vec3 zenith, horizon, sun, moon, cloud;
uniform float starOpacity, uTime;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x),
    u.y
  );
}

void main() {
  vec3 d = normalize(ray);
  float h = max(d.y, 0.0);
  vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.8, sqrt(h)));

  // Sun halo & disc (fades out cleanly below horizon)
  float sunAbove = smoothstep(-0.08, 0.12, sun.y);
  float sunDot = max(dot(d, sun), 0.0);
  sky += vec3(1.0, 0.82, 0.58) * sunAbove * (0.18 * pow(sunDot, 32.0) + 0.42 * pow(sunDot, 350.0));
  sky = mix(sky, vec3(1.0, 0.96, 0.82), sunAbove * smoothstep(0.99945, 0.99965, sunDot));

  // Moon halo & disc (rises opposite the sun at dusk/night)
  float moonAbove = smoothstep(-0.06, 0.12, moon.y);
  float moonDot = max(dot(d, moon), 0.0);
  sky += vec3(0.72, 0.84, 1.0) * moonAbove * (0.12 * pow(moonDot, 48.0) + 0.28 * pow(moonDot, 500.0));
  sky = mix(sky, vec3(0.94, 0.97, 1.0), moonAbove * smoothstep(0.99955, 0.99972, moonDot));

  // Twinkling night stars in the upper hemisphere
  if (starOpacity > 0.01 && h > 0.06) {
    vec2 starGrid = d.xz / (h + 0.35) * 48.0;
    vec2 cell = floor(starGrid);
    vec2 frac = fract(starGrid) - 0.5;
    float seed = hash(cell);
    if (seed > 0.965) {
      float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + seed * 4.0) + seed * 62.8);
      float dist = length(frac);
      float star = smoothstep(0.18, 0.02, dist) * twinkle * starOpacity * smoothstep(0.06, 0.28, h);
      sky += vec3(0.88, 0.93, 1.0) * star;
    }
  }

  // Procedural cloud layer
  vec2 p = d.xz * 1.7 / (h + 0.09);
  float f = 0.56 * noise(p) + 0.27 * noise(p * 2.4) + 0.12 * noise(p * 5.2) + 0.05 * noise(p * 11.0);
  float opacity = smoothstep(0.51, 0.69, f) * smoothstep(0.045, 0.23, h);
  gl_FragColor = vec4(mix(sky, cloud, opacity * 0.94), 1.0);
  #include <colorspace_fragment>
}`;

export function DayNightRig({ indoor }: { indoor: boolean }) {
  const scene = useThree((s) => s.scene);
  const hemiRef = useRef<HemisphereLight>(null);
  const dirRef = useRef<DirectionalLight>(null);
  const fogRef = useRef<Fog>(null);
  const skyMatRef = useRef<ShaderMaterial>(null);
  const bgColorRef = useRef(new Color("#d1e5ec"));

  const initialSample = useMemo(
    () => sampleDayCycle(dayCycleRuntime.phase),
    [],
  );

  const uniforms = useMemo(
    () => ({
      zenith: { value: new Color(initialSample.zenithColor) },
      horizon: { value: new Color(initialSample.horizonColor) },
      cloud: { value: new Color(initialSample.cloudColor) },
      sun: { value: new Vector3(...initialSample.sunDirection) },
      moon: { value: new Vector3(...initialSample.moonDirection) },
      starOpacity: { value: initialSample.starOpacity },
      uTime: { value: 0 },
    }),
    // Intentional single allocation — mutated per-frame in useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    bgColorRef.current.set(initialSample.horizonColor);
    scene.background = bgColorRef.current;
  }, [scene, initialSample.horizonColor]);

  useFrame((state, dt) => {
    const store = useDayCycleStore.getState();
    if (store.autoCycle) {
      if (dayCycleRuntime.epochMs !== null) {
        dayCycleRuntime.phase = computePhaseFromEpoch(
          Date.now() + dayCycleRuntime.serverOffsetMs,
          dayCycleRuntime.epochMs,
          dayCycleRuntime.durationSeconds,
        );
      } else {
        const clampedDt = Math.min(Math.max(dt, 0), 0.25);
        dayCycleRuntime.phase = normalizePhase(
          dayCycleRuntime.phase + clampedDt / dayCycleRuntime.durationSeconds,
        );
      }
    }

    const sample = sampleDayCycle(dayCycleRuntime.phase);
    dayCycleRuntime.lightsOn = sample.lightsOn;
    dayCycleRuntime.nightFactor = sample.nightFactor;
    store.syncFromRuntime(sample);

    bgColorRef.current.set(sample.horizonColor);
    if (scene.background !== bgColorRef.current) {
      scene.background = bgColorRef.current;
    }

    if (indoor) return;

    if (fogRef.current) {
      fogRef.current.color.set(sample.horizonColor);
    }

    if (hemiRef.current) {
      hemiRef.current.color.set(sample.horizonColor);
      hemiRef.current.groundColor.set(sample.hemiGroundColor);
      hemiRef.current.intensity = sample.hemiIntensity;
    }

    if (dirRef.current) {
      dirRef.current.position.set(
        sample.dirLightPosition[0],
        sample.dirLightPosition[1],
        sample.dirLightPosition[2],
      );
      dirRef.current.color.set(sample.dirLightColor);
      dirRef.current.intensity = sample.dirLightIntensity;
    }

    const mat = skyMatRef.current;
    if (mat) {
      mat.uniforms.zenith.value.set(sample.zenithColor);
      mat.uniforms.horizon.value.set(sample.horizonColor);
      mat.uniforms.cloud.value.set(sample.cloudColor);
      mat.uniforms.sun.value.set(
        sample.sunDirection[0],
        sample.sunDirection[1],
        sample.sunDirection[2],
      );
      mat.uniforms.moon.value.set(
        sample.moonDirection[0],
        sample.moonDirection[1],
        sample.moonDirection[2],
      );
      mat.uniforms.starOpacity.value = sample.starOpacity;
      mat.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  if (indoor) return null;

  return (
    <>
      <group userData={{ mapExclude: true }}>
        <mesh renderOrder={100} frustumCulled={false}>
          <sphereGeometry args={[1, 32, 16]} />
          <shaderMaterial
            ref={skyMatRef}
            side={BackSide}
            depthWrite={false}
            uniforms={uniforms}
            vertexShader={SKY_VERTEX_SHADER}
            fragmentShader={SKY_FRAGMENT_SHADER}
          />
        </mesh>
      </group>
      <fog
        ref={fogRef}
        attach="fog"
        args={[initialSample.horizonColor, 31, 228]}
      />
      <hemisphereLight
        ref={hemiRef}
        args={[
          initialSample.horizonColor,
          initialSample.hemiGroundColor,
          initialSample.hemiIntensity,
        ]}
      />
      <directionalLight
        ref={dirRef}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-normalBias={0.025}
        position={[
          initialSample.dirLightPosition[0],
          initialSample.dirLightPosition[1],
          initialSample.dirLightPosition[2],
        ]}
        intensity={initialSample.dirLightIntensity}
        color={initialSample.dirLightColor}
      />
    </>
  );
}
