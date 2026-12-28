export interface NpcVectorDto {
  x: number;

  y: number;

  z: number;
}

export interface NpcDto {
  id: number;

  npcCode: string;

  name: string;

  npcType: string;

  roleCode: string;

  sceneId: number;

  buildingId: number | null;

  modelKey: string;

  modelAssetId: number | null;

  interactionRadius: number;

  position: NpcVectorDto;

  rotation: NpcVectorDto;
}
