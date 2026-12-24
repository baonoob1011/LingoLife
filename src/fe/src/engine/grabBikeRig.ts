import {
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { GrabBikeUnit } from "./grabBike";
import { GRAB_BIKE_BRAND } from "./grabBikeBrand";

// Solve in bike space. A fixed bend direction keeps elbows and knees on
// the same side of the chain through a turn.
function chain(
  base: Object3D,
  upper: Object3D,
  lower: Object3D,
  end: Object3D,
  pole: Vector3,
) {
  const a = lower.position.length(),
    b = end.position.length();
  const origin = new Vector3(),
    axis = new Vector3(),
    joint = new Vector3(),
    bend = new Vector3();
  const from = new Vector3(),
    to = new Vector3(),
    q = new Quaternion(),
    parentQ = new Quaternion();
  const rest = end.quaternion.clone();
  const align = (bone: Object3D, child: Object3D, point: Vector3) => {
    bone.parent!.getWorldQuaternion(parentQ).invert();
    bone.getWorldPosition(from);
    base
      .localToWorld(to.copy(point))
      .sub(from)
      .applyQuaternion(parentQ)
      .normalize();
    from.copy(child.position).normalize().applyQuaternion(bone.quaternion);
    bone.quaternion.premultiply(q.setFromUnitVectors(from, to)).normalize();
  };
  return (target: Vector3) => {
    base.worldToLocal(upper.getWorldPosition(origin));
    axis.subVectors(target, origin);
    const d = Math.max(0.001, Math.min(axis.length(), a + b - 0.0001));
    axis.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    bend.copy(pole).addScaledVector(axis, -axis.dot(pole)).normalize();
    joint
      .copy(origin)
      .addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
    align(upper, lower, joint);
    align(lower, end, target);
    end.quaternion.copy(rest);
  };
}

export function createGrabRig(model: Object3D) {
  const scene = clone(model);
  const get = (name: string) => {
    const obj = scene.getObjectByName(name);
    if (!obj) throw new Error(`Missing GrabBike node ${name}`);
    return obj;
  };
  const brakeMaterials: MeshStandardMaterial[] = [];
  const details: Object3D[] = [],
    fine: Object3D[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mat = o.material;
    if (
      mat instanceof MeshStandardMaterial &&
      mat.name.startsWith("BrakeLight_Mat")
    ) {
      o.material = mat.clone();
      brakeMaterials.push(o.material);
    }
    if (o.name.endsWith("_Wordmark")) fine.push(o);
    if (o.name.startsWith("Handlebars_") && o.name.endsWith("_Machined"))
      details.push(o);
  });
  const bar = get("Handlebars"),
    fork = get("Fork"),
    front = get("Wheel_Front"),
    rear = get("Wheel_Rear");
  const passenger = get("PassengerRig"),
    view = get("PassengerView"),
    head = get("DriverHead"),
    chest = get("DriverChest");
  const headRest = head.quaternion.clone(),
    chestRest = chest.quaternion.clone();
  const target = new Vector3();
  const arms = ["L", "R"].map((suffix, i) => {
    const grip = get(i ? "rightHandlebarAnchor" : "leftHandlebarAnchor");
    const solve = chain(
      scene,
      get("DriverUpperArm" + suffix),
      get("DriverForearm" + suffix),
      get("DriverHand" + suffix),
      new Vector3(-0.35, -1, i ? 0.24 : -0.24),
    );
    return () => solve(scene.worldToLocal(grip.getWorldPosition(target)));
  });
  const leg = chain(
    scene,
    get("DriverThighL"),
    get("DriverCalfL"),
    get("DriverFootL"),
    new Vector3(1, 0, -0.32),
  );
  const foot = get("DriverFootL"),
    footBase = scene.worldToLocal(foot.getWorldPosition(new Vector3()));
  const down = footBase.clone().set(-0.117, 0.073, -0.276);
  const footDirection = foot.getWorldQuaternion(new Quaternion()),
    local = new Quaternion();
  let support = 0,
    boarding = 0,
    nextPose = 0,
    lastPose = 0;
  passenger.visible = false;
  function update(
    unit: GrabBikeUnit,
    time: number,
    dt: number,
    camera: Object3D,
  ) {
    scene.position.set(unit.x, 0, unit.z);
    const dist = camera.position.distanceTo(scene.position);
    scene.visible = dist < GRAB_BIKE_BRAND.physics.aoiRadius;
    if (!scene.visible) return;
    scene.rotation.set(unit.lean, unit.yaw, 0, "YXZ");
    const occupied =
      unit.helmetOn &&
      (unit.rideState === "PASSENGER_BOARDING" ||
        unit.rideState === "IN_TRANSIT" ||
        unit.rideState === "ARRIVED");
    boarding = Math.max(
      0,
      Math.min(1, boarding + (occupied ? 1 : -1) * dt * 2.8),
    );
    passenger.visible = boarding > 0;
    passenger.position.set(
      0,
      Math.sin(boarding * Math.PI) * 0.115,
      -0.42 * (1 - boarding) ** 2,
    );
    const near = dist < 12;
    for (const item of fine) item.visible = near;
    for (const item of details) item.visible = dist < 26;
    for (const mat of brakeMaterials)
      mat.emissiveIntensity = unit.brake ? 3.2 : 0.45;
    if (!near && time < nextPose) return;
    nextPose = time + (dist < 26 ? 0.08 : 0.25);
    const spin = -unit.travel / GRAB_BIKE_BRAND.physics.wheelRadius;
    front.rotation.z = rear.rotation.z = spin;
    fork.rotation.y = bar.rotation.y = unit.turn * 0.48;
    const stopped = unit.speed < 0.28;
    support +=
      ((stopped ? 1 : 0) - support) * Math.min(1, (time - lastPose) * 8);
    lastPose = time;
    head.quaternion.copy(headRest);
    head.rotateY(stopped ? Math.sin(time * 1.4) * 0.14 : unit.turn * 0.5);
    chest.quaternion.copy(chestRest);
    chest.rotateX(
      Math.sin(time * 3) * 0.008 +
        (unit.brake
          ? 0.045
          : (-0.025 * unit.speed) / GRAB_BIKE_BRAND.physics.maxSpeed),
    );
    leg(target.copy(footBase).lerp(down, support));

    foot.parent!.getWorldQuaternion(local).invert();
    foot.quaternion
      .copy(local)
      .multiply(scene.quaternion)
      .multiply(footDirection);
    for (const pose of arms) pose();
  }
  return {
    scene,
    update,
    view,
    passenger,
    dispose: () => brakeMaterials.forEach((m) => m.dispose()),
  };
}
