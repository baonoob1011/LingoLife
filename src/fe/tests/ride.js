import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4203, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
page.setDefaultTimeout(100000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
page.on("response", async (r) => {
  if (r.url().includes("api/taxi/turn") && r.ok())
    console.log((await r.json()).ride.action);
});
const wait = async (re) => page.getByText(re).first().waitFor();
async function say(text, re) {
  await page.getByLabel("Message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await wait(re);
}
try {
  await page.goto("http://127.0.0.1:4203/");
  await wait(/W A S D/);
  await page.keyboard.down("w");
  await page.waitForFunction(() =>
    document.querySelector(".hail")?.textContent.includes("Hail taxi"),
  );
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  console.log(await page.locator("aside").innerText());
  await wait(/Get in/);
  await page.screenshot({ path: "dist/pickup.png" });
  await page.keyboard.press("e");
  console.log(await page.locator("aside").innerText());
  await wait(/Where would you/);
  await page.screenshot({ path: "dist/inside.png" });
  const chat = page.waitForResponse((r) => r.url().endsWith("/taxi/turn"));
  await page.getByLabel("Message").fill("How is your day going?");
  await page.getByRole("button", { name: "Send" }).click();
  assert.equal((await (await chat).json()).ride.source, "ollama");
  await say("Take me to the spaceport", "Which stop?");
  await say("I want go to the supermarket", /Do you mean (GS25|Maple Market)/);
  await say("Yes", /fasten/);
  await say(
    "Actually, take me to the library instead",
    /Do you mean Public Library/,
  );
  await say("Yes", /changing course/);
  await say("How long will it take?", /estimate/);
  await wait(/Cash or card/);
  await say("How much do I owe?", /fare is/);
  await say("Card, thank you", /Paid by/);
  await wait(/Ride complete/);
  await page.screenshot({ path: "dist/receipt.png" });
  const saved = await page.request.post(
    "http://127.0.0.1:4203/api/taxi/session",
    { headers: { "X-Maple": "1" } },
  );
  const player = await saved.json();
  assert.ok(
    player.xp >= 80 && player.wallet < 10000 && player.ride.phase === "IDLE",
  );
  assert.ok(player.ride.tips[0].includes("like to go"));
  assert.equal(player.ride.target, "library");
  assert.deepEqual(errors, []);
} finally {
  console.log(await page.locator("body").innerText(), errors);
  await browser.close();
  server.httpServer.close();
}
