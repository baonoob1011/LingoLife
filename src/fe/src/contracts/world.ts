export interface WorldEnterDto {
  wsTicket: string;

  wsPath: string;

  playerId: number;

  worldId: number;

  sceneId: number;

  sceneCode: string;

  positionX: number;

  positionY: number;

  positionZ: number;

  rotationY: number;

  characterName: string;

  avatarCode: string;

  avatarModelUrl: string;

  simulationTps: number;

  snapshotHz: number;

  dayCycleEpochMs?: number;

  dayCycleDurationSeconds?: number;

  serverTimeMs?: number;
}
