import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  LinearFilter,
  Object3D,
  OrthographicCamera,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
  WebGLRenderTarget,
} from "three";
import { getWorldBounds } from "./MapCoordinateService";
import {
  getCapturedMap,
  setCapturedMap,
  subscribeRecaptureRequest,
} from "./mapRuntime";

/**
 * Captures a true top-down 90-degree orthographic render of the live 3D city scene
 * using a Three.js OrthographicCamera + WebGLRenderTarget.
 * Runs offscreen once after city meshes settle (and on explicit recapture), zero per-frame cost.
 */
export function MapCaptureService({ active }: { active: boolean }) {
  const { gl, scene } = useThree();
  const capturingRef = useRef(false);

  useEffect(() => {
    if (!active) return;

    function captureNow() {
      if (capturingRef.current) return;
      capturingRef.current = true;

      const wb = getWorldBounds();
      const maxTex = gl.capabilities.maxTextureSize || 1024;
      const size = Math.min(maxTex, 1536);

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
      scene.traverse((obj) => {
        if (obj.visible && obj.userData?.mapExclude) {
          obj.visible = false;
          hidden.push(obj);
        }
      });

      const prevFog = scene.fog;
      const prevBg = scene.background;
      const prevTarget = gl.getRenderTarget();

      // Add crisp neutral daylight rig so captured map stays readable at any time of day
      const hemi = new HemisphereLight("#f5fbff", "#c7d4c0", 1.75);
      const sun = new DirectionalLight("#fff7e8", 1.35);
      sun.position.set(wb.centerX + 45, 160, wb.centerZ + 35);
      scene.add(hemi, sun);

      scene.fog = null;
      scene.background = new Color("#b8cfaf");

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
        gl.setRenderTarget(rt);
        gl.clear(true, true, false);
        gl.render(scene, ortho);

        const pixels = new Uint8Array(size * size * 4);
        gl.readRenderTargetPixels(rt, 0, 0, size, size, pixels);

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
          setCapturedMap({
            dataUrl: canvas.toDataURL("image/jpeg", 0.88),
            size,
            bounds: wb,
            capturedAt: Date.now(),
          });
        }
      } finally {
        gl.setRenderTarget(prevTarget);
        scene.fog = prevFog;
        scene.background = prevBg;
        scene.remove(hemi, sun);
        hemi.dispose();
        sun.dispose();
        for (const obj of hidden) obj.visible = true;
        rt.dispose();
        capturingRef.current = false;
      }
    }

    let timer: number | undefined;
    const unsubscribe = subscribeRecaptureRequest(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(captureNow, 120);
    });

    // One readback after streaming settles (or if world bounds expanded); manual refresh supersedes it.
    const existing = getCapturedMap();
    const expectedBounds = getWorldBounds();
    const boundsChanged =
      !existing ||
      Math.abs(existing.bounds.minX - expectedBounds.minX) > 0.01 ||
      Math.abs(existing.bounds.maxX - expectedBounds.maxX) > 0.01 ||
      Math.abs(existing.bounds.minZ - expectedBounds.minZ) > 0.01 ||
      Math.abs(existing.bounds.maxZ - expectedBounds.maxZ) > 0.01;
    if (boundsChanged) timer = window.setTimeout(captureNow, 2400);
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [active, gl, scene]);

  return null;
}
