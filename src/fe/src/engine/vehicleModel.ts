import {
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// All fleet members share one GLTF. Bake the flat paint colors once per model,
// keeping glass and recolorable bodywork separate from the opaque trim.
const templates = new WeakMap<Group, Group>();
const solid = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.5,
  side: DoubleSide,
});

function batch(parent: Object3D, parts: Object3D[]) {
  const groups = new Map<MeshStandardMaterial, Mesh[]>();
  for (const part of parts)
    part.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial))
        return;
      const m = o.material;
      const key = m.transparent || m.name.startsWith("TaxiPaint") ? m : solid;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(o);
    });
  const inverse = parent.matrixWorld.clone().invert();
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map((m) => {
      const geometry = m.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
      if (material === solid) {
        const count = geometry.getAttribute("position").count;
        const colors = new Float32Array(count * 3);
        const color = (m.material as MeshStandardMaterial).color;
        for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
        geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      }
      return geometry;
    });
    const merged = mergeGeometries(pieces);
    pieces.forEach((p) => p.dispose());
    if (!merged) continue;
    for (const mesh of meshes) mesh.removeFromParent();
    parent.add(new Mesh(merged, material));
  }
}

export function vehicleModel(source: Group) {
  const cached = templates.get(source);
  if (cached) return cached;
  const scene = source.clone(true);
  scene.updateMatrixWorld(true);
  const get = (key: string) => scene.getObjectByName(key)!;
  const root = get("Vehicle_Root");
  batch(root, ["Vehicle_Body", "Door_FR", "Door_RL"].map(get));
  const cabin = new Group();
  cabin.name = "Cabin";
  root.add(cabin);
  cabin.updateMatrixWorld(true);
  batch(
    cabin,
    [
      "Driver_Seat",
      "Passenger_Seat",
      "Rear_Passenger_Seat",
      "Driver_Maya",
      "Dashboard",
    ].map(get),
  );
  for (const name of [
    "Wheel_FL",
    "Wheel_FR",
    "Wheel_RL",
    "Wheel_RR",
    "Steering_Wheel",
    "Door_FL",
    "Door_RR",
    "Taxi_Sign",
  ]) {
    const pivot = get(name);
    batch(pivot, [pivot]);
  }
  templates.set(source, scene);
  return scene;
}
