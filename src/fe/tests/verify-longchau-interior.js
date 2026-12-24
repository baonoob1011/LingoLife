import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/longchau-interior/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4264, strictPort: true },
  plugins: [
    {
      name: "pharmacy-verify-hooks",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/engine/Portals.tsx")) {
          return code.replace(
            "const camera = useThree((s) => s.camera);",
            "const camera = useThree((s) => s.camera); const __gl = useThree((s) => s.gl); window.__testCamera = camera; window.__testGl = __gl;",
          );
        }
        return undefined;
      },
    },
  ],
});

await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(60000);

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

const wait = (ms) => page.waitForTimeout(ms);

async function move(x, y, z, yaw = 0, pitch = 0) {
  await page.evaluate(
    ([px, py, pz, ry, rx]) => {
      const c = window.__testCamera;
      c.rotation.order = "YXZ";
      c.position.set(px, py, pz);
      c.rotation.set(rx, ry, 0);
    },
    [x, y, z, yaw, pitch],
  );
  await wait(650);
}

async function shot(name) {
  await wait(300);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`[${phase}] captured ${name}.png`);
}

async function measureMetrics() {
  return page.evaluate(async () => {
    const gl = window.__testGl;
    let frames = 0;
    const t0 = performance.now();
    await new Promise((resolve) => {
      function tick() {
        frames++;
        if (performance.now() - t0 >= 1200) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const elapsed = performance.now() - t0;
    return {
      fps: +(frames / (elapsed / 1000)).toFixed(2),
      frameTimeMs: +(elapsed / frames).toFixed(2),
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
    };
  });
}

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByText(/W A S D/).first().waitFor();
  await wait(2400);

  // Move to Pharmacy entrance on Leisure/Health street (x = 43.16, z = -5.18)
  await move(43.16, 1.62, -5.18, 0, 0);
  await wait(900);
  const enterPrompt = await page.locator("output").innerText();
  console.log(`[${phase}] ENTER PROMPT:`, JSON.stringify(enterPrompt));
  await page.keyboard.press("e");
  await wait(2200);

  const metrics = await measureMetrics();
  console.log(`[${phase}] INTERIOR METRICS:`, JSON.stringify(metrics));

  // 1. Interior entrance view
  await shot("01-entrance");

  if (phase === "before") {
    await move(0, 2.2, -2.5, 0, -0.1);
    await shot("02-overview");
  } else {
    // 2. Full pharmacy overview (elevated wide shot from entrance)
    await move(0, 3.3, -1.0, 0, -0.18);
    await shot("02-overview");

    // 3. Main pharmacist consultation counter
    await move(-1.5, 1.62, -16.8, 0, 0.02);
    await shot("03-pharmacist-counter");

    // 4. Original Long Chau logo close-up on main back wall
    await move(-1.8, 2.55, -18.2, 0, 0.08);
    await shot("04-logo-closeup");

    // 5. Prescription medicine storage cabinets & pharmacist uniforms
    await move(-4.2, 1.62, -17.5, -0.15, 0.0);
    await shot("05-medicine-cabinets-uniforms");

    // 6. Vitamins & Supplements department
    await move(-3.5, 1.62, -7.2, 0.35, -0.05);
    await shot("06-vitamins-department");

    // 7. Personal Care & Skincare departments
    await move(2.8, 1.62, -9.0, -0.45, -0.05);
    await shot("07-personal-skincare");

    // 8. First Aid & Medical Equipment departments
    await move(3.2, 1.62, -14.8, -0.35, -0.05);
    await shot("08-firstaid-equipment");

    // 9. Customer waiting area
    await move(3.0, 1.62, -4.4, -1.15, -0.04);
    await shot("09-waiting-area");

    // 10. Separate checkout counter
    await move(-2.8, 1.62, -4.6, 0.85, -0.03);
    await shot("10-checkout-counter");

    // 11. Interactive product inspection modal (Vitamins aisle -> press E)
    await move(-4.5, 1.62, -7.2, 0, 0);
    await wait(500);
    const aislePrompt = await page.locator("output").innerText();
    console.log(`[${phase}] AISLE PROMPT:`, JSON.stringify(aislePrompt));
    await page.keyboard.press("e");
    await wait(1200);
    await shot("11-product-inspection");

    // Add first product to basket & close modal
    const addBtn = page.getByRole("button", { name: /Add to Basket/i }).first();
    if (await addBtn.isVisible()) {
      await addBtn.click();
      await wait(400);
    }
    await page.keyboard.press("Escape");
    await wait(400);

    // 12. Pharmacist English conversation scenario
    await move(-2.0, 1.62, -18.4, 0, 0);
    await wait(500);
    const pharmPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] PHARMACIST PROMPT:`, JSON.stringify(pharmPrompt));
    await page.keyboard.press("e");
    await wait(900);
    await shot("12-pharmacist-dialogue");
    await page.keyboard.press("Escape");
    await wait(400);

    // 13. Checkout counter interaction
    await move(-4.8, 1.62, -4.2, 0, 0);
    await wait(500);
    const checkoutPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] CHECKOUT PROMPT:`, JSON.stringify(checkoutPrompt));
    await page.keyboard.press("e");
    await wait(900);
    await shot("13-checkout-panel");
    await page.keyboard.press("Escape");
    await wait(400);

    // 14. Exit back to street
    await move(0, 1.62, -0.6, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    await page.keyboard.press("e");
    await wait(1000);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, metrics, enterPrompt }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] PHARMACY INTERIOR VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
