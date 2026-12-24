import { memo, useEffect, useMemo, useRef, useState } from "react";
import { CAFE_OBJECTS } from "../../engine/cafeObjects";
import { usePortal } from "../../engine/Portals";
import { speak } from "../taxi";
import {
  CAFE_AI_ACTIVITY_EVENT,
  CAFE_MASTERY_CHANGED_EVENT,
  CAFE_OBJECT_VOCAB,
  loadVocabStages,
  type VocabStage,
} from "./cafePassiveData";
import { coffeeScenarios, loadCafeProgress } from "./lessons";
import "./cafeMastery.css";

const OBJECT_WEIGHT = 55;
const SCENARIO_WEIGHT = 45;
const PRACTICED_CREDIT = 0.7;
const ENCOUNTERED_CREDIT = 0.35;

type MasterySnapshot = {
  stages: Record<string, VocabStage>;
  completedScenarios: string[];
  savedCount: number;
};

function readSnapshot(): MasterySnapshot {
  const prog = loadCafeProgress();
  return {
    stages: loadVocabStages(),
    completedScenarios: prog.completed,
    savedCount: prog.savedPhrases.length,
  };
}

function calcMasteryPercent(snap: MasterySnapshot): {
  percent: number;
  foundCount: number;
  masteredCount: number;
} {
  const totalObjects = CAFE_OBJECTS.length;
  let objPoints = 0;
  let foundCount = 0;
  let masteredCount = 0;
  for (const obj of CAFE_OBJECTS) {
    const st = snap.stages[obj.id];
    if (st === "mastered") {
      objPoints += 1;
      foundCount++;
      masteredCount++;
    } else if (st === "practiced") {
      objPoints += PRACTICED_CREDIT;
      foundCount++;
    } else if (st === "encountered") {
      objPoints += ENCOUNTERED_CREDIT;
      foundCount++;
    }
  }
  const objScore =
    totalObjects > 0 ? (objPoints / totalObjects) * OBJECT_WEIGHT : 0;
  const scenScore =
    coffeeScenarios.length > 0
      ? (Math.min(snap.completedScenarios.length, coffeeScenarios.length) /
          coffeeScenarios.length) *
        SCENARIO_WEIGHT
      : 0;
  return {
    percent: Math.min(100, Math.round(objScore + scenScore)),
    foundCount,
    masteredCount,
  };
}

/** Isolated hover/gaze pill + Point Mode aiming reticle (zero modal re-renders). */
const CafeHoverPill = memo(function CafeHoverPill({
  stages,
  hidden,
}: {
  stages: Record<string, VocabStage>;
  hidden: boolean;
}) {
  const hoveredObject = usePortal((s) => s.hoveredObject);
  const focusedObject = usePortal((s) => s.focusedObject);
  const pointMode = usePortal((s) => s.pointMode);
  const activeObj = hoveredObject ?? focusedObject;
  if (hidden) return null;

  const st = activeObj ? stages[activeObj.id] : undefined;
  return (
    <>
      {pointMode && (
        <div
          className={`cafePointReticle ${activeObj ? (st ? "learned" : "locked") : ""}`}
          aria-hidden="true"
        >
          <span className="cafePointDot" />
        </div>
      )}
      {activeObj && (
        <button
          type="button"
          className="cafeHoverPill"
          onClick={() =>
            usePortal.setState({
              inspectingId: activeObj.id,
              hoveredObject: null,
            })
          }
        >
          <span>
            {pointMode ? "👆" : "✨"} {activeObj.label}
          </span>
          <small>
            {st === "mastered"
              ? "★ Mastered · Click/E"
              : st === "practiced"
                ? "✓ Practiced · Click/E"
                : st === "encountered"
                  ? "✓ Đã học · Click/E ôn lại"
                  : "Click hoặc E để học"}
          </small>
        </button>
      )}
    </>
  );
});

/**
 * Juniper Coffee HUD layer (FR-13):
 * 1) Isolated floating 3D Hover/Focus English label with click-to-inspect
 * 2) Top-right Shop Mastery (0-100%) pill & Collection Checklist modal
 * 3) Exit Learning Summary card shown upon leaving Juniper Coffee after activity
 */
export function CafeMasteryHud() {
  const visitId = usePortal((s) => s.visit?.building.id ?? null);
  const loading = usePortal((s) => s.loading);
  const talking = usePortal((s) => s.talking);
  const inspectingId = usePortal((s) => s.inspectingId);
  const pointMode = usePortal((s) => s.pointMode);

  const [snap, setSnap] = useState<MasterySnapshot>(() => readSnapshot());
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [exitSummary, setExitSummary] = useState<{
    newObjects: number;
    newScenarios: number;
    aiTurns: number;
    percent: number;
    masteredCount: number;
  } | null>(null);

  const inCafe = visitId === "cafe" && !loading;
  const wasInCafe = useRef(false);
  const entrySnap = useRef<MasterySnapshot | null>(null);
  const sessionAiTurns = useRef(0);

  useEffect(() => {
    usePortal.setState({ learnedCafeObjectIds: Object.keys(snap.stages) });
  }, [snap.stages]);

  useEffect(() => {
    const sync = () => setSnap(readSnapshot());
    const onAiActivity = (ev: Event) => {
      const detail = (ev as CustomEvent<{ turns?: number }>).detail;
      sessionAiTurns.current += detail?.turns ?? 1;
    };
    window.addEventListener(CAFE_MASTERY_CHANGED_EVENT, sync);
    window.addEventListener(CAFE_AI_ACTIVITY_EVENT, onAiActivity);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CAFE_MASTERY_CHANGED_EVENT, sync);
      window.removeEventListener(CAFE_AI_ACTIVITY_EVENT, onAiActivity);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!checklistOpen && !exitSummary) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setChecklistOpen(false);
        setExitSummary(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [checklistOpen, exitSummary]);

  useEffect(() => {
    if (inCafe && !wasInCafe.current) {
      wasInCafe.current = true;
      const current = readSnapshot();
      entrySnap.current = current;
      sessionAiTurns.current = 0;
      setSnap(current);
      setExitSummary(null);
    } else if (!visitId && wasInCafe.current) {
      wasInCafe.current = false;
      setChecklistOpen(false);
      const after = readSnapshot();
      const before = entrySnap.current ?? after;
      const beforeStats = calcMasteryPercent(before);
      const afterStats = calcMasteryPercent(after);
      const newObjects = Math.max(
        0,
        afterStats.foundCount - beforeStats.foundCount,
      );
      const newScenarios = Math.max(
        0,
        after.completedScenarios.length - before.completedScenarios.length,
      );
      const stageUpgraded =
        afterStats.percent > beforeStats.percent ||
        afterStats.masteredCount > beforeStats.masteredCount;
      const aiTurns = sessionAiTurns.current;
      if (
        newObjects > 0 ||
        newScenarios > 0 ||
        stageUpgraded ||
        aiTurns > 0 ||
        after.savedCount > before.savedCount
      ) {
        setExitSummary({
          newObjects,
          newScenarios,
          aiTurns,
          percent: afterStats.percent,
          masteredCount: afterStats.masteredCount,
        });
      }
      setSnap(after);
    }
  }, [inCafe, visitId]);

  const stats = useMemo(() => calcMasteryPercent(snap), [snap]);

  return (
    <>
      <CafeHoverPill
        stages={snap.stages}
        hidden={!inCafe || talking || Boolean(inspectingId) || checklistOpen}
      />

      {inCafe && !talking && !inspectingId && (
        <div className="cafeTopRightHud">
          <button
            type="button"
            className={`cafePointBtn ${pointMode ? "active" : ""}`}
            aria-pressed={pointMode}
            onClick={() =>
              usePortal.setState((s) => ({ pointMode: !s.pointMode }))
            }
          >
            {pointMode ? "👆 Đang chỉ tay · Q" : "👆 Chỉ tay · Q"}
          </button>
          <button
            type="button"
            className="cafeMasteryBtn"
            onClick={() => setChecklistOpen((v) => !v)}
          >
            <span>☕ Mastery {stats.percent}%</span>
            <span className="cafeMasteryCount">
              ({stats.foundCount}/{CAFE_OBJECTS.length})
            </span>
          </button>
        </div>
      )}

      {inCafe && checklistOpen && (
        <section
          className="cafeMasteryModal"
          role="dialog"
          aria-modal="true"
          aria-label="Juniper Coffee Shop Mastery"
        >
          <div className="cafeMasteryHead">
            <h3>☕ Tiến độ hoàn thành Juniper Coffee ({stats.percent}%)</h3>
            <button
              type="button"
              className="cafeAiSaveBtn cafeModalCloseBtn"
              onClick={() => setChecklistOpen(false)}
            >
              Đóng · Esc
            </button>
          </div>
          <div className="cafeMasteryBar">
            <div
              className="cafeMasteryFill"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
          <div className="cafeMasteryStats">
            <div className="cafeMasteryStat">
              <strong>
                {stats.foundCount}/{CAFE_OBJECTS.length}
              </strong>
              <small>Đồ vật đã khám phá</small>
            </div>
            <div className="cafeMasteryStat">
              <strong>{stats.masteredCount}</strong>
              <small>Từ Mastered ★</small>
            </div>
            <div className="cafeMasteryStat">
              <strong>
                {snap.completedScenarios.length}/{coffeeScenarios.length}
              </strong>
              <small>Kịch bản xong</small>
            </div>
          </div>

          <small className="cafeMasteryTip">
            Chấm sáng & vòng tròn chỉ hiện ở đồ vật chưa học (học xong sẽ tự ẩn
            cho thoáng quán). Bấm vào mục đã khám phá bên dưới để xem lại thẻ từ
            bất cứ lúc nào!
          </small>

          <div className="cafeCollectionGrid">
            {CAFE_OBJECTS.map((obj) => {
              const st = snap.stages[obj.id];
              const entry = CAFE_OBJECT_VOCAB[obj.id];
              return (
                <button
                  key={obj.id}
                  type="button"
                  disabled={!st}
                  className={`cafeCollectionItem ${!st ? "locked" : ""} ${st === "mastered" ? "mastered" : ""}`}
                  onClick={() => {
                    if (st && entry) {
                      speak(entry.word, { gender: "male", rate: 0.92 });
                      setChecklistOpen(false);
                      usePortal.setState({
                        inspectingId: obj.id,
                        hoveredObject: null,
                      });
                    }
                  }}
                >
                  <span>{st ? obj.label : "??? Chưa khám phá"}</span>
                  <span>
                    {st === "mastered"
                      ? "★"
                      : st === "practiced"
                        ? "✓"
                        : st === "encountered"
                          ? "•"
                          : "🔒"}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="startTalkBtn"
            onClick={() => {
              setChecklistOpen(false);
              usePortal.setState({
                talking: true,
                talkTarget: "ai",
                greeting: false,
                hoveredObject: null,
              });
            }}
          >
            ✨ Mở Nói tự do & Hỏi Gia sư AI với Leo →
          </button>
        </section>
      )}

      {!visitId && exitSummary && (
        <section
          className="cafeMasteryModal"
          role="dialog"
          aria-modal="true"
          aria-label="Juniper Coffee Exit Learning Summary"
        >
          <div className="cafeMasteryHead">
            <h3>🎉 Tổng kết phiên học — Juniper Coffee</h3>
            <button
              type="button"
              className="cafeAiSaveBtn cafeModalCloseBtn"
              onClick={() => setExitSummary(null)}
            >
              Đóng · Esc
            </button>
          </div>
          <div className="cafeMasteryBar">
            <div
              className="cafeMasteryFill"
              style={{ width: `${exitSummary.percent}%` }}
            />
          </div>
          <div className="cafeMasteryStats">
            <div className="cafeMasteryStat">
              <strong>+{exitSummary.newObjects}</strong>
              <small>Đồ vật mới học</small>
            </div>
            <div className="cafeMasteryStat">
              <strong>+{exitSummary.newScenarios + exitSummary.aiTurns}</strong>
              <small>Kịch bản / Lượt AI</small>
            </div>
            <div className="cafeMasteryStat">
              <strong>{exitSummary.percent}%</strong>
              <small>Tiến độ quán</small>
            </div>
          </div>
          <p className="cafeExitNote">
            {exitSummary.masteredCount > 0
              ? `Tuyệt vời! Bạn đã đạt ★ Mastered cho ${exitSummary.masteredCount} từ vựng quán cà phê.`
              : "Mẹo nhỏ: Lần sau vào quán hãy thử chế độ AI Nói tự do để dùng các từ vừa học nâng lên ★ Mastered nhé!"}
          </p>
          <button
            type="button"
            className="startTalkBtn"
            onClick={() => setExitSummary(null)}
          >
            Tiếp tục khám phá Maple Street →
          </button>
        </section>
      )}
    </>
  );
}
