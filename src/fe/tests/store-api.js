import assert from "node:assert/strict";
const base = (process.env.STORE_API ?? "http://127.0.0.1:8196") + "/api/taxi/";
async function send(path, cookie = "", data) {
  return fetch(base + path, {
    method: "POST",
    headers: { "X-Maple": "1", "Content-Type": "application/json", cookie },
    body: JSON.stringify(data),
  });
}
const players = await Promise.all(
  Array.from({ length: 20 }, async () => {
    const session = await send("session");
    assert.equal(session.status, 200);
    return session.headers.get("set-cookie").split(";")[0];
  }),
);
const room = async (cookie, seat) =>
  (
    await send("store/room", cookie, { x: 3.4, z: -1.65, yaw: 3.14, seat })
  ).json();
try {
  const results = await Promise.all(players.map((c) => room(c, 0)));
  assert.equal(results.filter((r) => r.accepted).length, 1);
  await Promise.all(players.map((c) => room(c, -1)));
  assert.ok((await room(players[0], -1)).others.length >= 19);
  const cookie = players[0];
  const wallet = async () => (await send("session", cookie)).json();
  const before = await wallet();
  const order = {
    items: [0, 0, 16, 103],
    method: "Cash",
    revision: before.revision,
  };
  assert.equal(
    (await send("store", cookie, { ...order, items: [104] })).status,
    400,
  );
  const receipts = await Promise.all([
    send("store", cookie, order),
    send("store", cookie, order),
  ]);
  assert.deepEqual(receipts.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await wallet()).wallet, before.wallet - 873);
} finally {
  await Promise.all(players.map((c) => room(c, -2)));
}
