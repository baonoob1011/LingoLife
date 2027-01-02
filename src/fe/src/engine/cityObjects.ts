import { registry } from "./buildings";
import { cells, nodes } from "./city";
import {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_LOCAL_BOUNDS,
  EUROPEAN_PARK_OFFSET,
  SOUTH_GATE_BARRIER_BOX,
} from "./southExtension";
import { cityBuildingVocabularyCode } from "../features/city/cityVocabulary";
import type { CafeObjectAnchor } from "./cafeObjects";

export type CityObjectAnchor = CafeObjectAnchor & {
  objectCode: string;
};

function buildCityObjects(): CityObjectAnchor[] {
  const anchors: CityObjectAnchor[] = [];

  // 1. All 35 city buildings & storefronts (placed near entrance / signage).
  for (const building of registry) {
    const objectCode = cityBuildingVocabularyCode(building.id);
    if (!objectCode) continue;
    const [doorX, doorZ] = building.entrancePortal;
    const facing = building.site?.side ?? 1;
    anchors.push({
      id: `city:${objectCode}:${building.id}`,
      objectCode,
      label: building.name,
      pos: [doorX, 1.85, doorZ + facing * 0.65],
      radius: 1.1,
    });
  }

  // 2. Street furniture across all city blocks (streetlights & benches).
  let lampIndex = 0;
  let benchIndex = 0;
  for (const cell of cells) {
    for (const raw of cell.props) {
      const kind = String(raw[0]);
      const x = Number(raw[1]);
      const z = Number(raw[2]);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      if (kind === "Light") {
        lampIndex += 1;
        anchors.push({
          id: `city:CITY_STREETLAMP:${lampIndex}`,
          objectCode: "CITY_STREETLAMP",
          label: "Streetlight",
          pos: [x, 2.2, z],
          radius: 0.75,
        });
      } else if (kind === "Bench") {
        benchIndex += 1;
        anchors.push({
          id: `city:CITY_PARK_BENCH:${benchIndex}`,
          objectCode: "CITY_PARK_BENCH",
          label: "Bench",
          pos: [x, 1.05, z],
          radius: 0.85,
        });
      }
    }
  }

  // 3. Key road intersections, traffic lights, crosswalks, sidewalks & streets.
  let intersectionIndex = 0;
  for (const node of nodes) {
    if (node.links.length < 3) continue;
    intersectionIndex += 1;
    anchors.push({
      id: `city:CITY_INTERSECTION:${intersectionIndex}`,
      objectCode: "CITY_INTERSECTION",
      label: "Intersection",
      pos: [node.x, 1.15, node.z],
      radius: 1.0,
    });
    anchors.push({
      id: `city:CITY_TRAFFIC_LIGHT:${intersectionIndex}`,
      objectCode: "CITY_TRAFFIC_LIGHT",
      label: "Traffic Light",
      pos: [node.x + 3.4, 2.6, node.z + 3.4],
      radius: 0.9,
    });
    anchors.push({
      id: `city:CITY_CROSSWALK:${intersectionIndex}`,
      objectCode: "CITY_CROSSWALK",
      label: "Crosswalk",
      pos: [node.x, 0.55, node.z + 4.4],
      radius: 0.9,
    });
  }

  // Representative sidewalk, street & south gate road barrier anchors.
  anchors.push(
    {
      id: "city:CITY_SIDEWALK:maple-main",
      objectCode: "CITY_SIDEWALK",
      label: "Sidewalk",
      pos: [-8.5, 0.7, -1.8],
      radius: 0.9,
    },
    {
      id: "city:CITY_SIDEWALK:downtown-east",
      objectCode: "CITY_SIDEWALK",
      label: "Sidewalk",
      pos: [45.0, 0.7, -1.8],
      radius: 0.9,
    },
    {
      id: "city:CITY_ROAD:maple-avenue",
      objectCode: "CITY_ROAD",
      label: "Street",
      pos: [0.0, 0.7, -16.0],
      radius: 1.0,
    },
    {
      id: "city:CITY_ROAD_BARRIER:south-gate",
      objectCode: "CITY_ROAD_BARRIER",
      label: "Road Barrier",
      pos: [
        (SOUTH_GATE_BARRIER_BOX.minX + SOUTH_GATE_BARRIER_BOX.maxX) / 2,
        1.1,
        (SOUTH_GATE_BARRIER_BOX.minZ + SOUTH_GATE_BARRIER_BOX.maxZ) / 2,
      ],
      radius: 1.0,
    },
  );

  // 4. Grand Cathedral Precinct landmarks.
  anchors.push(
    {
      id: "city:CITY_CATHEDRAL:main",
      objectCode: "CITY_CATHEDRAL",
      label: "Grand Cathedral",
      pos: [CHURCH_PRECINCT_BOUNDS.centerX, 2.4, CHURCH_PRECINCT_BOUNDS.centerZ],
      radius: 1.5,
    },
    {
      id: "city:CITY_CATHEDRAL_FOUNTAIN:courtyard",
      objectCode: "CITY_CATHEDRAL_FOUNTAIN",
      label: "Cathedral Fountain",
      pos: [11.2, 1.55, CHURCH_PRECINCT_BOUNDS.centerZ],
      radius: 1.2,
    },
    {
      id: "city:CITY_ARCH_GATE:east",
      objectCode: "CITY_ARCH_GATE",
      label: "Archway Gate",
      pos: [CHURCH_PRECINCT_BOUNDS.maxX, 2.2, CHURCH_PRECINCT_BOUNDS.centerZ],
      radius: 1.1,
    },
    {
      id: "city:CITY_IRON_FENCE:precinct",
      objectCode: "CITY_IRON_FENCE",
      label: "Iron Fence",
      pos: [CHURCH_PRECINCT_BOUNDS.maxX, 1.35, 22.6],
      radius: 0.9,
    },
    {
      id: "city:CITY_HOLIDAY_TREE:alley",
      objectCode: "CITY_HOLIDAY_TREE",
      label: "Christmas Tree",
      pos: [0.0, 2.1, 21.6],
      radius: 1.1,
    },
  );

  // 5. Jardin Royal Park landmarks (world-space coordinates via EUROPEAN_PARK_OFFSET).
  const px = (localX: number) => localX + EUROPEAN_PARK_OFFSET.x;
  const pz = (localZ: number) => localZ + EUROPEAN_PARK_OFFSET.z;
  const parkCenterX = px(EUROPEAN_PARK_LOCAL_BOUNDS.centerX);

  anchors.push(
    {
      id: "city:CITY_ROYAL_PARK:west-gate",
      objectCode: "CITY_ROYAL_PARK",
      label: "Jardin Royal Park",
      pos: [
        px(EUROPEAN_PARK_LOCAL_BOUNDS.minX),
        2.1,
        pz(EUROPEAN_PARK_LOCAL_BOUNDS.centerZ),
      ],
      radius: 1.3,
    },
    {
      id: "city:CITY_SWAN_LAKE:north",
      objectCode: "CITY_SWAN_LAKE",
      label: "Swan Lake",
      pos: [parkCenterX - 5.5, 1.1, pz(EUROPEAN_PARK_LOCAL_BOUNDS.centerZ)],
      radius: 1.3,
    },
    {
      id: "city:CITY_FOOTBRIDGE:lake",
      objectCode: "CITY_FOOTBRIDGE",
      label: "Marble Footbridge",
      pos: [parkCenterX, 1.85, pz(EUROPEAN_PARK_LOCAL_BOUNDS.centerZ)],
      radius: 1.2,
    },
    {
      id: "city:CITY_CATHEDRAL_FOUNTAIN:lotus",
      objectCode: "CITY_CATHEDRAL_FOUNTAIN",
      label: "Lotus Fountain",
      pos: [parkCenterX, 1.5, pz(EUROPEAN_PARK_LOCAL_BOUNDS.centerZ - 3.6)],
      radius: 1.1,
    },
    {
      id: "city:CITY_GAZEBO:rotunda",
      objectCode: "CITY_GAZEBO",
      label: "Lakeside Gazebo",
      pos: [parkCenterX + 11.5, 1.9, pz(EUROPEAN_PARK_LOCAL_BOUNDS.centerZ)],
      radius: 1.2,
    },
    {
      id: "city:CITY_STATUE:monument",
      objectCode: "CITY_STATUE",
      label: "Park Statue",
      pos: [parkCenterX, 2.0, pz(37.2)],
      radius: 1.1,
    },
    {
      id: "city:CITY_ROSE_GARDEN:sunken",
      objectCode: "CITY_ROSE_GARDEN",
      label: "Rose Garden",
      pos: [
        parkCenterX + 5.0,
        1.1,
        pz(EUROPEAN_PARK_LOCAL_BOUNDS.southGardenZ),
      ],
      radius: 1.2,
    },
    {
      id: "city:CITY_CATHEDRAL_FOUNTAIN:reflection",
      objectCode: "CITY_CATHEDRAL_FOUNTAIN",
      label: "Reflection Fountain",
      pos: [parkCenterX, 1.45, pz(EUROPEAN_PARK_LOCAL_BOUNDS.southGardenZ)],
      radius: 1.2,
    },
    {
      id: "city:CITY_PERGOLA:west-colonnade",
      objectCode: "CITY_PERGOLA",
      label: "Rose Pergola",
      pos: [
        px(EUROPEAN_PARK_LOCAL_BOUNDS.minX + 3.8),
        2.0,
        pz(EUROPEAN_PARK_LOCAL_BOUNDS.southGardenZ),
      ],
      radius: 1.1,
    },
    {
      id: "city:CITY_FLOWER_BED:parterre",
      objectCode: "CITY_FLOWER_BED",
      label: "Flower Bed",
      pos: [
        parkCenterX - 6.2,
        0.95,
        pz(EUROPEAN_PARK_LOCAL_BOUNDS.southGardenZ),
      ],
      radius: 1.0,
    },
    {
      id: "city:CITY_CONSERVATORY:orangerie",
      objectCode: "CITY_CONSERVATORY",
      label: "Crystal Orangerie",
      pos: [parkCenterX, 2.2, pz(EUROPEAN_PARK_LOCAL_BOUNDS.orangerieZ)],
      radius: 1.4,
    },
    {
      id: "city:CITY_OAK_TREE:arboretum",
      objectCode: "CITY_OAK_TREE",
      label: "Oak Tree",
      pos: [parkCenterX - 10.5, 2.0, pz(60.5)],
      radius: 1.2,
    },
  );

  return anchors;
}

export const CITY_OBJECTS: readonly CityObjectAnchor[] = buildCityObjects();
