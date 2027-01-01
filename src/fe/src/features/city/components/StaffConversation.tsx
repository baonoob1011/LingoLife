import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { CafeCatalogData } from "../../../contracts/cafeCatalog";
import type { NpcDto } from "../../../contracts/npc";
import { askNpc } from "../npcDialogueService";
import { StoreOrderPanel } from "./StoreOrderPanel";

type ConversationMessage = {
  id: number;

  sender: "customer" | "staff";

  text: string;
};

type StaffConversationProps = {
  npc: NpcDto | undefined;

  catalog: CafeCatalogData | null;

  locale: string;

  onClose: () => void;
};

export function StaffConversation({
  npc,
  catalog,
  locale,
  onClose,
}: StaffConversationProps) {
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [orderOpen, setOrderOpen] = useState(false);
  const nextMessageId = useRef(0);
  const requestController = useRef<AbortController | null>(null);
  const messageList = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    messageList.current?.scrollTo({ top: messageList.current.scrollHeight });
  }, [messages, error]);

  useEffect(
    () => () => {
      requestController.current?.abort();
    },
    [],
  );

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;

    if (!npc) {
      setError("Staff information is unavailable for this location.");
      return;
    }

    const customerMessage: ConversationMessage = {
      id: ++nextMessageId.current,
      sender: "customer",
      text: message,
    };
    setMessages((current) => [...current, customerMessage]);
    setDraft("");
    setBusy(true);
    setError("");
    setNotice("");

    const controller = new AbortController();
    requestController.current = controller;
    try {
      const response = await askNpc(
        npc.npcCode,
        message,
        locale,
        controller.signal,
      );
      setMessages((current) => [
        ...current,
        {
          id: ++nextMessageId.current,
          sender: "staff",
          text: response.reply,
        },
      ]);
      setNotice("Reply uses the current catalog and saved staff knowledge.");
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Staff service is unavailable. Please try again.",
      );
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div
      className="practice staff-conversation"
      role="dialog"
      aria-label="Staff conversation"
    >
      <button className="leave" type="button" onClick={onClose}>
        Close · Esc
      </button>
      {catalog && (
        <StoreOrderPanel
          catalog={catalog}
          hidden={!orderOpen}
          onBack={() => setOrderOpen(false)}
        />
      )}
      {!orderOpen && (
        <section className="desk staff-chat">
          <header className="staff-chat-header">
            <div>
              <small>
                {npc ? `${npc.name} · ${npc.roleCode}` : "Staff member"}
              </small>
              <h3>Ask the staff</h3>
            </div>
            {catalog && (
              <button type="button" onClick={() => setOrderOpen(true)}>
                Order from catalog
              </button>
            )}
          </header>
          <p className="staff-chat-hint">Ask a question about this location.</p>
          <ol
            className="staff-chat-messages"
            aria-live="polite"
            ref={messageList}
          >
            {messages.length === 0 ? (
              <li className="staff-chat-empty">
                Your questions are answered from the current catalog and saved
                staff knowledge.
              </li>
            ) : (
              messages.map((message) => (
                <li
                  className={`staff-chat-message ${message.sender}`}
                  key={message.id}
                >
                  <strong>
                    {message.sender === "staff" ? npc?.name : "You"}
                  </strong>
                  <p>{message.text}</p>
                </li>
              ))
            )}
            {busy && (
              <li className="staff-chat-pending">
                Checking location information…
              </li>
            )}
          </ol>
          {error && (
            <p className="staff-chat-error" role="alert">
              {error}
            </p>
          )}
          {notice && <small className="staff-chat-notice">{notice}</small>}
          <form className="staff-chat-form" onSubmit={sendMessage}>
            <input
              aria-label="Ask staff"
              autoComplete="off"
              maxLength={500}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Type a question…"
              value={draft}
            />
            <button disabled={busy || !draft.trim() || !npc} type="submit">
              {busy ? "…" : "Ask"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
