import assert from "node:assert/strict";
import test from "node:test";
import { build } from "vite";
async function load(name) {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry: "src/engine/cinema/" + name + ".ts", formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64")
  );
}
const { seats, nearbySeat, passable, tier, doors } = await load("layout");
const { videoId } = await load("media");
test("YouTube IDs, shorts, watch, embed and short URLs", () => {
  const id = "aqz-KE-bpKQ";
  for (const prefix of [
    "",
    "https://youtube.com/watch?v=",
    "https://m.youtube.com/shorts/",
    "https://www.youtube.com/embed/",
    "https://youtu.be/",
  ])
    assert.equal(videoId(prefix + id), id);
  for (const raw of [
    "",
    "javascript:alert(1)",
    "https://youtube.com.evil.test/watch?v=" + id,
    "https://youtu.be/" + id + "/extra",
    "https://youtube.com/watch?v=123",
    "https://bad@youtube.com/embed/" + id,
  ])
    assert.equal(videoId(raw), "");
});
test("all seat anchors are reachable and chairs block movement", () => {
  assert.equal(seats.length, 3);
  for (const room of seats) assert.ok(room.length >= 40 && room.length <= 60);
  assert.equal(
    new Set(seats.flat().map((s) => s.id)).size,
    seats.flat().length,
  );
  for (const s of seats.flat()) {
    const { x, z } = s.stand;
    assert.ok(!passable(s.room, s.x, s.z));
    assert.ok(passable(s.room, x, z));
    assert.equal(nearbySeat(s.room, x, z), s);
    assert.equal(s.y, tier(z));
    for (let a = 0; a < Math.abs(x); a += 0.1)
      assert.ok(passable(s.room, a * Math.sign(x), z));
  }
});
test("lobby, stairs, exits and screen clearance", () => {
  for (const [i, x] of doors.entries()) {
    assert.ok(passable(-1, x, -7.6));
    assert.ok(passable(-1, x, -6.6));
    for (let z = -10; z < 9.5; z += 0.1) assert.ok(passable(i, 0, z));
    assert.ok(!passable(i, 0, -11));
    assert.ok(!passable(i, 9, 0));
  }
  assert.ok(!passable(-1, -5, 0));
  assert.ok(!passable(-1, 9, 0));
  assert.ok(passable(-1, 0, 7.6));
});
