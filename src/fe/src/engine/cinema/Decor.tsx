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

function DigitalBoard({
  p,
  w,
  h,
  lines,
  accent = "#EE2E24",
}: {
  p: Vec;
  w: number;
  h: number;
  lines: string[];
  accent?: string;
}) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    const width = 1024;
    const height = Math.max(128, Math.round((width * h) / w));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#111216";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, Math.max(6, Math.round(height * 0.08)));
    ctx.fillRect(
      0,
      height - Math.max(4, Math.round(height * 0.06)),
      width,
      Math.max(4, Math.round(height * 0.06)),
    );
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rowH = height / lines.length;
    lines.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? "#FFFFFF" : "#F5D7C8";
      const size = Math.min(
        Math.round(rowH * (i === 0 ? 0.56 : 0.44)),
        i === 0 ? 54 : 38,
      );
      ctx.font = `800 ${size}px "Segoe UI", Arial, sans-serif`;
      ctx.fillText(line, width / 2, rowH * (i + 0.5) + 2, width - 48);
    });
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [lines, w, h, accent]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={p}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

/**
 * Exterior-only CGV Cinemas digital showtime & box-office displays synchronized
 * with the live cinema movie catalog (replaces the legacy generic marquee).
 */
export function Marquee() {
  const shows = useCinema((s) => s.movies);
  const tickerLine = useMemo(
    () =>
      "NOW SHOWING  •  " +
      shows
        .map((m) => `${m.time} ${m.title.toUpperCase()} (${m.format})`)
        .join("   |   ") +
      "  •  TICKETS $9",
    [shows],
  );
  const entranceLines = useMemo(
    () => ["BOX OFFICE · TICKETS · ENTRANCE", "OPEN DAILY 08:30 – 23:30"],
    [],
  );
  return (
    <group position={[facade.x, 0, facade.z]}>
      <DigitalBoard
        p={[0, 2.86, 0.452]}
        w={2.48}
        h={0.32}
        lines={entranceLines}
      />
      <DigitalBoard
        p={[0, 3.16, 1.078]}
        w={8.48}
        h={0.21}
        lines={[tickerLine]}
      />
    </group>
  );
}
