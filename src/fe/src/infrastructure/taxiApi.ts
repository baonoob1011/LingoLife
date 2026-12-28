export type Ticket = {
  revision: number;
  wallet: number;
  xp: number;
  ride: {
    phase: string;
    action: string;
    target: string;
    reply: string;
    translation: string;
    pending: string;
    source: string;
    earned: number;
    goals: string[];
    examples: string[];
    tips: string[];
    words: string[];
    fare: number;
  };
};

export async function request(event?: string, body?: object): Promise<Ticket> {
  const r = await fetch("/api/taxi/" + (event ? "turn" : "session"), {
    method: "POST",
    headers: { "X-Maple": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error("Taxi service " + r.status);
  const result = await r.json();
  if (
    !Number.isSafeInteger(result?.revision) ||
    typeof result.ride?.phase !== "string" ||
    typeof result.ride.reply !== "string"
  )
    throw Error("Unexpected trip response");
  return result;
}
