import { useFrame } from "@react-three/fiber";
import { usePortal } from "../Portals";
import { localPlayerRuntime } from "../multiplayerRuntime";
import { evaluateWorldCulling } from "./VisibilityRegistry";

/**
 * Single centralized per-frame outdoor culling controller.
 * Runs at priority 0 (strictly after Walk.tsx at priority -1) so camera matrices
 * and live player position are already updated for the current frame.
 */
export function WorldCullingController({ quality }: { quality: number }) {
  useFrame(({ camera }) => {
    const { visit } = usePortal.getState();
    if (visit) return;
    evaluateWorldCulling(
      localPlayerRuntime.avatarX,
      localPlayerRuntime.avatarZ,
      camera,
      quality,
    );
  }, 0);

  return null;
}
