import type { NpcDto } from "../contracts/npc";
import { people, type Person } from "./people";

export function npcToPerson(npc: NpcDto, index: number): Person {
  const template = people[index % people.length];
  return {
    ...template,
    id: npc.id,
    name: npc.name,
    role: npc.roleCode,
    x: npc.position.x,
    y: npc.position.y,
    z: npc.position.z,
    yaw: npc.rotation.y,
    moving: false,
    riding: false,
    state: "Idle",
  };
}
