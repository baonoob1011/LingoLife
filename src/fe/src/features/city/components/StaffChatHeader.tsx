import { BookOpen, GraduationCap, Volume2, VolumeX } from "lucide-react";
import {
  CEFR_LEVEL_OPTIONS,
  type CefrLevel,
} from "../../../contracts/npcDialogue";

type StaffChatHeaderProps = {
  staffInitial: string;

  staffName: string;

  roleLabel: string;

  storeName?: string;

  cefrLevel: CefrLevel;

  autoSpeak: boolean;

  hasMenu: boolean;

  menuOpen: boolean;

  onChangeCefrLevel: (level: CefrLevel) => void;

  onToggleAutoSpeak: () => void;

  onToggleMenu: () => void;
};

export function StaffChatHeader({
  staffInitial,
  staffName,
  roleLabel,
  storeName,
  cefrLevel,
  autoSpeak,
  hasMenu,
  menuOpen,
  onChangeCefrLevel,
  onToggleAutoSpeak,
  onToggleMenu,
}: StaffChatHeaderProps) {
  return (
    <header className="staff-chat-header">
      <div className="staff-identity">
        <span className="staff-avatar" aria-hidden="true">
          {staffInitial}
        </span>
        <div>
          <div className="staff-title-row">
            <h3>{staffName}</h3>
            <span className="staff-role-pill">{roleLabel}</span>
          </div>
          {storeName && <p className="staff-chat-subtitle">{storeName}</p>}
        </div>
      </div>
      <div className="staff-header-actions">
        <label
          className="staff-level-picker"
          title="English proficiency level (CEFR)"
        >
          <GraduationCap size={14} aria-hidden="true" />
          <select
            className="staff-level-select"
            aria-label="English level (CEFR)"
            value={cefrLevel}
            onChange={(event) =>
              onChangeCefrLevel(event.target.value as CefrLevel)
            }
          >
            {CEFR_LEVEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="staff-voice-toggle"
          aria-pressed={autoSpeak}
          aria-label={autoSpeak ? "Mute staff voice" : "Enable staff voice"}
          title={autoSpeak ? "Voice on" : "Voice muted"}
          onClick={onToggleAutoSpeak}
        >
          {autoSpeak ? (
            <Volume2 size={15} aria-hidden="true" />
          ) : (
            <VolumeX size={15} aria-hidden="true" />
          )}
        </button>
        {hasMenu && (
          <button
            type="button"
            className={`staff-menu-cta${menuOpen ? " active" : ""}`}
            aria-pressed={menuOpen}
            onClick={onToggleMenu}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>{menuOpen ? "Hide menu" : "Menu"}</span>
          </button>
        )}
      </div>
    </header>
  );
}
