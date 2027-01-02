import { useCallback, useRef, useState } from "react";
import type {
  CafeCatalogData,
  CafeCatalogItem,
  CafeCatalogVariant,
} from "../../../contracts/cafeCatalog";
import {
  createStoreOrder,
  payStoreOrder,
  quoteStoreOrder,
  type StoreOrderLineRequest,
  type StoreOrderQuote,
} from "../storeOrderService";
import { formatOrderMoney } from "../utils/conversationalOrder";
import { resolveDialogueScript } from "../utils/dialogueScripts";

export type DraftOrder = {
  item: CafeCatalogItem;

  variant: CafeCatalogVariant | null;
};

export type ConfirmOrderResult = {
  ok: boolean;

  staffMessage?: string;

  closePanel?: boolean;
};

function buildLine(draft: DraftOrder): StoreOrderLineRequest {
  return {
    catalogItemId: draft.item.catalogItemId,
    itemVariantId: draft.variant?.id ?? null,
    modifierIds: [],
    quantity: 1,
  };
}

export function useConversationalOrder(
  catalog: CafeCatalogData | null,
  locale: string,
  serveDrink: (
    item: CafeCatalogItem,
    size: string,
    total: string,
    orderNumber?: number,
  ) => boolean,
) {
  const [draft, setDraft] = useState<DraftOrder | null>(null);
  const [quote, setQuote] = useState<StoreOrderQuote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);
  const orderRequestKey = useRef("");
  const paymentRequestKey = useRef("");

  const revision = useRef(0);

  const clearDraft = useCallback(() => {
    revision.current++;
    setQuoteBusy(false);
    setDraft(null);
    setQuote(null);
    setError("");
    orderRequestKey.current = "";
    paymentRequestKey.current = "";
  }, []);

  const startAwaitingVariant = useCallback((item: CafeCatalogItem) => {
    setDraft({ item, variant: null });
    setQuote(null);
    setError("");
    setCompleted(false);
    orderRequestKey.current = "";
    paymentRequestKey.current = "";
  }, []);

  const requestQuote = useCallback(
    async (
      item: CafeCatalogItem,
      variant: CafeCatalogVariant | null,
    ): Promise<StoreOrderQuote | null> => {
      if (!catalog) return null;
      const attempt = ++revision.current;
      const nextDraft: DraftOrder = { item, variant };
      setDraft(nextDraft);
      setQuote(null);
      setError("");
      setCompleted(false);
      setQuoteBusy(true);
      orderRequestKey.current = "";
      paymentRequestKey.current = "";
      try {
        const result = await quoteStoreOrder(catalog.storeId, [
          buildLine(nextDraft),
        ]);
        if (attempt !== revision.current) return null;
        setQuote(result);
        orderRequestKey.current = crypto.randomUUID();
        return result;
      } catch (requestError) {
        if (attempt !== revision.current) return null;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not calculate this order. Please try again.",
        );
        return null;
      } finally {
        if (attempt === revision.current) setQuoteBusy(false);
      }
    },
    [catalog],
  );

  const retryQuote = useCallback(() => {
    if (!draft) return;
    void requestQuote(draft.item, draft.variant);
  }, [draft, requestQuote]);

  const confirmAndPay = useCallback(async (): Promise<ConfirmOrderResult> => {
    if (!catalog || !draft || !quote || checkoutBusy || quoteBusy) {
      return { ok: false };
    }
    setCheckoutBusy(true);
    setError("");
    orderRequestKey.current ||= crypto.randomUUID();
    paymentRequestKey.current ||= crypto.randomUUID();
    try {
      const created = await createStoreOrder(
        catalog.storeId,
        [buildLine(draft)],
        orderRequestKey.current,
      );
      const paid = await payStoreOrder(created.id, paymentRequestKey.current);
      if (
        paid.status !== "PAID" ||
        paid.orderId !== created.id ||
        paid.paymentMethod !== "LEARNING_SIMULATION" ||
        created.storeId !== catalog.storeId
      ) {
        setError("Practice payment could not be verified.");
        return { ok: false };
      }

      const totalFormatted = formatOrderMoney(paid.amount, paid.currency);
      const label = draft.variant
        ? `${draft.variant.name} ${draft.item.name}`
        : draft.item.name;
      const sizeLabel = draft.variant?.name ?? "";

      const completedMessage = resolveDialogueScript(
        catalog,
        locale,
        "DIALOGUE_SCRIPT_ORDER_COMPLETED",
        { item: label, price: totalFormatted },
      );

      setCompleted(true);
      clearDraft();

      const served = serveDrink(
        draft.item,
        sizeLabel,
        totalFormatted,
        created.id,
      );
      return {
        ok: true,
        staffMessage: completedMessage ?? undefined,
        closePanel: served,
      };
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not complete practice payment. Please try again.",
      );
      return { ok: false };
    } finally {
      setCheckoutBusy(false);
    }
  }, [
    catalog,
    checkoutBusy,
    clearDraft,
    draft,
    locale,
    quote,
    quoteBusy,
    serveDrink,
  ]);

  const readyToConfirm =
    draft !== null &&
    (draft.variant !== null || draft.item.variants.length === 0);

  return {
    draft,
    quote,
    quoteBusy,
    checkoutBusy,
    error,
    completed,
    readyToConfirm,
    clearDraft,
    startAwaitingVariant,
    requestQuote,
    retryQuote,
    confirmAndPay,
  };
}
