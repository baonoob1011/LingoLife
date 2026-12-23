import { useCinema } from "./state";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useMemo } from "react";
import { Box, Sign } from "./Decor";
import { hosts, fixtures, doors } from "./layout";
import { people } from "../people";
import { Resident } from "../Residents";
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
      <Box p={[0, 0.51, 0]} d={[w, 1, d]} c="#892140" />
      <Box p={[0, 1, 0]} d={[w + 0.1, 0.12, d + 0.11]} c="#dfb679" />
      <Sign
        p={[0, 0.58, 0.44]}
        w={3}
        h={0.55}
        text={x < 0 ? "BOX OFFICE   •   $9" : "POPCORN   +   SODA"}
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
          <Box key={a} p={[a, 1.24, 0]} d={[0.22, 0.35, 0.24]} c="#ec5c32" />
        ))}
    </>
  );
}
export function Lobby() {
  const shows = useCinema((s) => s.movies);
  return (
    <>
      <hemisphereLight args={["#fff1d9", "#e2a0a0", 1.7]} />
      <Box p={[0, -0.1, 0]} d={[22, 0.2, 18]} c="#b0765a" />
      <Box p={[0, 0.006, 0]} d={[3.65, 0.01, 18]} c="#7f1c3d" />
      <Box p={[0, 5.1, 0]} d={[22, 0.2, 18]} c="#341d35" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box p={[s * 11, 2.5, 0]} d={[0.2, 5, 18]} c="#633040" />
          <Box p={[0, 2.5, s * 9]} d={[22, 5, 0.2]} c="#44223c" />
          <Box p={[s * 1.75, 0.02, 0]} d={[0.04, 0.01, 18]} c="#ffce77" lit />
          <Sign
            p={[s * 5, 3.25, 0]}
            w={5.8}
            h={1.05}
            text={
              s < 0
                ? "T I C K E T S|16:00   /   18:30   /   21:00"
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
              "CINEMA 0" +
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
      {hosts.map(({ x, z, role }, i) => (
        <group key={role}>
          <Resident
            p={{
              ...people[i],
              id: [6, 3, 6, 5, 2, 4][i],
              x,
              z,
              yaw: 0,
              moving: false,
              riding: false,
              state: "Idle",
            }}
          />
          <Sign p={[x, 2.12, z]} w={1.64} h={0.37} text={role} />
        </group>
      ))}
    </>
  );
}
