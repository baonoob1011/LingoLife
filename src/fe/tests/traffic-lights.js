import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 4273, strictPort: true },
  plugins: [
    {
      name: "street-camera",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/engine/Portals.tsx"))
          return code.replace(
            "const camera = useThree((s) => s.camera);",
            "const camera = useThree((s) => s.camera); window.testCamera=camera;window.streetView=useThree();",
          );
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
page.on("requestfailed", (r) =>
  console.log(r.url().slice(0, 85), r.failure().errorText),
);
const wait = (t) => page.waitForTimeout(t);
async function move(x, z, yaw = 0) {
  await page.evaluate(
    ([x, z, yaw]) => {
      const c = window.testCamera;
      c.position.set(x, 1.62, z);
      c.rotation.set(0, yaw, 0);
    },
    [x, z, yaw],
  );
  await wait(500);
}

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await move(12, 2, -Math.PI / 2);
  await wait(1800);
  await page.screenshot({ path: "signal-driver.jpg" });
  await move(20.26, 4.76, Math.PI / 2);
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.testCamera.position.x < 19.04);
  await page.keyboard.up("w");
  await move(19.04, 4.42, 0);
  for (const sec of [2, 15]) {
    await page.waitForFunction(
      (sec) => Math.floor(window.streetView.clock.elapsedTime) % 26 === sec,
      sec,
      { timeout: 45000 },
    );
    await page.screenshot({ path: "signal-" + sec + ".jpg" });
    await page.keyboard.down("w");
    await wait(700);
    await page.keyboard.up("w");
    const z = await page.evaluate(() => window.testCamera.position.z);
    console.log(sec, z);
    assert.ok(sec === 2 ? z >= 3.4 : z < 3.4);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
