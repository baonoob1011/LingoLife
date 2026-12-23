import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 4256, strictPort: true },
  plugins: [
    {
      name: "cinema-camera",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/engine/Portals.tsx"))
          return code.replace(
            "const camera = useThree((s) => s.camera);",
            "const camera = useThree((s) => s.camera); window.testCamera=camera;",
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
const page = await browser.newPage({ viewport: { width: 1100, height: 650 } });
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
async function shot(name) {
  await wait(400);
  console.log(
    name,
    await page.locator("output").innerText(),
    await page.locator(".bill").allTextContents(),
  );
  await page.screenshot({
    path: "cinema-review/" + name + ".jpg",
    quality: 90,
  });
}
const press = (key) => page.keyboard.press(key);
const interact = async (label) => {
  await page.locator("output").filter({ hasText: label }).waitFor();
  await press("e");
  await wait(800);
};
async function autoplay() {
  for (let i = 0; i < 60; i++) {
    const info = await page.evaluate(async () => {
      const { player } = await import("/src/engine/cinema/media.ts");
      if (
        !player ||
        !(player.getCurrentTime() > 1) ||
        player.getPlayerState() !== 1
      )
        return null;
      return [
        player.getVideoData().title,
        player.getCurrentTime(),
        player.isMuted(),
      ];
    });
    if (info) {
      console.log("Autoplay", info);
      return;
    }
    await wait(500);
  }
  await shot("autoplay-failure");
  assert.fail("Playback did not start");
}
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await wait(3000);
  await move(34.28, 2.65);
  await wait(2000);
  await shot("exterior");
  await wait(1650);
  await shot("front");
  await wait(2800);
  await shot("marquee");
  await move(34.28, -5.18);
  await shot("door");
  await interact("Enter Cinema");
  await wait(1800);
  await shot("lobby");
  for (const [x, name] of [
    [-5, "tickets"],
    [5, "snacks"],
  ]) {
    await move(x, 3.9);
    await shot(name);
    await move(x, 1.24);
    await interact("seller");
    await page
      .getByLabel("Say something")
      .fill(
        x < 0
          ? "I'd like two tickets for the evening show."
          : "Popcorn please.",
      );
    await press("Enter");
    if (x < 0) {
      await page.getByText("Buy ticket").click();
      await page.locator(".bill").filter({ hasText: "02 · D5" }).waitFor();
      console.log(
        "purchase",
        await page.locator(".cinemaPanel p").first().innerText(),
      );
    } else {
      await page.getByText("Collect popcorn + cola").click();
    }
    await shot(name + "-talk");
    await press("Escape");
  }
  await move(0, -1.5);
  await shot("corridor");
  for (const [x, n] of [
    [-7, 1],
    [7, 3],
  ]) {
    await move(x, -7.65);
    await interact("Enter Cinema 0" + n);
    await autoplay();
    await shot("auto" + n);
    await move(0, 9, Math.PI);
    await interact("Return to lobby");
  }
  await move(0, -7.65);
  await interact("Enter Cinema 02");
  await wait(2400);
  await shot("auditorium");
  await move(5.7, 8.2, 0.34);
  await shot("rear");
  await move(-1.25, 0.87);
  await shot("aisle");
  await interact("Sit down");
  await shot("D5");
  await autoplay();
  await press("p");
  await page
    .getByLabel("YouTube link")
    .fill("https://invalid.example/watch?v=aqz-KE-bpKQ");
  await press("Enter");
  await page.getByText(/valid YouTube/).waitFor();
  await page.getByLabel("YouTube link").fill("https://youtu.be/aqz-KE-bpKQ");
  await press("Enter");
  await wait(3200);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await wait(2200);
  await shot("remote");
  await press("Escape");
  await wait(3000);
  await shot("screen");
  const progress = () =>
    page.evaluate(async () => {
      const { player } = await import("/src/engine/cinema/media.ts");
      return player?.getCurrentTime?.();
    });
  const start = await progress();
  await wait(2500);
  const finish = await progress();
  console.log("YT seconds", start, finish);
  assert.ok(finish > start);
  await interact("Stand up");
  await move(3.53, 5.52);
  await interact("Sit down");
  await shot("G8");
  assert.ok((await progress()) > finish);
  await press("p");
  await page.getByText("Pause", { exact: true }).click();
  await wait(1000);
  await press("Escape");
  await interact("Stand up");
  await move(0, 9, Math.PI);
  await interact("Return to lobby");
  assert.equal(await page.locator("iframe").count(), 0);
  await move(0, 7.7, Math.PI);
  await interact("Exit Building");
  await page.locator("output").filter({ hasText: "Enter Cinema" }).waitFor();
  await shot("return");
  await page.locator("output").filter({ hasText: "Enter Cinema" }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
