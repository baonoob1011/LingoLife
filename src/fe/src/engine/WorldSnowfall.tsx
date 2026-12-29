import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ShaderMaterial,
  type Group,
} from "three";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { dayCycleRuntime } from "./dayCycle";

const FLAKE_COUNT = 720;
const SPAN = 42;
const HEIGHT = 22;

/** One draw call; flakes wrap around a volume centered on the player. */
export function WorldSnowfall() {
  const group = useRef<Group>(null);
  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(FLAKE_COUNT * 3);
    const seeds = new Float32Array(FLAKE_COUNT);
    for (let i = 0; i < FLAKE_COUNT; i++) {
      // Deterministic hash avoids a different distribution on every remount.
      const hash = (n: number) => (Math.sin(n * 127.1) * 43758.5453) % 1;
      const random = (n: number) => Math.abs(hash(n));
      positions[i * 3] = (random(i + 1) - 0.5) * SPAN;
      positions[i * 3 + 1] = random(i + 251) * HEIGHT;
      positions[i * 3 + 2] = (random(i + 503) - 0.5) * SPAN;
      seeds[i] = random(i + 907);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        varying float vSeed;
        void main() {
          vSeed = aSeed;
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.65 + aSeed * 0.85), ${HEIGHT.toFixed(1)});
          p.x += sin(uTime * 0.45 + aSeed * 17.0 + p.y * 0.32) * 0.65;
          p.z += cos(uTime * 0.33 + aSeed * 13.0 + p.y * 0.27) * 0.45;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp((5.0 + aSeed * 4.0) * (20.0 / max(5.0, -view.z)), 1.0, 8.0);
        }
      `,
      fragmentShader: `
        uniform float uNight;
        varying float vSeed;
        void main() {
          float r = length(gl_PointCoord - vec2(0.5));
          float alpha = smoothstep(0.5, 0.08, r) * (0.36 + vSeed * 0.32);
          vec3 color = mix(vec3(0.84, 0.91, 1.0), vec3(0.96, 0.97, 1.0), uNight);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return { geometry, material };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    if (group.current) {
      group.current.visible = dayCycleRuntime.lightsOn;
      group.current.position.set(
        localPlayerRuntime.avatarX,
        0,
        localPlayerRuntime.avatarZ,
      );
    }
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uNight.value = dayCycleRuntime.nightFactor;
  });

  return (
    <group ref={group} name="WorldSnowfall" userData={{ mapExclude: true }}>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}
