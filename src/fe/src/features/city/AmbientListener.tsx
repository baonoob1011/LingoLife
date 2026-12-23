import { useEffect, useRef, useState } from "react";
import { playerRoomPos } from "../../engine/cafeObjects";
import { useCafeSim, type LiveCaption } from "../../engine/cafeSimulation";
import { usePortal } from "../../engine/Portals";
import { speak, stopSpeaking } from "../taxi";
import { AMBIENT_SCENES, type AmbientScene } from "./cafePassiveData";

type PlayingLine = {
  scene: AmbientScene;
  lineIndex: number;
  distance: number;
};

function nearestScene(lastId: string | null) {
  let best: { scene: AmbientScene; distance: number } | null = null;
  for (const scene of AMBIENT_SCENES) {
    const distance = Math.hypot(
      playerRoomPos.x - scene.pos[0],
      playerRoomPos.z - scene.pos[1],
    );
    if (distance > 8.8) continue;
    const penalty = scene.id === lastId ? 3.2 : 0;
    if (!best || distance + penalty < best.distance) {
      best = { scene, distance };
    }
  }
  return best;
}

export function AmbientListener({ enabled }: { enabled: boolean }) {
  const talking = usePortal((s) => s.talking);
  const inspectingId = usePortal((s) => s.inspectingId);
  const greeting = usePortal((s) => s.greeting);
  const liveCaption = useCafeSim((s) => s.liveCaption);
  const [current, setCurrent] = useState<PlayingLine | null>(null);
  const [liveLine, setLiveLine] = useState<{
    caption: LiveCaption;
    distance: number;
  } | null>(null);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showVi, setShowVi] = useState(false);

  const lastSceneId = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!liveCaption) return;
    const isPlayerReady = liveCaption.en.startsWith("Your ");
    if (!isPlayerReady && (!enabled || talking || inspectingId || greeting)) {
      return;
    }
    const dist = Math.hypot(
      playerRoomPos.x - liveCaption.sourcePos[0],
      playerRoomPos.z - liveCaption.sourcePos[1],
    );
    const vol = isPlayerReady
      ? 0.96
      : Math.max(0.22, Math.min(0.95, 1 - dist / 10.5));
    setCurrent(null);
    setLiveLine({ caption: liveCaption, distance: dist });
    speak(liveCaption.en, {
      gender: liveCaption.gender,
      rate: 0.95,
      volume: vol,
    });
    const hide = window.setTimeout(() => {
      setLiveLine((prev) =>
        prev?.caption.id === liveCaption.id ? null : prev,
      );
    }, 4500);
    return () => window.clearTimeout(hide);
  }, [liveCaption, enabled, talking, inspectingId, greeting]);

  function clearTimers() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }

  function playScene(scene: AmbientScene, distance: number) {
    clearTimers();
    lastSceneId.current = scene.id;
    const volume = Math.max(0.18, Math.min(0.95, 1 - distance / 9.8));
    const first = scene.lines[0];
    setCurrent({ scene, lineIndex: 0, distance });

    speak(first.en, {
      gender: first.gender,
      rate: 0.94,
      volume,
      onEnd: () => {
        const second = scene.lines[1];
        if (!second) {
          const hide = window.setTimeout(() => setCurrent(null), 2600);
          timers.current.push(hide);
          return;
        }
        const pause = window.setTimeout(() => {
          const s = usePortal.getState();
          if (s.talking || s.inspectingId || s.greeting) return;
          const freshDist = Math.hypot(
            playerRoomPos.x - scene.pos[0],
            playerRoomPos.z - scene.pos[1],
          );
          const secondVol = Math.max(0.18, Math.min(0.95, 1 - freshDist / 9.8));
          setCurrent({ scene, lineIndex: 1, distance: freshDist });
          speak(second.en, {
            gender: second.gender,
            rate: 0.94,
            volume: secondVol,
            onEnd: () => {
              const hide = window.setTimeout(() => setCurrent(null), 3200);
              timers.current.push(hide);
            },
          });
        }, 480);
        timers.current.push(pause);
      },
    });
  }

  useEffect(() => {
    if (!enabled || talking || inspectingId || greeting) {
      clearTimers();
      setCurrent(null);
      return;
    }

    const scheduleNext = (delayMs: number) => {
      const id = window.setTimeout(() => {
        const s = usePortal.getState();
        if (s.talking || s.inspectingId || s.greeting) return;
        const hit = nearestScene(lastSceneId.current);
        if (hit) playScene(hit.scene, hit.distance);
        scheduleNext(18000);
      }, delayMs);
      timers.current.push(id);
    };

    // Wait 7.5s after entering so Leo's entry greeting finishes uninterrupted
    scheduleNext(7500);
    return () => {
      clearTimers();
    };
  }, [enabled, talking, inspectingId, greeting]);

  const activeLive = liveLine && !talking && !inspectingId ? liveLine : null;
  if (!activeLive && (!enabled || talking || inspectingId || !current))
    return null;

  const spot = activeLive ? "Live at Counter" : current!.scene.spotLabel;
  const dist = activeLive ? activeLive.distance : current!.distance;
  const speaker = activeLive
    ? activeLive.caption.speaker
    : current!.scene.lines[current!.lineIndex].speaker;
  const en = activeLive
    ? activeLive.caption.en
    : current!.scene.lines[current!.lineIndex].en;
  const vi = activeLive
    ? activeLive.caption.vi
    : current!.scene.lines[current!.lineIndex].vi;

  return (
    <aside className="ambientCard" aria-live="polite">
      <div className="ambientHead">
        <span>
          🎧 {spot} · {dist.toFixed(1)}m
        </span>
        <div className="ambientBtns">
          <button
            type="button"
            aria-pressed={showSubtitles}
            onClick={() => setShowSubtitles((v) => !v)}
          >
            CC
          </button>
          <button
            type="button"
            aria-pressed={showVi}
            onClick={() => setShowVi((v) => !v)}
          >
            VI
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeLive) {
                speak(en, {
                  gender: activeLive.caption.gender,
                  rate: 0.94,
                  volume: 0.9,
                });
              } else if (current) {
                playScene(current.scene, current.distance);
              }
            }}
          >
            🔊
          </button>
          <button
            type="button"
            onClick={() => {
              clearTimers();
              stopSpeaking();
              setCurrent(null);
              setLiveLine(null);
            }}
          >
            ×
          </button>
        </div>
      </div>
      {showSubtitles && (
        <>
          <p className="ambientEn">
            <strong>{speaker}:</strong> “{en}”
          </p>
          {showVi && <small className="ambientVi">{vi}</small>}
        </>
      )}
    </aside>
  );
}
