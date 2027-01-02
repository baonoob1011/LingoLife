import { apiFetch } from "../../infrastructure/apiClient";

export interface StoreOrderLineRequest {
  catalogItemId: number;

  itemVariantId: number | null;

  modifierIds: number[];

  quantity: 1;
}

export interface StoreOrderCatalogVariant {
  id: number;

  name: string;

  unitPrice: number;
}

export interface StoreOrderCatalogItem {
  catalogItemId: number;

  name: string;

  description?: string | null;

  categoryName?: string | null;

  basePrice: number;

  available: boolean;

  variants: StoreOrderCatalogVariant[];
}

export interface StoreOrderCatalog {
  storeId: number;

  storeName: string;

  currency: string;

  items: StoreOrderCatalogItem[];
}

export interface StoreOrderQuote {
  currency: string;

  total: number;
}

export interface StoreOrderResponse {
  id: number;

  storeId: number;

  currency: string;

  total: number;

  status: string;
}

export interface StorePaymentResponse {
  id: number;

  orderId: number;

  amount: number;

  currency: string;

  paymentMethod: "GAME_WALLET" | "LEARNING_SIMULATION";

  status: string;
}

export type StorePaymentMethod = StorePaymentResponse["paymentMethod"];

export function quoteStoreOrder(
  storeId: number,
  items: StoreOrderLineRequest[],
  signal?: AbortSignal,
): Promise<StoreOrderQuote> {
  return apiFetch<StoreOrderQuote>(`/api/stores/${storeId}/quotes`, {
    method: "POST",
    body: JSON.stringify({ items }),
    signal,
  });
}

export function createStoreOrder(
  storeId: number,
  items: StoreOrderLineRequest[],
  requestKey: string,
  signal?: AbortSignal,
): Promise<StoreOrderResponse> {
  return apiFetch<StoreOrderResponse>(`/api/stores/${storeId}/orders`, {
    method: "POST",
    body: JSON.stringify({ requestKey, confirmed: true, items }),
    signal,
  });
}

export function payStoreOrder(
  orderId: number,
  requestKey: string,
  paymentMethod: StorePaymentMethod = "LEARNING_SIMULATION",
  signal?: AbortSignal,
): Promise<StorePaymentResponse> {
  return apiFetch<StorePaymentResponse>(`/api/store-orders/${orderId}/pay`, {
    method: "POST",
    body: JSON.stringify({ requestKey, confirmed: true, paymentMethod }),
    signal,
  });
}
