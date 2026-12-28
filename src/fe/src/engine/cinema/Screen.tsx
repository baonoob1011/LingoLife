import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Scene, NoBlending, VideoTexture, SRGBColorSpace } from "three";
import {
  CSS3DRenderer,
  CSS3DObject,
} from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { connect, attachLocal } from "./media";
import { useCinema } from "./state";
export function YouTubeScreen({
  room,
  width,
}: {
  room: number;
  width: number;
}) {
  const canvas = useThree((s) => s.gl.domElement);
  const ref = useRef<{ renderer: CSS3DRenderer; scene: Scene } | null>(null);
  const retry = useCinema((s) => s.retry);
  const y = 1.6 + (width * 9) / 32;
  useEffect(() => {
    const renderer = new CSS3DRenderer(),
      scene = new Scene();
    const layer = renderer.domElement;
    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
    });
    canvas.before(layer);
    canvas.style.position = "relative";
    const holder = document.createElement("div"),
      slot = document.createElement("div");
    holder.append(slot);
    holder.style.cssText = "width:1280px;height:720px;background:#100f19";
    const screen = new CSS3DObject(holder);
    screen.position.set(0, y, -11.4);
    screen.scale.setScalar(width / 1280);
    scene.add(screen);
    ref.current = { renderer, scene };
    const resize = () =>
      renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const stop = connect(slot, room);
    return () => {
      stop();
      observer.disconnect();
      layer.remove();
      canvas.style.position = "";
      ref.current = null;
    };
  }, [canvas, room, width, y, retry]);
  useFrame(({ camera }) => {
    const view = ref.current;
    if (!view) return;
    canvas.style.pointerEvents =
      useCinema.getState().panel === "Remote" ? "none" : "auto";
    camera.updateMatrixWorld();
    view.renderer.render(view.scene, camera);
  });
  useEffect(
    () => () => {
      canvas.style.pointerEvents = "";
    },
    [canvas],
  );
  return (
    <mesh position={[0, y, -11.4]}>
      <planeGeometry args={[width, (width * 9) / 16]} />
      <meshBasicMaterial
        color="#000000"
        transparent
        blending={NoBlending}
        opacity={0}
      />
    </mesh>
  );
}

function LocalScreen({ file, width }: { file: File; width: number }) {
  const ref = useRef<import("three").MeshBasicMaterial>(null!);
  useEffect(() => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.src = url;
    video.playsInline = true;
    const texture = new VideoTexture(video);
    texture.colorSpace = SRGBColorSpace;
    const material = ref.current;
    material.map = texture;
    material.needsUpdate = true;
    const stop = attachLocal(video);
    return () => {
      stop();
      video.pause();
      video.removeAttribute("src");
      video.load();
      texture.dispose();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    <mesh position={[0, 1.6 + (width * 9) / 32, -11.4]}>
      <planeGeometry args={[width, (width * 9) / 16]} />
      <meshBasicMaterial ref={ref} toneMapped={false} />
    </mesh>
  );
}

export function Screen({ room, width }: { room: number; width: number }) {
  const file = useCinema((s) => s.local);
  return file ? (
    <LocalScreen file={file} width={width} />
  ) : (
    <YouTubeScreen room={room} width={width} />
  );
}
