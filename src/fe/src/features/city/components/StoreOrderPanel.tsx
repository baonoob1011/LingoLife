import { useRef, useState } from "react";
import {
  createStoreOrder,
  payStoreOrder,
  quoteStoreOrder,
  type StoreOrderCatalog,
  type StoreOrderLineRequest,
  type StoreOrderCatalogItem,
  type StoreOrderQuote,
  type StoreOrderResponse,
  type StorePaymentResponse,
} from "../storeOrderService";

type CartLine = {
  catalogItemId: number;

  itemVariantId: number | null;
};

type StoreOrderPanelProps = {
  catalog: StoreOrderCatalog;

  hidden?: boolean;

  onBack: () => void;
};

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function lineRequest(line: CartLine): StoreOrderLineRequest {
  return {
    catalogItemId: line.catalogItemId,
    itemVariantId: line.itemVariantId,
    modifierIds: [],
    quantity: 1,
  };
}

function selectedVariantId(
  item: StoreOrderCatalogItem,
  selections: Record<number, number>,
): number | null {
  if (item.variants.length === 0) return null;
  return selections[item.catalogItemId] ?? item.variants[0].id;
}

function selectedPrice(
  item: StoreOrderCatalogItem,
  variantId: number | null,
): number {
  return (
    item.variants.find((variant) => variant.id === variantId)?.unitPrice ??
    item.basePrice
  );
}

export function StoreOrderPanel({
  catalog,
  hidden = false,
  onBack,
}: StoreOrderPanelProps) {
  const [selections, setSelections] = useState<Record<number, number>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [quote, setQuote] = useState<StoreOrderQuote | null>(null);
  const [order, setOrder] = useState<StoreOrderResponse | null>(null);
  const [payment, setPayment] = useState<StorePaymentResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const orderRequestKey = useRef("");
  const paymentRequestKey = useRef("");

  function updateCart(item: StoreOrderCatalogItem) {
    const line = {
      catalogItemId: item.catalogItemId,
      itemVariantId: selectedVariantId(item, selections),
    };
    setCart((current) => [
      ...current.filter(
        (existing) => existing.catalogItemId !== item.catalogItemId,
      ),
      line,
    ]);
    setQuote(null);
    setOrder(null);
    setPayment(null);
    setError("");
    setNotice("");
    orderRequestKey.current = "";
    paymentRequestKey.current = "";
  }

  function removeLine(catalogItemId: number) {
    setCart((current) =>
      current.filter((line) => line.catalogItemId !== catalogItemId),
    );
    setQuote(null);
    setOrder(null);
    setPayment(null);
    orderRequestKey.current = "";
    paymentRequestKey.current = "";
  }

  function requestItems() {
    return cart.map(lineRequest);
  }

  async function reviewQuote() {
    if (cart.length === 0 || busy || order) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await quoteStoreOrder(catalog.storeId, requestItems());
      setQuote(result);
      orderRequestKey.current = crypto.randomUUID();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not calculate this order. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (!quote || cart.length === 0 || busy || !orderRequestKey.current) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createStoreOrder(
        catalog.storeId,
        requestItems(),
        orderRequestKey.current,
      );
      setOrder(created);
      setNotice("Order confirmed. Complete the practice payment to finish.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not place this order. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function payOrder() {
    if (!order || payment || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    paymentRequestKey.current ||= crypto.randomUUID();
    try {
      const result = await payStoreOrder(order.id, paymentRequestKey.current);
      setPayment(result);
      setNotice("Practice payment completed. No game money was charged.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not complete practice payment. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function startNewOrder() {
    setCart([]);
    setQuote(null);
    setOrder(null);
    setPayment(null);
    setError("");
    setNotice("");
    orderRequestKey.current = "";
    paymentRequestKey.current = "";
  }

  return (
    <section
      className="desk store-order-panel"
      aria-label="Store order"
      hidden={hidden}
    >
      <header className="store-order-header">
        <div>
          <small>{catalog.storeName}</small>
          <h3>Practice checkout</h3>
        </div>
        <button type="button" onClick={onBack}>
          Back to chat
        </button>
      </header>
      <p className="store-order-hint">
        Each selected item is one piece. The Backend calculates the total. This
        checkout is for learning only and does not charge game money or change
        stock.
      </p>
      <ul className="store-order-products">
        {catalog.items.map((item) => {
          const variantId = selectedVariantId(item, selections);
          const added = cart.some(
            (line) => line.catalogItemId === item.catalogItemId,
          );
          return (
            <li className="store-order-product" key={item.catalogItemId}>
              <div className="store-order-product-title">
                <strong>{item.name}</strong>
                <span>
                  {formatMoney(
                    selectedPrice(item, variantId),
                    catalog.currency,
                  )}
                </span>
              </div>
              {item.variants.length > 0 && (
                <label>
                  Size
                  <select
                    aria-label={`${item.name} size`}
                    disabled={Boolean(order)}
                    onChange={(event) => {
                      const selectedId = Number(event.target.value);
                      setSelections((current) => ({
                        ...current,
                        [item.catalogItemId]: selectedId,
                      }));
                      setCart((current) =>
                        current.map((line) =>
                          line.catalogItemId === item.catalogItemId
                            ? { ...line, itemVariantId: selectedId }
                            : line,
                        ),
                      );
                      setQuote(null);
                      orderRequestKey.current = "";
                    }}
                    value={variantId ?? ""}
                  >
                    {item.variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.name} ·{" "}
                        {formatMoney(variant.unitPrice, catalog.currency)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                disabled={!item.available || Boolean(order)}
                onClick={() => updateCart(item)}
                type="button"
              >
                {!item.available
                  ? "Unavailable"
                  : added
                    ? "Update item"
                    : "Add item"}
              </button>
            </li>
          );
        })}
      </ul>
      <section className="store-order-summary" aria-label="Order summary">
        <h4>Your order</h4>
        {cart.length === 0 ? (
          <p>No items selected.</p>
        ) : (
          <ul>
            {cart.map((line) => {
              const item = catalog.items.find(
                (entry) => entry.catalogItemId === line.catalogItemId,
              );
              if (!item) return null;
              const variant = item.variants.find(
                (entry) => entry.id === line.itemVariantId,
              );
              return (
                <li key={line.catalogItemId}>
                  <span>
                    {item.name}
                    {variant ? ` · ${variant.name}` : ""}
                  </span>
                  {!order && (
                    <button
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeLine(item.catalogItemId)}
                      type="button"
                    >
                      Remove
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {quote && (
          <p className="store-order-total">
            Total: <strong>{formatMoney(quote.total, quote.currency)}</strong>
          </p>
        )}
        {order && !payment && (
          <p className="store-order-total">
            Confirmed total:{" "}
            <strong>{formatMoney(order.total, order.currency)}</strong>
          </p>
        )}
        {payment && (
          <p className="store-order-paid" role="status">
            Practice total: {formatMoney(payment.amount, payment.currency)} ·{" "}
            {payment.status}
          </p>
        )}
      </section>
      {error && (
        <p className="store-order-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="store-order-notice" role="status">
          {notice}
        </p>
      )}
      <footer className="store-order-actions">
        {!quote && !order && (
          <button
            disabled={busy || cart.length === 0}
            onClick={reviewQuote}
            type="button"
          >
            {busy ? "Checking…" : "Review total"}
          </button>
        )}
        {quote && !order && (
          <button disabled={busy} onClick={placeOrder} type="button">
            {busy ? "Placing…" : "Confirm order"}
          </button>
        )}
        {order && !payment && (
          <button disabled={busy} onClick={payOrder} type="button">
            {busy ? "Completing…" : "Complete practice payment"}
          </button>
        )}
        {payment && (
          <button onClick={startNewOrder} type="button">
            Start another order
          </button>
        )}
      </footer>
    </section>
  );
}
