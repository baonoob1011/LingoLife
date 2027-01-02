import type { FormEvent } from "react";
import { Mic, Send, Square } from "lucide-react";

type VoicePhase = "idle" | "opening" | "recording" | "processing" | "playing";

type StaffChatComposerProps = {
  draft: string;

  placeholder: string;

  busy: boolean;

  checkoutBusy: boolean;

  hasNpc: boolean;

  voicePhase: VoicePhase;

  onDraftChange: (value: string) => void;

  onVoiceClick: () => void;

  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const VOICE_LABELS: Record<VoicePhase, string> = {
  idle: "Speak",
  opening: "Cancel",
  recording: "Finish",
  processing: "Cancel…",
  playing: "Stop",
};

export function StaffChatComposer({
  draft,
  placeholder,
  busy,
  checkoutBusy,
  hasNpc,
  voicePhase,
  onDraftChange,
  onVoiceClick,
  onSubmit,
}: StaffChatComposerProps) {
  return (
    <form className="staff-chat-form" onSubmit={onSubmit}>
      <button
        type="button"
        className={`staff-voice-btn${voicePhase === "recording" ? " recording" : ""}`}
        disabled={
          busy || checkoutBusy || !hasNpc || (voicePhase === "idle" && !!draft)
        }
        onClick={onVoiceClick}
      >
        {voicePhase === "recording" || voicePhase === "playing" ? (
          <Square size={14} aria-hidden="true" />
        ) : (
          <Mic size={15} aria-hidden="true" />
        )}
        <span>{VOICE_LABELS[voicePhase]}</span>
      </button>
      <input
        disabled={voicePhase !== "idle" || checkoutBusy}
        aria-label="Ask staff"
        autoComplete="off"
        maxLength={500}
        onChange={(event) => onDraftChange(event.target.value)}
        placeholder={placeholder}
        value={draft}
      />
      <button
        className="staff-send-btn"
        disabled={busy || checkoutBusy || !draft.trim() || !hasNpc}
        type="submit"
      >
        <Send size={15} aria-hidden="true" />
        <span>{busy ? "…" : "Send"}</span>
      </button>
    </form>
  );
}
