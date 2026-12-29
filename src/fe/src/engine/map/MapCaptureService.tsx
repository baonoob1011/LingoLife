import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
  WebGLRenderTarget,
  type Material,
} from "three";
import { getWorldBounds } from "./MapCoordinateService";
import cityOverviewUrl from "./cityOverview.jpg?url";
import cityOverviewMeta from "./cityOverviewMeta.json";
import {
  getCapturedMap,
  setCapturedMap,
  subscribeRecaptureRequest,
} from "./mapRuntime";
import {
  beginCaptureVisibilityOverride,
  endCaptureVisibilityOverride,
} from "../spatial/VisibilityRegistry";
import { localPlayerRuntime } from "../multiplayerRuntime";

/**
 * Captures a true top-down 90-degree orthographic render of the live 3D city scene
 * using a Three.js OrthographicCamera + WebGLRenderTarget.
 * Runs offscreen once after city meshes settle (and on explicit recapture), zero per-frame cost.
 */
export function MapCaptureService({ active }: { active: boolean }) {
  const { gl, scene, camera } = useThree();
  const capturingRef = useRef(false);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    const profiling =
      new URLSearchParams(window.location.search).get("profile") === "1";
    const measure = (phase: string, start: number) => {
      if (profiling) {
        performance.measure(`map:${phase}`, { start, end: performance.now() });
      }
    };

    async function captureNow() {
      if (capturingRef.current) return;
      capturingRef.current = true;
      const captureStart = performance.now();

      const wb = getWorldBounds();
      const maxTex = gl.capabilities.maxTextureSize || 1024;
      const size = Math.min(maxTex, 1024);

      const ortho = new OrthographicCamera(
        -wb.halfSpan,
        wb.halfSpan,
        wb.halfSpan,
        -wb.halfSpan,
        1,
        400,
      );
      ortho.position.set(wb.centerX, 180, wb.centerZ);
      ortho.up.set(0, 0, -1);
      ortho.lookAt(wb.centerX, 0, wb.centerZ);
      ortho.updateProjectionMatrix();
      ortho.updateMatrixWorld(true);

      // Hide dynamic/non-map entities (vehicles, residents, sky dome, debug paths)
      const hidden: Object3D[] = [];
      const visibilityStart = performance.now();
      scene.traverse((obj) => {
        if (obj.visible && obj.userData?.mapExclude) {
          obj.visible = false;
          hidden.push(obj);
        }
      });
      measure("visibility", visibilityStart);

      const prevFog = scene.fog;
      const prevFogNear = prevFog instanceof Fog ? prevFog.near : null;
      const prevFogFar = prevFog instanceof Fog ? prevFog.far : null;
      const prevBg = scene.background;
      const prevTarget = gl.getRenderTarget();
      const prevShadowAutoUpdate = gl.shadowMap.autoUpdate;
      const prevShadowNeedsUpdate = gl.shadowMap.needsUpdate;

      // Reuse existing scene lights when present so Three.js light count & shader
      // defines (USE_FOG, USE_SHADOWMAP, NUM_DIR_LIGHTS, NUM_HEMI_LIGHTS) stay
      // identical — avoiding a 3-5s synchronous city-wide shader recompilation storm.
      let existingHemi: HemisphereLight | null = null;
      let existingDir: DirectionalLight | null = null;
      for (let i = 0; i < scene.children.length; i++) {
        const ch = scene.children[i];
        if (!existingHemi && ch instanceof HemisphereLight) existingHemi = ch;
        else if (!existingDir && ch instanceof DirectionalLight)
          existingDir = ch;
      }

      const savedHemi = existingHemi
        ? {
            color: existingHemi.color.clone(),
            ground: existingHemi.groundColor.clone(),
            intensity: existingHemi.intensity,
          }
        : null;
      const savedDir = existingDir
        ? {
            color: existingDir.color.clone(),
            intensity: existingDir.intensity,
            pos: existingDir.position.clone(),
          }
        : null;

      let tempHemi: HemisphereLight | null = null;
      let tempDir: DirectionalLight | null = null;

      if (existingHemi) {
        existingHemi.color.set("#f5fbff");
        existingHemi.groundColor.set("#c7d4c0");
        existingHemi.intensity = 1.75;
      } else {
        tempHemi = new HemisphereLight("#f5fbff", "#c7d4c0", 1.75);
        scene.add(tempHemi);
      }

      if (existingDir) {
        existingDir.color.set("#fff7e8");
        existingDir.intensity = 1.35;
        existingDir.position.set(wb.centerX + 45, 160, wb.centerZ + 35);
      } else {
        tempDir = new DirectionalLight("#fff7e8", 1.35);
        tempDir.position.set(wb.centerX + 45, 160, wb.centerZ + 35);
        scene.add(tempDir);
      }

      if (prevFog instanceof Fog) {
        prevFog.near = 1e6;
        prevFog.far = 1e7;
      }
      scene.background = new Color("#b8cfaf");
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = false;

      const rt = new WebGLRenderTarget(size, size, {
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        format: RGBAFormat,
        type: UnsignedByteType,
        colorSpace: SRGBColorSpace,
        depthBuffer: true,
        stencilBuffer: false,
      });

      try {
        const pixels = new Uint8Array(size * size * 4);
        let readback;
        // Swap heavy PBR/Clearcoat materials to unlit MeshBasicMaterial
        // during the 180m top-down orthographic render so ANGLE/D3D11 compiles
        // ~2 tiny unlit variants instead of 30+ PBR shader programs (~3.4s stall).
        const swappedMeshes: Array<{
          mesh: Mesh;
          original: Material | Material[];
        }> = [];
        const tempBasicByUuid = new Map<string, MeshBasicMaterial>();
        const toMapMaterial = (mat: Material): Material => {
          if (!(mat instanceof MeshStandardMaterial)) return mat;
          let cached = tempBasicByUuid.get(mat.uuid);
          if (!cached) {
            cached = new MeshBasicMaterial({
              color: mat.color,
              map: mat.map,
              vertexColors: mat.vertexColors,
              side: mat.side,
              transparent: mat.transparent,
              opacity: mat.opacity,
              alphaTest: mat.alphaTest,
            });
            tempBasicByUuid.set(mat.uuid, cached);
          }
          return cached;
        };
        try {
          const swapStart = performance.now();
          beginCaptureVisibilityOverride();
          scene.traverse((obj) => {
            if (!(obj instanceof Mesh) || !obj.visible) return;
            const orig = obj.material;
            if (Array.isArray(orig)) {
              if (orig.some((m) => m instanceof MeshStandardMaterial)) {
                swappedMeshes.push({ mesh: obj, original: orig });
                obj.material = orig.map(toMapMaterial);
              }
            } else if (orig instanceof MeshStandardMaterial) {
              swappedMeshes.push({ mesh: obj, original: orig });
              obj.material = toMapMaterial(orig);
            }
          });
          measure("materialSwap", swapStart);
          gl.setRenderTarget(rt);
          gl.clear(true, true, false);
          const renderStart = performance.now();
          gl.render(scene, ortho);
          measure("render", renderStart);
          readback = gl.readRenderTargetPixelsAsync(
            rt,
            0,
            0,
            size,
            size,
            pixels,
          );
        } finally {
          for (let i = 0; i < swappedMeshes.length; i++) {
            swappedMeshes[i].mesh.material = swappedMeshes[i].original;
          }
          for (const mat of tempBasicByUuid.values()) {
            mat.dispose();
          }
          endCaptureVisibilityOverride();
          gl.shadowMap.autoUpdate = prevShadowAutoUpdate;
          gl.shadowMap.needsUpdate = prevShadowNeedsUpdate;
          gl.setRenderTarget(prevTarget);
          if (
            prevFog instanceof Fog &&
            prevFogNear !== null &&
            prevFogFar !== null
          ) {
            prevFog.near = prevFogNear;
            prevFog.far = prevFogFar;
          }
          scene.background = prevBg;
          if (existingHemi && savedHemi) {
            existingHemi.color.copy(savedHemi.color);
            existingHemi.groundColor.copy(savedHemi.ground);
            existingHemi.intensity = savedHemi.intensity;
          }
          if (existingDir && savedDir) {
            existingDir.color.copy(savedDir.color);
            existingDir.intensity = savedDir.intensity;
            existingDir.position.copy(savedDir.pos);
          }
          if (tempHemi) scene.remove(tempHemi);
          if (tempDir) scene.remove(tempDir);
          for (const obj of hidden) obj.visible = true;
        }
        const readbackStart = performance.now();
        await readback;
        measure("readbackWait", readbackStart);
        if (cancelled) return;

        const encodeStart = performance.now();
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const img = ctx.createImageData(size, size);
          const rowBytes = size * 4;
          for (let y = 0; y < size; y++) {
            const srcOffset = (size - 1 - y) * rowBytes;
            const dstOffset = y * rowBytes;
            img.data.set(
              pixels.subarray(srcOffset, srcOffset + rowBytes),
              dstOffset,
            );
          }
          ctx.putImageData(img, 0, 0);
          const encodedUrl = await new Promise<string | null>((resolve) => {
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve(URL.createObjectURL(blob));
                } else {
                  resolve(canvas.toDataURL("image/jpeg", 0.88));
                }
              },
              "image/jpeg",
              0.88,
            );
          });
          if (cancelled) {
            if (encodedUrl?.startsWith("blob:")) {
              URL.revokeObjectURL(encodedUrl);
            }
            return;
          }
          if (encodedUrl) {
            setCapturedMap({
              dataUrl: encodedUrl,
              size,
              bounds: wb,
              capturedAt: Date.now(),
            });
          }
        }
        measure("encode", encodeStart);
      } catch {
        // Preserve the previous map or fallback when GPU readback is unavailable.
      } finally {
        tempHemi?.dispose();
        tempDir?.dispose();
        rt.dispose();
        capturingRef.current = false;
        measure("total", captureStart);
      }
    }

    const expectedBounds = getWorldBounds();
    const coversBounds = (
      bounds:
        | {
            orthoMinX?: number;
            orthoMaxX?: number;
            orthoMinZ?: number;
            orthoMaxZ?: number;
            minX: number;
            maxX: number;
            minZ: number;
            maxZ: number;
          }
        | undefined,
    ) => {
      if (!bounds) return false;
      const minX = bounds.orthoMinX ?? bounds.minX;
      const maxX = bounds.orthoMaxX ?? bounds.maxX;
      const minZ = bounds.orthoMinZ ?? bounds.minZ;
      const maxZ = bounds.orthoMaxZ ?? bounds.maxZ;
      return (
        minX <= expectedBounds.minX + 0.01 &&
        maxX >= expectedBounds.maxX - 0.01 &&
        minZ <= expectedBounds.minZ + 0.01 &&
        maxZ >= expectedBounds.maxZ - 0.01
      );
    };
    let timer: number | undefined;
    const unsubscribe = subscribeRecaptureRequest(() => {
      if (capturingRef.current) return;
      window.clearTimeout(timer);
      if (coversBounds(cityOverviewMeta.bounds)) {
        // The streamed scene contains only nearby buildings. The baked overview
        // covers the whole city (including Cathedral & Park) and avoids an incomplete live capture.
        setCapturedMap({
          dataUrl: cityOverviewUrl,
          size: cityOverviewMeta.size,
          bounds: cityOverviewMeta.bounds,
          capturedAt: Date.now(),
        });
        return;
      }
      timer = window.setTimeout(captureNow, 250);
    });

    // Capture only when the baked overview cannot cover the current bounds.
    let existing = getCapturedMap();
    if (
      !coversBounds(existing?.bounds) &&
      coversBounds(cityOverviewMeta.bounds)
    ) {
      setCapturedMap({
        dataUrl: cityOverviewUrl,
        size: cityOverviewMeta.size,
        bounds: cityOverviewMeta.bounds,
        capturedAt: Date.now(),
      });
      existing = getCapturedMap();
    }
    const boundsChanged = !coversBounds(existing?.bounds);
    if (boundsChanged) {
      let lastQuatX = camera.quaternion.x;
      let lastQuatY = camera.quaternion.y;
      let lastQuatZ = camera.quaternion.z;
      let lastQuatW = camera.quaternion.w;
      let deferredCount = 0;

      const scheduleWhenIdle = () => {
        if (cancelled || capturingRef.current) return;
        const q = camera.quaternion;
        const camMoved =
          Math.abs(q.x - lastQuatX) > 0.002 ||
          Math.abs(q.y - lastQuatY) > 0.002 ||
          Math.abs(q.z - lastQuatZ) > 0.002 ||
          Math.abs(q.w - lastQuatW) > 0.002;
        lastQuatX = q.x;
        lastQuatY = q.y;
        lastQuatZ = q.z;
        lastQuatW = q.w;

        // Defer automatic map capture while player is actively rotating or moving
        // (up to ~8.4s cap) so cold camera rotation never hits a synchronous capture stall.
        if ((camMoved || localPlayerRuntime.moving) && deferredCount < 12) {
          deferredCount += 1;
          timer = window.setTimeout(scheduleWhenIdle, 700);
          return;
        }
        void captureNow();
      };

      timer = window.setTimeout(scheduleWhenIdle, 2400);
    }
    return () => {
      cancelled = true;
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [active, gl, scene, camera]);

  return null;
}
