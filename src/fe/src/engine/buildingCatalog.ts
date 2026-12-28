import { cells, footprints } from "./city";
import { rebuildBuildingSpatialIndices, registry } from "./buildings";

interface EntranceMetadata {
  code: string;

  primary: boolean;

  posX: number;

  posY: number;

  posZ: number;

  targetSceneId: number | null;
}

export interface BuildingMetadata {
  code: string;

  displayName: string;

  buildingTypeCode: string;

  worldId: number;

  worldCode: string;

  zoneCode: string;

  posX: number;

  posY: number;

  posZ: number;

  rotX: number;

  rotY: number;

  rotZ: number;

  scaleX: number;

  scaleY: number;

  scaleZ: number;

  width: number;

  depth: number;

  height: number | null;

  facingSide: number;

  footprintRearZ: number;

  entrances: EntranceMetadata[];
}

const tolerance = 0.000001;
const equal = (left: number, right: number) =>
  Number.isFinite(left) && Math.abs(left - right) <= tolerance;

export function applyBuildingCatalog(
  worldCode: string,
  worldId: number,
  buildings: BuildingMetadata[],
): void {
  const byCode = new Map(
    buildings.map((building) => [building.code, building]),
  );
  if (
    byCode.size !== footprints.length ||
    buildings.length !== footprints.length
  ) {
    throw new Error(
      "Building catalog count or codes differ from the city scene",
    );
  }

  const updates = footprints.map((footprint) => {
    const building = byCode.get(footprint.id);
    const entrance = building?.entrances.find((item) => item.primary);
    const lot = cells
      .flatMap((cell) => cell.lots)
      .find((item) => item.site === footprint.id);
    const rendered = registry.find((item) => item.id === footprint.id);
    if (
      !building ||
      !entrance ||
      !rendered ||
      building.worldCode !== worldCode ||
      building.worldId !== worldId ||
      building.zoneCode !== `${worldCode}:${footprint.cell}` ||
      building.facingSide !== footprint.side ||
      !equal(building.posX, footprint.x) ||
      !equal(building.posY, 0) ||
      !equal(building.posZ, footprint.z) ||
      !equal(building.width, footprint.width) ||
      !equal(building.depth, Math.abs(footprint.rear - footprint.z)) ||
      !equal(building.footprintRearZ, footprint.rear) ||
      !equal(building.rotX, 0) ||
      !equal(building.rotY, footprint.side === 1 ? Math.PI : 0) ||
      !equal(building.rotZ, 0) ||
      !equal(building.scaleX, 1) ||
      !equal(building.scaleY, 1) ||
      !equal(building.scaleZ, 1) ||
      !equal(entrance.posX, footprint.x) ||
      !equal(entrance.posY, 0) ||
      !equal(entrance.posZ, footprint.z)
    ) {
      throw new Error(
        `Building geometry or portal differs from collision map: ${footprint.id}`,
      );
    }
    if (
      entrance.targetSceneId === null ||
      !Number.isInteger(entrance.targetSceneId)
    ) {
      throw new Error(
        `Building catalog is missing an interior scene: ${footprint.id}`,
      );
    }
    return { footprint, building, entrance, lot, rendered };
  });

  for (const { footprint, building, entrance, lot, rendered } of updates) {
    footprint.x = building.posX;
    footprint.z = building.posZ;
    footprint.width = building.width;
    footprint.rear = building.footprintRearZ;
    footprint.side = building.facingSide;
    if (lot) {
      lot.x = building.posX;
      lot.z = building.posZ;
      lot.width = building.width;
      lot.side = building.facingSide;
    }
    rendered.x = building.posX;
    rendered.z = building.posZ;
    rendered.width = building.width;
    rendered.rear = building.footprintRearZ;
    rendered.side = building.facingSide;
    rendered.name = building.displayName;
    rendered.buildingType = building.buildingTypeCode;
    rendered.worldId = building.worldId;
    rendered.interiorSceneId = entrance.targetSceneId;
    rendered.entrancePortal = [entrance.posX, entrance.posZ];
  }
  rebuildBuildingSpatialIndices();
}
