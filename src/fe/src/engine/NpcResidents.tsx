import { memo } from "react";
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import type { NpcDto } from "../contracts/npc";
import { Resident } from "./Residents";
import { npcToPerson } from "./npcPerson";
import { applyNpcMotion } from "./npcMotionRuntime";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { people } from "./people";

function NpcResident({ npc, index }: { npc: NpcDto; index: number }) {
  const person = useMemo(() => npcToPerson(npc, index), [npc, index]);
  const busPassenger =
    npc.buildingId === null &&
    index < people.length &&
    people[index].busPassenger
      ? people[index]
      : null;
  useFrame((_, dt) => {
    if (localPlayerRuntime.indoor) return;
    if (busPassenger) return;
    applyNpcMotion(person, npc.sceneId, dt);
    if (npc.buildingId === null && index < people.length) {
      people[index].x = person.x;
      people[index].y = person.y;
      people[index].z = person.z;
      people[index].yaw = person.yaw;
    }
  });
  return (
    <Resident p={busPassenger ?? person} modelKey={npc.modelKey} outdoor />
  );
}

export const NpcResidents = memo(function NpcResidents({
  npcs,
}: {
  npcs: NpcDto[];
}) {
  const orderedNpcs = useMemo(
    () =>
      npcs
        .filter((npc) => npc.buildingId === null)
        .sort((left, right) => left.npcCode.localeCompare(right.npcCode)),
    [npcs],
  );
  return orderedNpcs.map((npc, index) => (
    <NpcResident key={npc.id} npc={npc} index={index} />
  ));
});
