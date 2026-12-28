export interface InteriorDefinition {
  id: number;

  code: string;

  name: string;

  assetId: number | null;

  assetUri: string | null;

  assetType: string | null;

  assetStatus: string | null;

  defaultProperties: {
    renderer?: string;
    collider?: { halfX: number; halfZ: number };
  } | null;
}

export interface InteriorInstance {
  id: number;

  code: string;

  name: string;

  coordinateSpace: string;

  status: string;

  definitionId: number;

  zoneId: number | null;

  parentId: number | null;

  posX: number;

  posY: number;

  posZ: number;

  rotX: number;

  rotY: number;

  rotZ: number;

  scaleX: number;

  scaleY: number;

  scaleZ: number;

  version: number;

  propertyOverrides: Record<string, unknown> | null;
}

export interface InteriorLayout {
  scene: {
    id: number;
    code: string;
    worldId: number;
    buildingId: number | null;
    floorId: number | null;
    shellAssetUri?: string | null;
    shellAssetType?: string | null;
    shellAssetStatus?: string | null;
  };

  floors: {
    id: number;
    code: string;
    floorNumber: number;
    elevationY: number;
    ceilingHeight: number;
  }[];

  zones: {
    id: number;
    code: string;
    name: string;
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  }[];

  definitions: InteriorDefinition[];

  instances: InteriorInstance[];

  portals: {
    id: number;
    code: string;
    triggerX: number;
    triggerY: number;
    triggerZ: number;
    triggerRadius: number;
    targetSceneId: number;
  }[];
}
