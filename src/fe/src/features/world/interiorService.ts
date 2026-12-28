import type { InteriorLayout } from "../../contracts/interior";
import { apiFetch } from "../../infrastructure/apiClient";

export async function loadInteriorLayout(
  sceneId: number,
): Promise<InteriorLayout> {
  const layout = await apiFetch<InteriorLayout>(
    `/api/scenes/${sceneId}/interior`,
  );
  if (layout.scene.id !== sceneId) throw new Error("Interior scene mismatch");
  return layout;
}
