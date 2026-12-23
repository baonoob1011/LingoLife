import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { registry } from "../buildings";
import { useCinema } from "./state";
type Vec = [number, number, number];
export function Box({
  p,
  d,
  c,
  lit = false,
}: {
  p: Vec;
  d: Vec;
  c: string;
  lit?: boolean;
}) {
  return (
    <mesh position={p}>
      <boxGeometry args={d} />
      {lit ? (
        <meshBasicMaterial color={c} />
      ) : (
        <meshStandardMaterial color={c} />
      )}
    </mesh>
  );
}
export function Sign({
  p,
  w,
  h,
  text,
  bg = "#18172c",
  poster = 0,
  turn = 0,
}: {
  p: Vec;
  w: number;
  h: number;
  text: string;
  bg?: string;
  poster?: number;
  turn?: number;
}) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    const resolution = w < 0.5 ? 128 : 768;
    canvas.width = resolution;
    canvas.height = Math.round((resolution * h) / w);
    const ctx = canvas.getContext("2d")!,
      H = (canvas.height * 768) / resolution;
    ctx.scale(resolution / 768, resolution / 768);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, H);
    if (poster) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, ["", "#144858", "#382452", "#151736"][poster]);
      grad.addColorStop(0.8, ["", "#fab95b", "#e46b51", "#2d8a97"][poster]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 768, H);
      ctx.fillStyle = "#ffdf99";
      ctx.beginPath();
      ctx.arc(380, H * 0.39, 208, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#191832";
      for (let i = 0; i < 32; i++) {
        const y =
          H * (0.43 + 0.19 * Math.sin(i * 0.1) + 0.08 * Math.sin(i * 7));
        ctx.fillRect(i * 24, y, 26, H - y);
      }
    }
    ctx.strokeStyle = "#ffc878";
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, 748, H - 20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = text.split("|");
    lines.forEach((line, i) => {
      ctx.fillStyle = i ? "#ffc66f" : "#fff1c7";
      ctx.font =
        "900 " +
        Math.min(156, (H / (lines.length + 1)) * (i ? 0.65 : 1)) +
        "px Georgia";
      ctx.fillText(
        line,
        384,
        poster ? H * (i ? 0.88 : 0.73) : ((i + 0.5) * H) / lines.length,
        696,
      );
    });
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, [text, bg, poster, w, h]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={p} rotation-y={turn}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}
const facade = registry.find((b) => b.id === "cinema")!;
export function Marquee() {
  const shows = useCinema((s) => s.movies);
  return (
    <group position={[facade.x, 0, facade.z + 0.28]}>
      <Box p={[0, 3.56, 0.22]} d={[8.65, 1.25, 1.22]} c="#921f39" />
      <Sign
        p={[0, 3.72, 0.84]}
        w={5.3}
        h={0.96}
        text="C I N E M A"
        bg="#801433"
      />
      <Sign
        p={[0, 3.06, 0.85]}
        w={8.6}
        h={0.35}
        text={
          "NOW SHOWING    •    " +
          shows
            .map((m) => m.time + " " + m.title.slice(0, 20))
            .join("   /   ") +
          "    •    $9"
        }
      />
      {[-1, 1].map((s, i) => (
        <group key={s}>
          <Sign
            p={[s * 3.16, 1.42, 0.12]}
            w={1.46}
            h={2.12}
            poster={i + 1}
            text={shows[i].title + "|" + (i ? "COMING SOON" : "NOW SHOWING")}
          />
          {[0, 1, 2, 3].map((j) => (
            <Box
              key={j}
              p={[s * (2.9 + j * 0.38), 3.72, 0.86]}
              d={[0.14, 0.14, 0.07]}
              c="#fff198"
              lit
            />
          ))}
          <mesh position={[s * 0.55, 1.3, 0.04]}>
            <boxGeometry args={[1.08, 2.5, 0.05]} />
            <meshStandardMaterial transparent opacity={0.25} color="#88bacf" />
          </mesh>
          <Box
            p={[s * 0.13, 1.17, 0.105]}
            d={[0.055, 0.58, 0.06]}
            c="#ffce71"
            lit
          />
        </group>
      ))}
      <pointLight
        position={[0, 2.45, 0.6]}
        intensity={5}
        distance={5}
        color="#ffab57"
      />
    </group>
  );
}
