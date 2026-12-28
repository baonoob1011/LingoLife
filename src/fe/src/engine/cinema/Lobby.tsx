import { useCinema } from "./state";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useMemo } from "react";
import { TextureLoader, SRGBColorSpace } from "three";
import { CINEMA_BRAND } from "./cinemaBrand";
import { Box, Sign } from "./Decor";
import { hosts, fixtures, doors } from "./layout";
import { Resident } from "../Residents";
import { usePortal } from "../Portals";
import { npcToPerson } from "../npcPerson";
function Logo({ width }: { width: number }) {
  const logo = useLoader(TextureLoader, CINEMA_BRAND.assets.logoPng);
  logo.colorSpace = SRGBColorSpace;
  return (
    <mesh>
      <planeGeometry
        args={[width, (width * logo.image.height) / logo.image.width]}
      />
      <meshBasicMaterial map={logo} transparent toneMapped={false} />
    </mesh>
  );
}

function Beverage() {
  return (
    <group>
      <mesh position-y={0.15}>
        <cylinderGeometry args={[0.108, 0.076, 0.3, 20]} />
        <meshStandardMaterial color="#fff5da" />
      </mesh>
      <mesh position-y={0.31}>
        <cylinderGeometry args={[0.113, 0.114, 0.021, 20]} />
        <meshStandardMaterial color={CINEMA_BRAND.colors.deepRed} />
      </mesh>
      <mesh position={[0.02, 0.38, 0]} rotation-z={-0.14}>
        <cylinderGeometry args={[0.008, 0.008, 0.14, 10]} />
        <meshStandardMaterial color="#f6dfb2" />
      </mesh>
      <group position={[0, 0.16, 0.101]}>
        <Logo width={0.134} />
      </group>
    </group>
  );
}

function Prop({ name }: { name: string }) {
  const { scene } = useLoader(GLTFLoader, "/assets/3d/" + name + ".glb");
  const copy = useMemo(() => scene.clone(), [scene]);
  return <primitive object={copy} dispose={null} />;
}

function Fixture({
  kind,
  x,
  w,
  d,
}: {
  kind: string;
  x: number;
  w: number;
  d: number;
}) {
  if (kind === "kiosk")
    return (
      <group rotation-y={Math.PI / 2}>
        <Prop name="Kiosk" />
      </group>
    );
  if (kind === "bin")
    return (
      <>
        <Box p={[0, 0.43, 0]} d={[w, 0.86, d]} c="#272437" />
        <Box p={[0, 0.77, 0]} d={[w + 0.02, 0.05, d + 0.02]} c="#efbb63" />
      </>
    );
  if (kind === "rope")
    return (
      <>
        {[-1.3, 0, 1.3].map((z) => (
          <Box key={z} p={[0, 0.52, z]} d={[0.1, 1.04, 0.1]} c="#ddae55" />
        ))}
        <Box p={[0, 0.86, 0]} d={[0.05, 0.08, d]} c="#a8193f" />
      </>
    );
  if (kind === "sofa")
    return (
      <group rotation-y={Math.PI}>
        <Box p={[0, 0.31, 0]} d={[w, 0.54, d]} c="#296566" />
        <Box p={[0, 0.7, 0.41]} d={[w, 0.85, 0.23]} c="#367779" />
        {[-1.15, 0, 1.15].map((a) => (
          <Box key={a} p={[a, 0.57, -0.12]} d={[1.12, 0.13, 0.7]} c="#478689" />
        ))}
      </group>
    );
  return (
    <>
      <Box p={[0, 0.51, 0]} d={[w, 1, d]} c="#40231b" />
      <Box p={[0, 0.94, 0.43]} d={[w, 0.035, 0.025]} c="#ffd797" lit />
      <group position={[-2.23, 0.55, 0.445]}>
        <Logo width={0.83} />
      </group>
      <Box p={[0, 1, 0]} d={[w + 0.1, 0.12, d + 0.11]} c="#dfb679" />
      <Sign
        p={[0, 0.58, 0.44]}
        w={3}
        h={0.55}
        text={x < 0 ? "BOX OFFICE · TICKETS" : "POPCORN   +   SODA"}
      />
      {[-2, 2].map((a) => (
        <group key={a} position={[a, 1.06, 0]}>
          {x < 0 ? (
            <>
              <Box p={[0, 0.27, 0]} d={[0.74, 0.52, 0.17]} c="#261e32" />
              <Sign p={[0, 0.28, 0.09]} w={0.65} h={0.38} text="TICKETS|OPEN" />
            </>
          ) : a < 0 ? (
            <Prop name="Popper" />
          ) : (
            <>
              <Box p={[0, 0.5, 0]} d={[1, 1, 0.56]} c="#251d35" />
              {[-0.32, 0, 0.32].map((v, i) => (
                <Box
                  key={v}
                  p={[v, 0.73, 0.31]}
                  d={[0.25, 0.42, 0.08]}
                  c={["#ffc652", "#dc364d", "#4ec8bb"][i]}
                  lit
                />
              ))}
            </>
          )}
        </group>
      ))}
      {x > 0 &&
        [-1, -0.7, 0.7, 1].map((a) => (
          <group key={a} position={[a, 1.06, 0]}>
            <Beverage />
          </group>
        ))}
    </>
  );
}

export function Lobby() {
  const npcs = usePortal((s) => s.visit?.npcs ?? []);
  const shows = useCinema((s) => s.movies);
  return (
    <>
      <hemisphereLight args={["#fff1d9", "#e2a0a0", 1.7]} />
      <Box p={[0, -0.1, 0]} d={[22, 0.2, 18]} c="#c9af91" />
      <Box p={[0, 0.006, 0]} d={[3.65, 0.01, 18]} c="#841c17" />
      <Box p={[0, 5.1, 0]} d={[22, 0.2, 18]} c="#211c19" />
      <Box p={[0, 3.52, 0]} d={[3.6, 2.08, 0.2]} c="#171615" />
      {[-1.45, 1.45].map((x) => (
        <Box key={x} p={[x, 4.78, 0]} d={[0.05, 0.44, 0.05]} c="#302a22" />
      ))}
      <group position={[0, 3.74, 0.115]}>
        <Logo width={2.5} />
      </group>
      <Sign
        p={[0, 2.8, 0.115]}
        w={3.4}
        h={0.45}
        text="TICKET INSPECTION  •  01 – 03"
      />
      <Sign
        p={[0, 3.42, -0.115]}
        turn={Math.PI}
        w={3.4}
        h={0.74}
        text="EXIT  /  LOBBY"
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          {[-1.4, 1.4].map((offset) => (
            <group key={offset} position={[side * 5 + offset, 5, 3.9]}>
              <Prop name="CinemaPendant" />
            </group>
          ))}
          <Box p={[side * 5, 3.4, 0]} d={[6.4, 1.6, 0.16]} c="#201916" />
          <Box p={[side * 5, 2.59, 0]} d={[6.4, 0.04, 0.17]} c="#ffc77d" lit />
          {[-2.65, 2.65].map((offset) => (
            <Box
              key={offset}
              p={[side * 5 + offset, 4.6, 0]}
              d={[0.045, 0.8, 0.045]}
              c="#302a22"
            />
          ))}
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box p={[s * 11, 2.5, 0]} d={[0.2, 5, 18]} c="#603728" />
          <Box p={[0, 2.5, s * 9]} d={[22, 5, 0.2]} c="#332320" />
          <Box p={[s * 1.75, 0.02, 0]} d={[0.04, 0.01, 18]} c="#ffce77" lit />
          <Sign
            p={[s * 5, 3.4, 0.09]}
            w={5.8}
            h={1.05}
            text={
              s < 0
                ? "SHOWTIMES|" + shows.map((show) => show.time).join("   /   ")
                : "C O N C E S S I O N S|POPCORN   •   COLA   •   CANDY"
            }
          />
          {[-5, 0, 5].map((z, i) => (
            <group key={z}>
              <Box p={[s * 5, 4.92, z]} d={[8, 0.1, 0.17]} c="#ffdb94" lit />
              <pointLight
                position={[s * 5, 4, z]}
                intensity={22}
                distance={8}
                color="#ffce8b"
              />
              <Sign
                p={[s * 10.87, 2.35, z]}
                turn={(-s * Math.PI) / 2}
                w={2.35}
                h={3.35}
                text={shows[i].title + "|" + shows[i].time}
                poster={i + 1}
              />
            </group>
          ))}
        </group>
      ))}
      {doors.map((x, i) => (
        <group key={x} position={[x, 0, -8.75]}>
          <Box p={[0, 1.52, 0]} d={[3.4, 3, 0.22]} c="#1b152c" />
          <Box p={[0, 1.36, 0.12]} d={[0.05, 2.7, 0.06]} c="#e6b35c" />
          <Sign
            p={[0, 3.35, 0.14]}
            w={5}
            h={1.23}
            text={
              "AUDITORIUM 0" +
              (i + 1) +
              "   /   " +
              shows[i].format +
              "|" +
              shows[i].title +
              "    " +
              shows[i].time
            }
            bg={shows[i].accent}
          />
          {[-1, 1].map((s) => (
            <Box
              key={s}
              p={[s * 1.6, 1.45, 0.12]}
              d={[0.075, 2.9, 0.08]}
              c="#ffdb87"
              lit
            />
          ))}
        </group>
      ))}
      {[0, 8].map((x) => (
        <group key={x} position={[x, 0, 8.74]}>
          <Box p={[0, 1.45, 0]} d={[3, 2.9, 0.2]} c="#261731" />
          <Sign
            p={[0, 3.25, -0.12]}
            turn={Math.PI}
            w={3}
            h={0.62}
            text={x ? "RESTROOMS" : "EXIT   /   STREET"}
          />
        </group>
      ))}
      {fixtures.map(([kind, x, z, w, d], i) => (
        <group key={i} position={[x, 0, z]}>
          <Fixture kind={kind} x={x} w={w} d={d} />
        </group>
      ))}
      {hosts.flatMap((host, i) => {
        const npc = npcs.find(
          (item) =>
            item.roleCode === host.role.replaceAll(" ", "_").toUpperCase(),
        );
        if (!npc) return [];
        const person = npcToPerson(npc, i);
        return [
          <group key={npc.id}>
            <Resident p={person} modelKey={npc.modelKey} />
            <Sign
              p={[person.x, 2.12, person.z]}
              w={1.64}
              h={0.37}
              text={host.role}
            />
          </group>,
        ];
      })}
    </>
  );
}
