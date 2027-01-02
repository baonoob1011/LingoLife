import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  CafeCatalogData,
  CafeCatalogItem,
} from "../../../contracts/cafeCatalog";
import type { NpcDto } from "../../../contracts/npc";
import type { CefrLevel } from "../../../contracts/npcDialogue";
import { staffGesture } from "../../../contracts/staffGesture";
import { useConversationalOrder } from "../hooks/useConversationalOrder";
import { useStaffSpeech } from "../hooks/useStaffSpeech";
import { askNpc } from "../npcDialogueService";
import {
  formatOrderMoney,
  draftSelection,
  matchOrderIntent,
  matchVariantFromMessage,
} from "../utils/conversationalOrder";
import {
  formatRoleLabel,
  resolveDialogueScript,
  resolveGreeting,
  resolveLearningStepHints,
  type LearningHintPhase,
} from "../utils/dialogueScripts";
import { LearningHintsBar } from "./LearningHintsBar";
import { OrderFlowStepper } from "./OrderFlowStepper";
import { StaffChatComposer } from "./StaffChatComposer";
import { StaffChatHeader } from "./StaffChatHeader";
import {
  StaffChatMessages,
  type ConversationMessage,
} from "./StaffChatMessages";
import { StoreMenuReference } from "./StoreMenuReference";

type StaffConversationProps = {
  npc: NpcDto | undefined;

  catalog: CafeCatalogData | null;

  locale: string;

  cefrLevel: CefrLevel;

  onChangeCefrLevel: (level: CefrLevel) => void;

  serveDrink: (
    item: CafeCatalogItem,
    size: string,
    total: string,
    orderNumber?: number,
  ) => boolean;

  onClose: () => void;
};

export function StaffConversation({
  npc,
  catalog,
  locale,
  cefrLevel,
  onChangeCefrLevel,
  serveDrink,
  onClose,
}: StaffConversationProps) {
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draft, setDraft] = useState("");
  const voice = useStaffSpeech(locale, setDraft, catalog);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const greetedKey = useRef("");
  const nextMessageId = useRef(0);
  const requestController = useRef<AbortController | null>(null);
  const messageList = useRef<HTMLOListElement | null>(null);

  const order = useConversationalOrder(catalog, locale, serveDrink);

  const greetingText = useMemo(
    () => resolveGreeting(catalog, locale, npc),
    [catalog, locale, npc],
  );

  const hintPhase: LearningHintPhase = order.completed
    ? "enjoy"
    : order.readyToConfirm
      ? "confirm"
      : order.draft && !order.readyToConfirm
        ? "size"
        : menuOpen || messages.length > 0
          ? "order"
          : "greet";

  const learningHints = useMemo(
    () =>
      resolveLearningStepHints(catalog, locale, hintPhase, order.draft?.item),
    [catalog, hintPhase, locale, order.draft?.item],
  );

  const activeStep = order.completed
    ? 4
    : order.readyToConfirm
      ? 3
      : menuOpen || messages.length > 0
        ? 2
        : 1;

  useEffect(() => {
    messageList.current?.scrollTo({
      top: messageList.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, error, busy, order.draft, order.quote]);

  const { run: speakText } = voice;

  useEffect(() => {
    if (!autoSpeak || !greetingText) return;
    const key = `${npc?.npcCode ?? ""}:${locale}:${greetingText}`;
    if (greetedKey.current === key) return;
    greetedKey.current = key;
    void speakText(greetingText);
  }, [autoSpeak, greetingText, locale, npc?.npcCode, speakText]);

  useEffect(
    () => () => {
      requestController.current?.abort();
      staffGesture.code = "";
    },
    [],
  );

  function appendMessage(sender: "customer" | "staff", text: string) {
    setMessages((current) => [
      ...current,
      { id: ++nextMessageId.current, sender, text },
    ]);
  }

  function speakStaffReply(text: string) {
    const trimmed = text.trim();
    if (autoSpeak && trimmed) {
      void voice.run(trimmed);
    }
  }

  async function handleConfirmOrder() {
    const result = await order.confirmAndPay();
    if (!result.ok) return;
    if (result.staffMessage) {
      appendMessage("staff", result.staffMessage);
      speakStaffReply(result.staffMessage);
    }
    if (result.closePanel) {
      onClose();
    }
  }

  function handleCancelOrder() {
    order.clearDraft();
    const reply = resolveDialogueScript(
      catalog,
      locale,
      "DIALOGUE_SCRIPT_ORDER_CANCELLED",
    );
    if (reply) {
      appendMessage("staff", reply);
      speakStaffReply(reply);
    }
  }

  async function submitText(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message || busy || order.checkoutBusy) return;

    if (!npc) {
      setError("Staff information is unavailable for this location.");
      return;
    }

    setDraft("");
    setError("");
    setNotice("");

    const intent = order.draft ? matchOrderIntent(message) : null;
    if (order.draft && intent === "cancel") {
      appendMessage("customer", message);
      handleCancelOrder();
      return;
    }

    if (order.readyToConfirm && intent === "confirm") {
      if (order.quoteBusy) return;
      if (!order.quote) {
        order.retryQuote();
        return;
      }
      appendMessage("customer", message);
      await handleConfirmOrder();
      return;
    }

    if (order.draft && catalog) {
      const selection = draftSelection(
        message,
        order.draft.item,
        catalog.items,
        order.draft.variant,
      );
      if (selection) {
        appendMessage("customer", message);
        const { item, variant: pickedVariant } = selection;
        if (!pickedVariant && item.variants.length) {
          order.startAwaitingVariant(item);
          const prompt = resolveDialogueScript(
            catalog,
            locale,
            "DIALOGUE_SCRIPT_RESELECT_SIZE",
            {
              item: item.name,
              sizes: item.variants.map((entry) => entry.name).join(", "),
            },
          );
          if (prompt) {
            appendMessage("staff", prompt);
            speakStaffReply(prompt);
          }
          return;
        }
        const quoted = await order.requestQuote(item, pickedVariant);
        if (quoted) {
          const totalText = formatOrderMoney(quoted.total, quoted.currency);
          const itemLabel = [pickedVariant?.name, item.name]
            .filter(Boolean)
            .join(" ");
          const reply = resolveDialogueScript(
            catalog,
            locale,
            "DIALOGUE_SCRIPT_ORDER_CONFIRM_PROMPT",
            { item: itemLabel, price: totalText },
          );
          if (reply) {
            appendMessage("staff", reply);
            speakStaffReply(reply);
          }
        }
        return;
      }
    }

    const isQuestionOrHold =
      /[?？]/.test(message) ||
      /\b(?:wait|hold on|not yet|don't order|do not order|khoan|chua dat|dung dat)\b/i.test(
        message,
      );
    if (order.draft && !isQuestionOrHold) order.clearDraft();
    const previousCustomerQuestion =
      messages.at(-2)?.sender === "customer"
        ? messages.at(-2)?.text
        : undefined;

    appendMessage("customer", message);
    setBusy(true);

    const controller = new AbortController();
    requestController.current = controller;
    try {
      const response = await askNpc(
        npc.npcCode,
        message,
        locale,
        controller.signal,
        previousCustomerQuestion,
        cefrLevel,
      );
      if (controller.signal.aborted || response.npcCode !== npc.npcCode) return;

      if (response.action === "SHOW_MENU" && catalog) {
        setMenuOpen(true);
      }

      if (response.action === "NOD" || response.action === "SHAKE") {
        staffGesture.code = npc.npcCode;
        staffGesture.action = response.action;
        staffGesture.start = performance.now();
      }

      appendMessage("staff", response.reply);
      const replyText = response.reply.trim();
      const shouldSpeak =
        autoSpeak &&
        Boolean(replyText) &&
        (response.action !== "SHOW_MENU" || replyText.length <= 160);
      if (shouldSpeak) {
        void voice.run(replyText);
      }

      if (
        response.action === "SUGGEST_ORDER" &&
        response.suggestedProductCode &&
        catalog
      ) {
        const item = catalog.items.find(
          (entry) =>
            entry.productCode === response.suggestedProductCode &&
            entry.available,
        );
        if (item) {
          const matchedVariant =
            (response.suggestedVariantName
              ? item.variants.find(
                  (variant) =>
                    variant.name.toLowerCase() ===
                    response.suggestedVariantName?.toLowerCase(),
                )
              : null) ?? matchVariantFromMessage(message, item.variants);
          if (item.variants.length === 0 || matchedVariant) {
            void order.requestQuote(item, matchedVariant ?? null);
          } else {
            order.startAwaitingVariant(item);
          }
        }
      }

      setNotice(
        response.provider === "ollama"
          ? "AI matched your question to staff knowledge."
          : "Reply uses saved staff knowledge.",
      );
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

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitText(draft);
  }

  const staffInitial = (npc?.name ?? "S").slice(0, 1).toUpperCase();
  const staffName = npc?.name ?? "Staff";

  return (
    <div
      className="practice staff-conversation"
      role="dialog"
      aria-label="Staff conversation"
    >
      <div className={`staff-shell${menuOpen && catalog ? " with-menu" : ""}`}>
        <OrderFlowStepper
          activeStep={activeStep}
          busy={busy || order.checkoutBusy}
          canOpenMenu={Boolean(catalog)}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((current) => !current)}
          onClose={onClose}
        />

        <div className="staff-workspace">
          {catalog && menuOpen && (
            <StoreMenuReference
              catalog={catalog}
              staffName={staffName}
              highlightedCatalogItemId={order.draft?.item.catalogItemId}
              speakingText={voice.speakingText}
              onSpeak={(text) => void voice.run(text)}
              onClose={() => setMenuOpen(false)}
            />
          )}

          <section className="desk staff-chat">
            <StaffChatHeader
              staffInitial={staffInitial}
              staffName={npc?.name ?? "Staff member"}
              roleLabel={formatRoleLabel(npc?.roleCode)}
              storeName={catalog?.storeName}
              cefrLevel={cefrLevel}
              autoSpeak={autoSpeak}
              hasMenu={Boolean(catalog)}
              menuOpen={menuOpen}
              onChangeCefrLevel={onChangeCefrLevel}
              onToggleAutoSpeak={() => {
                if (autoSpeak) voice.stop();
                setAutoSpeak((current) => !current);
              }}
              onToggleMenu={() => setMenuOpen((current) => !current)}
            />

            <StaffChatMessages
              staffName={staffName}
              greetingText={greetingText}
              messages={messages}
              busy={busy}
              voiceIdle={voice.phase === "idle"}
              listRef={messageList}
              onSpeak={(text) => void voice.run(text)}
            />

            <LearningHintsBar
              goal={learningHints.goal}
              hints={learningHints.hints}
              disabled={busy || order.checkoutBusy || !npc}
              onSelectHint={(phrase) => void submitText(phrase)}
            />

            {(error || order.error) && (
              <p className="staff-chat-error" role="alert">
                {error || order.error}
              </p>
            )}
            {(notice || voice.warning) && (
              <div className="staff-status-row">
                {notice && (
                  <small className="staff-chat-notice">{notice}</small>
                )}
                {voice.warning && (
                  <small className="staff-voice-warning" role="status">
                    {voice.warning}
                  </small>
                )}
              </div>
            )}

            <StaffChatComposer
              draft={draft}
              placeholder={
                order.draft && !order.readyToConfirm
                  ? "Say or type your size (e.g. Medium)…"
                  : order.readyToConfirm
                    ? "Say 'Yes, confirm' or ask to change…"
                    : "Speak or type to order…"
              }
              busy={busy}
              checkoutBusy={order.checkoutBusy}
              hasNpc={Boolean(npc)}
              voicePhase={voice.phase}
              onDraftChange={setDraft}
              onVoiceClick={() => {
                if (voice.phase === "idle") void voice.run();
                else if (voice.phase === "recording") voice.finish();
                else voice.stop();
              }}
              onSubmit={handleFormSubmit}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
