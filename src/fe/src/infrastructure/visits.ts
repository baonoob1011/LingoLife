import { request } from "./taxiApi";
export async function counter(location?: string, text?: string) {
  const session = await request();
  const response = await fetch(
    "/api/taxi/" + (location ? "counter" : "visits"),
    {
      method: "POST",
      headers: { "X-Maple": "1", "Content-Type": "application/json" },
      body: location ? JSON.stringify({ location, text }) : undefined,
    },
  );
  if (!response.ok) throw Error("Visit service " + response.status);
  const result = await response.json();
  const visited: unknown = location ? result.visited : result;
  if (
    !Array.isArray(visited) ||
    !visited.every((x) => typeof x === "string") ||
    (location && typeof result.line !== "string")
  )
    throw Error("Invalid response");
  return {
    success: result.success === true,
    visited: visited as string[],
    line: location ? String(result.line) : "",
    reward: location ? Number(result.reward) : 0,
    ticket: location ? await request() : session,
  };
}
