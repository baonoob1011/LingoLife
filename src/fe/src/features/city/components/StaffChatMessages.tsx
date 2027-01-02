import type { RefObject } from "react";
import { MessageCircle, Store, Volume2 } from "lucide-react";

export type ConversationMessage = {
  id: number;

  sender: "customer" | "staff";

  text: string;
};

type StaffChatMessagesProps = {
  staffName: string;

  greetingText: string | null;

  messages: ConversationMessage[];

  busy: boolean;

  voiceIdle: boolean;

  listRef: RefObject<HTMLOListElement | null>;

  onSpeak: (text: string) => void;
};

export function StaffChatMessages({
  staffName,
  greetingText,
  messages,
  busy,
  voiceIdle,
  listRef,
  onSpeak,
}: StaffChatMessagesProps) {
  return (
    <ol className="staff-chat-messages" aria-live="polite" ref={listRef}>
      {greetingText && (
        <li className="staff-chat-message staff staff-greeting">
          <div className="staff-msg-meta">
            <strong>
              <Store size={13} aria-hidden="true" />
              {staffName}
            </strong>
            <button
              type="button"
              className="staff-listen-btn"
              disabled={!voiceIdle}
              onClick={() => onSpeak(greetingText)}
            >
              <Volume2 size={13} aria-hidden="true" />
              <span>Listen</span>
            </button>
          </div>
          <p>{greetingText}</p>
        </li>
      )}

      {messages.map((message) => (
        <li className={`staff-chat-message ${message.sender}`} key={message.id}>
          <div className="staff-msg-meta">
            <strong>{message.sender === "staff" ? staffName : "You"}</strong>
            {message.sender === "staff" && (
              <button
                type="button"
                className="staff-listen-btn"
                disabled={!voiceIdle}
                onClick={() => onSpeak(message.text)}
              >
                <Volume2 size={13} aria-hidden="true" />
                <span>Listen</span>
              </button>
            )}
          </div>
          <p>{message.text}</p>
        </li>
      ))}

      {busy && (
        <li className="staff-chat-pending">
          <MessageCircle size={14} aria-hidden="true" />
          <span>{staffName} is replying…</span>
        </li>
      )}
    </ol>
  );
}
