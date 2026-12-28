import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  Mesh,
  InstancedMesh,
  Matrix4,
  HemisphereLight,
  MathUtils,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useCinema } from "./state";
import { Box, Sign } from "./Decor";
import { Lobby } from "./Lobby";
import { Screen } from "./Screen";
import { seats, shows, rowZ, pitch, tier, rowCount } from "./layout";
import { Resident } from "../Residents";
import { people } from "../people";
function Upholstery({ part, room }: { part: Mesh; room: number }) {
  const ref = useRef<InstancedMesh>(null!);
  useLayoutEffect(() => {
    seats[room].forEach(({ x, y, z }, i) =>
      ref.current.setMatrixAt(
        i,
        new Matrix4().makeTranslation(x, y, z).multiply(part.matrixWorld),
      ),
    );
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [room, part]);
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, seats[room].length]}
      dispose={null}
    />
  );
}

function Chairs({ room }: { room: number }) {
  const ticket = useCinema((s) => s.ticket);
  const { scene } = useLoader(GLTFLoader, "/assets/3d/Velvet.glb");
  const parts = useMemo(() => {
    const list: Mesh[] = [];
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (m instanceof Mesh) list.push(m);
    });
    return list;
  }, [scene]);
  return (
    <>
      {parts.map((m) => (
        <Upholstery key={m.uuid} part={m} room={room} />
      ))}
      {seats[room].map((s) => (
        <group key={s.id} position={[s.x, s.y, s.z]}>
          <Sign
            p={[0, 1.16, 0.34]}
            w={0.29}
            h={0.145}
            text={s.label}
            bg={ticket === room + 1 + " · " + s.label ? "#0c8068" : "#18172c"}
          />
          {s.audience && (
            <Resident
              p={{
                ...people[2],
                id: s.number,
                x: 0,
                z: 0.53,
                yaw: Math.PI,
                state: "Sitting",
                riding: false,
                moving: false,
              }}
            />
          )}
        </group>
      ))}
    </>
  );
}

function Auditorium({ room }: { room: number }) {
  const { width, accent } = shows[room];
  const light = useRef<HemisphereLight>(null!);
  useFrame((_, dt) => {
    light.current.intensity = MathUtils.damp(
      light.current.intensity,
      useCinema.getState().playing ? 0.38 : 1.75,
      1.4,
      dt,
    );
  });
  return (
    <>
      <hemisphereLight ref={light} args={["#ffe9d9", "#9e758c", 1.75]} />
      <pointLight
        position={[0, 5, -9]}
        intensity={38}
        distance={17}
        color="#abc9ff"
      />
      <Box p={[0, -0.12, -1]} d={[18, 0.24, 22]} c="#25192b" />
      <Box p={[0, 11, -1]} d={[18, 0.3, 22]} c="#171428" />
      <Box p={[0, 5.5, -11.92]} d={[18, 11, 0.16]} c="#130e1d" />
      <Box p={[0, 5.5, 10]} d={[18, 11, 0.2]} c="#271829" />
      <Box p={[0, 5, 9.8]} d={[4, 1.2, 0.18]} c="#080912" />
      <Box p={[0, 5, 9.66]} d={[0.53, 0.29, 0.15]} c="#96c8eb" lit />
      <Sign
        p={[0, 3.85, 9.78]}
        w={3.5}
        h={0.61}
        turn={Math.PI}
        text="EXIT   •   LOBBY"
      />
      <Box p={[0, 2.47, 9.77]} d={[3.4, 2, 0.21]} c={accent} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box p={[s * 8.95, 5.5, -1]} d={[0.2, 11, 22]} c="#1a1528" />
          <Box p={[s * 8.74, 1.43, -8.68]} d={[0.16, 2.86, 2.3]} c={accent} />
          <Sign
            p={[s * 8.6, 3.16, -8.68]}
            turn={(-s * Math.PI) / 2}
            text="EMERGENCY EXIT"
            w={1.35}
            h={0.46}
            bg="#16886d"
          />
          {Array.from({ length: 9 }, (_, i) => (
            <group key={i} position={[s * 8.66, 0, i * 1.9 - 6.5]}>
              <Box p={[0, 5, 0]} d={[0.29, 7.85, 1.7]} c={accent} />
              <Box
                p={[-s * 0.16, 5, -0.77]}
                d={[0.04, 7.8, 0.04]}
                c="#f49558"
                lit
              />
              <Box p={[-s * 0.48, 7, 0]} d={[0.8, 1, 0.68]} c="#0d101a" />
              <Box p={[-s * 3.4, 10.68, 0]} d={[1.2, 0.28, 0.7]} c="#090911" />
            </group>
          ))}
        </group>
      ))}
      {Array.from({ length: rowCount }, (_, i) => {
        const z = rowZ(i),
          depth = i === rowCount - 1 ? 10 - (z - 1.1) : pitch,
          y = tier(z);
        return (
          <group key={i}>
            {i > 0 && (
              <Box
                p={[0, y / 2, z - 1.1 + depth / 2]}
                d={[17.9, y, depth]}
                c="#352039"
              />
            )}
            {[-7, -0.62, 0.62, 7].map((x) => (
              <Box
                key={x}
                p={[x, y + 0.012, z - 0.4]}
                d={[0.045, 0.02, 1.22]}
                c="#ffad58"
                lit
              />
            ))}
            {[-1, 1].map((s) => (
              <Sign
                key={s}
                p={[s * 1.25, y + 0.65, z + 0.36]}
                text={String.fromCharCode(65 + i)}
                w={0.34}
                h={0.25}
              />
            ))}
          </group>
        );
      })}
      <Chairs room={room} />
      <Screen room={room} width={width} />
    </>
  );
}

export default function Theater() {
  const room = useCinema((s) => s.room);
  return room < 0 ? <Lobby /> : <Auditorium room={room} />;
}
