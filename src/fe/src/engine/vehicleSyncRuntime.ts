export interface ServerVehicleMotion {
  index: number;

  code: string;

  kind: string;

  x: number;

  z: number;

  yaw: number;

  speed: number;

  brake: boolean;

  turn: number;

  station: boolean;

  doorOpen: number;
}

type VehiclePublisher = (vehicles: ServerVehicleMotion[]) => void;

type InitialVehicleApplier = (vehicles: readonly ServerVehicleMotion[]) => void;

let vehiclePublisher: VehiclePublisher | null = null;
let initialApplier: InitialVehicleApplier | null = null;

export const vehicleSyncRuntime = {
  connected: false,
  authority: true,
  initialApplied: false,
  targets: new Map<number, ServerVehicleMotion>(),
};

export function registerVehiclePublisher(publisher: VehiclePublisher): void {
  vehiclePublisher = publisher;
}

export function registerInitialVehicleApplier(
  applier: InitialVehicleApplier,
): void {
  initialApplier = applier;
}

export function acceptVehicleSnapshot(
  authority: boolean,
  vehicles: readonly ServerVehicleMotion[],
): void {
  const wasAuthority = vehicleSyncRuntime.authority;
  vehicleSyncRuntime.connected = true;
  vehicleSyncRuntime.authority = authority;
  vehicleSyncRuntime.targets.clear();
  for (const vehicle of vehicles) {
    vehicleSyncRuntime.targets.set(vehicle.index, vehicle);
  }
  // Apply DB-persisted or server-authoritative positions on initial join,
  // or when promoted from follower to authority so handoff has zero jump.
  if (!vehicleSyncRuntime.initialApplied || (!wasAuthority && authority)) {
    vehicleSyncRuntime.initialApplied = true;
    initialApplier?.(vehicles);
  }
}

export function resetVehicleSync(): void {
  vehicleSyncRuntime.connected = false;
  vehicleSyncRuntime.authority = true;
  vehicleSyncRuntime.initialApplied = false;
  vehicleSyncRuntime.targets.clear();
}

export function publishVehicleStates(vehicles: ServerVehicleMotion[]): void {
  if (!vehicleSyncRuntime.connected || !vehicleSyncRuntime.authority) return;
  vehiclePublisher?.(vehicles);
}
