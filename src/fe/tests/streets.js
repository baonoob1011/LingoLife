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
async function check(name) {
  await move(23.8, 1, 0.16);
  const metrics = await page.evaluate(async () => {
    const { scene, gl } = window.streetView;
    let frames = 0,
      missing = 0;
    const start = performance.now();
    while (performance.now() - start < 3000) {
      await new Promise(requestAnimationFrame);
      let road = false;
      scene.traverseVisible((o) => {
        if (o.name.startsWith("Avenue") || o.name === "StreetSurface")
          road = true;
      });
      if (!road) missing++;
      frames++;
    }
    return {
      frames,
      missing,
      calls: gl.info.render.calls,
      width: gl.domElement.width,
    };
  });
  console.log(name, metrics);
  await page.screenshot({ path: "street-" + name + ".jpg" });
  assert.equal(metrics.missing, 0);
}
async function enter(label) {
  await page.locator("output").filter({ hasText: label }).waitFor();
  await page.keyboard.press("e");
  await wait(1300);
}
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await wait(3000);
  await move(23.8, 1);
  await page.keyboard.down("w");
  const perf = await page.evaluate(async () => {
    const { gl, camera } = window.streetView;
    const samples = [];
    const start = performance.now();
    let prev = start,
      calls = 0,
      tris = 0;
    while (prev - start < 6000) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      camera.rotation.y = 0.12 * Math.sin((now - start) / 450);
      samples.push(now - prev);
      calls += gl.info.render.calls;
      tris += gl.info.render.triangles;
      prev = now;
    }
    const n = samples.length;
    samples.sort((a, b) => a - b);
    return {
      fps: (n * 1000) / (prev - start),
      p95: samples[Math.floor(0.95 * n)],
      calls: calls / n,
      tris: tris / n,
      z: camera.position.z,
      width: gl.domElement.width,
    };
  });
  await page.keyboard.up("w");
  console.log("walk", perf);
  await check("before");
  await move(13.311, -5.15);
  await enter("Enter Laundry");
  await move(0, -0.9);
  await enter("Exit Building");
  await check("after");
  for (const room of [2, 1, 3]) {
    await move(34.28, -5.18);
    await enter("Enter Cinema");
    await move((room - 2) * 7, -7.6);
    await enter("Enter Cinema 0" + room);
    await page.locator(".remote").waitFor();
    await wait(3200);
    assert.equal(
      await page.evaluate(
        () => window.streetView.scene.getObjectByName("StreetSurface").visible,
      ),
      false,
    );
    await move(0, 9, Math.PI);
    await enter("Return to lobby");
    await move(0, 7.7, Math.PI);
    await enter("Exit Building");
    await page.locator("output").filter({ hasText: "Enter Cinema" }).waitFor();
    const result = await page.evaluate(async (room) => {
      const { scene, camera } = window.streetView;
      const mesh = scene.getObjectByName("StreetSurface");
      const position = [camera.position.x, camera.position.z];
      camera.rotation.set(0, Math.PI, 0);
      const original = mesh.onAfterRender;
      let drawn = 0;
      mesh.onAfterRender = () => drawn++;
      // Simulate stale visibility left over from an interior transition.
      if (room === 1) mesh.visible = false;
      await new Promise((resolve) => setTimeout(resolve, 550));
      mesh.onAfterRender = original;
      return { position, drawn, visible: mesh.visible };
    }, room);
    console.log("exit", room, result);
    assert.deepEqual(result.position, [34.28, -5.18]);
    assert.ok(result.drawn > 0 && result.visible);
    const image = await page.screenshot({ path: "exit" + room + ".png" });
    const green = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(
        await (await fetch("data:image/png;base64," + data)).blob(),
      );
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.drawImage(
        bitmap,
        bitmap.width * 0.25,
        bitmap.height * 0.65,
        bitmap.width * 0.65,
        bitmap.height * 0.2,
        0,
        0,
        100,
        40,
      );
      const pixels = ctx.getImageData(0, 0, 100, 40).data;
      let grass = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (
          pixels[i + 1] > pixels[i] + 15 &&
          pixels[i + 1] > pixels[i + 2] + 20
        )
          grass++;
      return grass / 4000;
    }, image.toString("base64"));
    assert.ok(green < 0.4, "Green terrain covering the road");
    await check("cinema" + room);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
