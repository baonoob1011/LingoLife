import assert from "node:assert/strict";
import test from "node:test";
import { build } from "vite";

const [{ output }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/portalResources.ts", formats: ["es"] },
  },
});
const { loadPortalResources, portalEntryError } = await import(
  `data:text/javascript;base64,${Buffer.from(output[0].code).toString("base64")}`
);

test("portal retains backend NPCs and layout when both requests succeed", async () => {
  const npcs = [{ id: 1 }];
  const interior = { scene: { id: 2 } };
  assert.deepEqual(
    await loadPortalResources(Promise.resolve(npcs), Promise.resolve(interior)),
    { npcs, interior, warning: "" },
  );
});

test("portal opens with local scene when auxiliary data fails", async () => {
  const failed = Promise.reject(new Error("temporary server failure"));
  const result = await loadPortalResources(failed, failed);
  assert.deepEqual(result.npcs, []);
  assert.equal(result.interior, null);
  assert.match(result.warning, /NPC data is temporarily unavailable/);
});

test("optional interior layout can be absent without covering the exit prompt", async () => {
  const result = await loadPortalResources(
    Promise.resolve([]),
    Promise.reject({ status: 404 }),
  );
  assert.deepEqual(result, { npcs: [], interior: null, warning: "" });
});

test("portal does not bypass authorization failures", async () => {
  for (const status of [401, 403]) {
    const denial = { status };
    await assert.rejects(
      loadPortalResources(Promise.resolve([]), Promise.reject(denial)),
      (error) => error === denial,
    );
    assert.match(portalEntryError(denial), /session cannot access/);
  }
});
