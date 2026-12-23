import { createServer } from "vite";
import { chromium } from "@playwright/test";
const server = await createServer({
  plugins: [
    {
      name: "store-test",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/main.tsx"))
          return code.replace(
            "<Canvas",
            "<Canvas onCreated={s=>window.sceneTest=s} ",
          );
      },
    },
  ],
  server: {
    proxy: { "/api/taxi": process.env.STORE_API || "http://127.0.0.1:8196" },
    port: 4293,
    strictPort: true,
  },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("pageerror", (e) => console.log(e.message));
  if (process.env.BENCH)
    await page.route("**/api/taxi/store/room", (route) =>
      route.fulfill({
        json: {
          accepted: true,
          others: Array.from({ length: 20 }, (_, i) => ({
            key: "avatar-" + i,
            pose: {
              x: ((i % 5) - 2) * 1.41,
              z: -2.72 - Math.floor(i / 5) * 1.04,
              yaw: 0,
              seat: -1,
            },
          })),
        },
      }),
    );
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 700));
  });
  await page.goto("http://localhost:4293/");
  await page.waitForFunction(
    () =>
      window.sceneTest &&
      document.querySelector("output")?.textContent.includes("Walk"),
    null,
    { timeout: 90000 },
  );
  async function at(x, z, yaw = 0, pitch = 0) {
    await page.evaluate(
      ([x, z, y, pitch]) => {
        const c = window.sceneTest.camera;
        c.position.set(x, 1.62, z);
        c.rotation.set(pitch, y, 0);
      },
      [x, z, yaw, pitch],
    );
    await page.waitForTimeout(750);
  }
  const snap = async (name) =>
    page.screenshot({ path: "dist/" + name + ".png" });
  const key = async (k = "e") => {
    await page.keyboard.press(k);
    await page.waitForTimeout(700);
  };
  await at(4.462, -0.9);
  await snap("front");
  for (let i = 0; i < 5; i++) {
    const b = page.locator("header button").first();
    if ((await b.innerText()) === "Night") break;
    await b.click();
  }
  await page.waitForTimeout(1100);
  await snap("night");
  await at(4.462, -6);
  await snap("entrance");
  await page
    .locator("output")
    .filter({ hasText: /Enter (GS25|Maple Market)/ })
    .waitFor();
  await key();
  await page
    .locator("output")
    .filter({ hasText: "Exit Building" })
    .waitFor({ timeout: 50000 });
  await page.waitForFunction(
    () => {
      let ready = false;
      window.sceneTest.scene.traverse((o) => {
        if (o.geometry?.attributes.labelCell && o.count) ready = true;
      });
      return ready;
    },
    null,
    { timeout: 40000 },
  );
  await page.waitForTimeout(1800);
  if (process.env.BENCH) await at(0, -0.85);
  await snap(process.env.BENCH ? "crowd" : "inside");
  console.log(
    await page.evaluate(async () => {
      const a = performance.now();
      for (let i = 0; i < 36; i++) await new Promise(requestAnimationFrame);
      const ms = (performance.now() - a) / 36;
      return {
        ...(() => {
          const maps = new Set();
          let bytes = 0,
            avatars = 0;
          window.sceneTest.scene.traverseVisible((o) => {
            if (o.isSkinnedMesh) avatars++;
            for (const t of Object.values(o.material ?? {})) {
              if (!t?.isTexture || maps.has(t)) continue;
              maps.add(t);
              bytes += t.isCompressedTexture
                ? t.mipmaps.reduce((n, m) => n + m.data.byteLength, 0)
                : (t.image?.width || 0) *
                  (t.image?.height || 0) *
                  4 *
                  (t.generateMipmaps ? 4 / 3 : 1);
            }
          });
          return { avatars, estimatedMiB: bytes / 1048576 };
        })(),
        ms,
        fps: 1000 / ms,
        ...window.sceneTest.gl.info.render,
        ...window.sceneTest.gl.info.memory,
      };
    }),
  );
  if (process.env.BENCH) {
    await at(0, -1.25);
    await key();
  } else {
    const click = async (name) =>
      page.getByRole("button", { name }).first().click({ timeout: 8000 });
    const close = () => click(/Close/);
    await page.keyboard.down("w");
    await page.waitForTimeout(600);
    await page.keyboard.up("w");
    if (
      (await page.evaluate(() => window.sceneTest.camera.position.z)) >= -1.25
    )
      throw Error("Movement blocked");
    await click("Ask staff");
    await page.locator(".gs input").fill("Where can I find the milk?");
    await page.locator(".gs form button").first().click();
    await page.getByText(/Milk is in Dairy/).waitFor({ timeout: 6000 });
    await close();
    await at(-1.5, -2.25);
    await key();
    await click("Take a basket");
    await at(-3.7, -5.42, 0, -0.24);
    await snap("aisles");
    await key();
    await page.waitForTimeout(2000);
    await snap("inspect");
    await click(/Add to basket/);
    await close();
    await at(-3.7, -9.4, 0, -0.24);
    await snap("noodles");
    await key();
    await click(/Add to basket/);
    await close();
    await at(-3.7, -17.45, 0, -0.35);
    await snap("fresh");
    await key();
    await click("Grapes");
    await page.waitForTimeout(1500);
    await snap("grapes");
    await close();
    await at(-7.14, -20.84, 0, -0.19);
    await snap("cold");
    await at(3.8, -17.6);
    await snap("hot");
    await at(-4.1, -4.93, Math.PI);
    await snap("checkout");
    await key();
    await click("Yes, thank you.");
    await click("Yes, please.");
    await click("Pay by Card");
    await page.waitForTimeout(1500);
    await snap("receipt");
    await page.getByText("Receipt", { exact: true }).waitFor({ timeout: 5000 });
    await close();
    await at(7.32, -6.4, -Math.PI / 2);
    await snap("brewer");
    await at(7.72, -8.2, -Math.PI / 2);
    await snap("cooking");
    await key();
    for (let i = 0; i < 3; i++) await click(/Continue/);
    await close();
    await at(4.2, -4.5, Math.PI);
    await snap("dining");
    await at(3.4, -2.52, Math.PI);
    await key();
    await click(/Eat Cup/);
    await snap("eating");
    await key();
    await at(0, -1.22, Math.PI);
    await key();
    await page
      .locator("output")
      .filter({ hasText: /Enter Maple/ })
      .waitFor({ timeout: 15000 });
  }
} finally {
  await browser.close();
  await server.close();
}
