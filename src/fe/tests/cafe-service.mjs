import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("counter pager queue assigns consistent FIFO numbers, rings on ready, and hands over cup on pickup", async (context) => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const sim = await server.ssrLoadModule("/src/engine/cafeSimulation.ts");
    context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    globalThis.window = globalThis;
    const state = sim.useCafeSim;

    // Another player's order enters the FIFO queue first
    const otherPager = sim.enqueueOtherOrder("Small Espresso", 41);
    assert.equal(otherPager, 41);
    assert.equal(state.getState().brewQueue.length, 1);

    // Current player orders with Backend order ID #42 -> joins queue at position #2
    assert.equal(
      sim.servePracticeDrink(undefined, "Medium Tea", "TEA", "$3.25", 42),
      true,
    );
    assert.equal(state.getState().playerOrderPhase, "BREWING");
    assert.equal(state.getState().pagerNumber, 42);
    assert.equal(state.getState().queuePosition, 2);
    assert.equal(state.getState().pagerRinging, false);

    // Cannot overwrite an active order while holding a pager
    assert.equal(
      sim.servePracticeDrink(undefined, "Large Latte", "COFFEE", "$5.50", 43),
      false,
    );

    assert.equal(sim.pickupPlayerDrink(), false);
    context.mock.timers.tick(3800);
    assert.equal(state.getState().queuePosition, 1);
    assert.equal(state.getState().baristaTask, "BREWING");
    assert.equal(state.getState().pagerRinging, false);
    context.mock.timers.tick(3799);
    assert.equal(sim.pickupPlayerDrink(), false);
    context.mock.timers.tick(1);
    assert.equal(state.getState().playerOrderPhase, "READY_AT_PICKUP");
    assert.equal(state.getState().pagerRinging, true);
    assert.equal(state.getState().baristaTask, "SERVING");
    assert.equal(sim.pickupPlayerDrink(), true);
    assert.equal(state.getState().playerOrderPhase, "HOLDING");
    assert.equal(state.getState().pagerRinging, false);
    assert.equal(state.getState().pagerNumber, null);
    assert.equal(state.getState().playerLidOpen, false);
    assert.equal(state.getState().playerSipsLeft, 3);
    // Must open lid before sipping
    assert.equal(sim.sipPlayerDrink(), false);
    assert.equal(sim.togglePlayerCupLid(), true);
    assert.equal(state.getState().playerLidOpen, true);
    assert.equal(sim.sipPlayerDrink(), true);
    assert.equal(state.getState().playerSipsLeft, 2);

    assert.equal(sim.pickupPlayerDrink(), false);
    assert.equal(sim.togglePlayerCupLid(), true);
    assert.equal(sim.sipPlayerDrink(), false);
    assert.equal(state.getState().playerSipsLeft, 2);
    assert.equal(sim.togglePlayerCupLid(), true);
    assert.equal(sim.sipPlayerDrink(), true);
    assert.equal(state.getState().playerSipsLeft, 1);
    assert.equal(state.getState().playerOrderPhase, "HOLDING");
    assert.equal(sim.sipPlayerDrink(), true);
    assert.equal(state.getState().playerOrderPhase, "EMPTY_CUP");
    assert.equal(sim.sipPlayerDrink(), false);
    assert.equal(sim.pickupPlayerDrink(), false);
    assert.equal(state.getState().playerSipsLeft, 0);
    context.mock.timers.tick(2600);
    assert.equal(state.getState().baristaTask, "IDLE");
    sim.resetCafeSimulation();
    for (let ahead = 0; ahead < 20; ahead++) {
      for (let id = 1; id <= ahead; id++) sim.enqueueOtherOrder("Tea", id);
      assert.equal(
        sim.servePracticeDrink(undefined, "Latte", "COFFEE", "$5", 100 + ahead),
        true,
      );
      for (let pos = ahead + 1; pos > 0; pos--) {
        assert.equal(state.getState().queuePosition, pos);
        assert.equal(sim.pickupPlayerDrink(), false);
        context.mock.timers.tick(3800);
      }
      assert.equal(state.getState().pagerRinging, true);
      assert.equal(sim.pickupPlayerDrink(), true);
      sim.resetCafeSimulation();
    }
    context.mock.timers.reset();
  } finally {
    delete globalThis.window;
    await server.close();
  }
});

test("cafe voice, dialogue and checkout use the Spring context through Vite", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  const originalFetch = globalThis.fetch;
  try {
    const routes = [];
    globalThis.fetch = async (url) => {
      routes.push(url);
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            npcCode: "staff",
            npcName: "Staff",
            roleCode: "BARISTA",
            reply: "ok",
            mode: "FREE_TALK",
            provider: "test",
            groundedTopics: [],
          },
        }),
      );
    };
    const city = "/src/features/city/";
    const catalog = await server.ssrLoadModule(city + "cafeCatalogService.ts");
    const dialogue = await server.ssrLoadModule(city + "npcDialogueService.ts");
    const checkout = await server.ssrLoadModule(city + "storeOrderService.ts");
    await catalog.loadJuniperCafeCatalog("en-US");
    await dialogue.askNpc("staff", "test", "en-US");
    await checkout.quoteStoreOrder(1, []);
    await checkout.createStoreOrder(1, [], "test");
    await checkout.payStoreOrder(1, "test");
    assert.equal(routes.length, 5);
    for (const path of [
      ...routes,
      "/api/speech/transcribe",
      "/api/speech/synthesize",
      "/api/scenes/1/interior",
    ]) {
      assert.ok(
        Object.keys(server.config.server.proxy).some((prefix) =>
          path.startsWith(prefix + "/"),
        ),
        path,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
    await server.close();
  }
});
