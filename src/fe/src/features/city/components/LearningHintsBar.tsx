import { useState } from "react";
import { ChevronDown, ChevronUp, Sparkles, Target } from "lucide-react";

type LearningHintsBarProps = {
  goal: string | null;

  hints: string[];

  disabled: boolean;

  onSelectHint: (phrase: string) => void;
};

export function LearningHintsBar({
  goal,
  hints,
  disabled,
  onSelectHint,
}: LearningHintsBarProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (!goal && hints.length === 0) return null;

  return (
    <section
      className={`learning-hints-bar${collapsed ? " collapsed" : ""}`}
      aria-label="Learning goal and phrase hints"
    >
      <div className="learning-hints-head">
        <span className="learning-goal-label">
          <Target size={13} aria-hidden="true" />
          <span>{goal ?? "Practice phrases"}</span>
        </span>
        {hints.length > 0 && (
          <button
            type="button"
            className="learning-hints-toggle"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((current) => !current)}
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>{collapsed ? "Hints" : "Hide"}</span>
            {collapsed ? (
              <ChevronUp size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {!collapsed && hints.length > 0 && (
        <div className="staff-starters" aria-label="Suggested phrases">
          {hints.map((hint) => (
            <button
              key={hint}
              type="button"
              className="staff-starter-chip"
              disabled={disabled}
              onClick={() => onSelectHint(hint)}
            >
              {hint}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
