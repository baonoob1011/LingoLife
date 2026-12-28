import { request } from "./taxiApi";
export type Visitor = {
  key: string;
  pose: { x: number; z: number; yaw: number; seat: number };
};

async function post(path: string, body: object) {
  const r = await fetch("/api/taxi/store" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Maple": "1" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      r.status === 422
        ? "Insufficient balance."
        : "Store unavailable. Check your connection and wallet.",
    );
  return r.json();
}

export async function purchase(items: number[], method: string) {
  const { revision } = await request();
  return (await post("", { items, method, revision })) as {
    total: number;
    revision: number;
    method: string;
    items: number[];
  };
}

export async function visitMarket(
  pose: Visitor["pose"],
): Promise<{ accepted: boolean; others: Visitor[] }> {
  return post("/room", pose);
}
