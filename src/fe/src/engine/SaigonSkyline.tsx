import { memo, useEffect, useState } from "react";
import {
  BackSide,
  ClampToEdgeWrapping,
  Color,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from "three";

const DAY_SKYLINE_URL = "/assets/3d/environment/saigon-skyline-day.webp?v=2";
const NIGHT_SKYLINE_URL =
  "/assets/3d/environment/saigon-skyline-night.webp?v=3";

// Centered on playable Maple City footprint, well inside camera far=380
const SKYLINE_CENTER: readonly [number, number, number] = [23, 0, -15];
const SKYLINE_RADIUS = 176;
// Single full 360-degree stitched strip (4 distinct HCMC quadrants, zero repetition)
const HORIZONTAL_REPEATS = 1;
const DAY_HEIGHT = 126;
const DAY_BASE_Y = -6;
const NIGHT_HEIGHT = 122;
const NIGHT_BASE_Y = -6;
const NIGHT_BRIGHTNESS = new Color().setRGB(1.45, 1.45, 1.45);

function configureSkylineTexture(tex: Texture): Texture {
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.repeat.set(HORIZONTAL_REPEATS, 1);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 360-degree panoramic Ho Chi Minh City (District 1 & Landmark 81) skyline
 * rendered on a seamless open-ended backdrop cylinder with transparent sky
 * cutout so the real-time 3D Day/Night sky, clouds, sun, and stars show behind.
 */
export const SaigonSkyline = memo(function SaigonSkyline({
  night,
}: {
  night: boolean;
}) {
  const [dayTex, setDayTex] = useState<Texture | null>(null);
  const [nightTex, setNightTex] = useState<Texture | null>(null);

  useEffect(() => {
    let active = true;
    let loadedDay: Texture | null = null;
    let loadedNight: Texture | null = null;
    const loader = new TextureLoader();

    loader.load(NIGHT_SKYLINE_URL, (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      loadedNight = configureSkylineTexture(tex);
      setNightTex(loadedNight);
    });

    loader.load(DAY_SKYLINE_URL, (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      loadedDay = configureSkylineTexture(tex);
      setDayTex(loadedDay);
    });

    return () => {
      active = false;
      loadedDay?.dispose();
      loadedNight?.dispose();
    };
  }, []);

  if (!dayTex && !nightTex) return null;

  const dayCenterY = DAY_BASE_Y + DAY_HEIGHT / 2;
  const nightCenterY = NIGHT_BASE_Y + NIGHT_HEIGHT / 2;
  const showNight = night && Boolean(nightTex);
  const showDay = !showNight && Boolean(dayTex);

  return (
    <group
      name="SaigonDistrict1Skyline"
      position={[SKYLINE_CENTER[0], 0, SKYLINE_CENTER[2]]}
      rotation={[0, 0.35, 0]}
    >
      {dayTex && (
        <mesh
          position={[0, dayCenterY, 0]}
          visible={showDay}
          renderOrder={-10}
          frustumCulled={false}
        >
          <cylinderGeometry
            args={[SKYLINE_RADIUS, SKYLINE_RADIUS, DAY_HEIGHT, 72, 1, true]}
          />
          <meshBasicMaterial
            map={dayTex}
            side={BackSide}
            transparent
            alphaTest={0.14}
            depthWrite
            fog
            toneMapped
            color="#eef4fb"
          />
        </mesh>
      )}
      {nightTex && (
        <mesh
          position={[0, nightCenterY, 0]}
          visible={showNight}
          renderOrder={-10}
          frustumCulled={false}
        >
          <cylinderGeometry
            args={[SKYLINE_RADIUS, SKYLINE_RADIUS, NIGHT_HEIGHT, 72, 1, true]}
          />
          <meshBasicMaterial
            map={nightTex}
            side={BackSide}
            transparent
            alphaTest={0.14}
            depthWrite
            fog={false}
            toneMapped={false}
            color={NIGHT_BRIGHTNESS}
          />
        </mesh>
      )}
    </group>
  );
});
