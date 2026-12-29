import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", port: 4191, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });

try {
  await server.listen();
  const page = await browser.newPage({
    viewport: { width: 1120, height: 760 },
  });
  await page.addInitScript(() => {
    const played = [];
    Object.assign(window, { vocabularySmokeSpeech: played });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel() {},
        getVoices: () => [],
        speak: (utterance) => played.push(utterance.text),
      },
    });
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
  });
  await page.route(
    "**/api/interior/scenes/51/objects/CAFE_ESPRESSO/vocabulary?*",
    (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            sceneId: 51,
            objectDefinitionId: 401,
            objectCode: "CAFE_ESPRESSO",
            objectName: "Espresso machine",
            senses: [
              {
                id: 801,
                term: "Espresso machine",
                languageCode: "en-US",
                termType: "PHRASE",
                partOfSpeech: "NOUN_PHRASE",
                definitionEn:
                  "A machine that makes espresso by forcing hot water through finely ground coffee.",
                contextNote: "Coffee equipment",
                cefrLevel: null,
                difficultyScore: null,
                primary: true,
                translations: [
                  {
                    languageCode: "vi",
                    translatedText: "Máy pha cà phê espresso",
                    preferred: true,
                    note: null,
                  },
                ],
                pronunciations: [],
                examples: [
                  {
                    sentence: "The espresso machine is behind the counter.",
                    languageCode: "en-US",
                    context: "Cafe layout",
                    cefrLevel: null,
                    translations: [
                      {
                        languageCode: "vi",
                        translatedSentence: "Máy pha espresso ở phía sau quầy.",
                      },
                    ],
                    audioAssets: [],
                  },
                ],
              },
            ],
          },
        },
      }),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("http://127.0.0.1:4191/tests/vocabulary-card-preview.html");
  await page
    .getByRole("button", { name: "Simulate espresso machine hover" })
    .click();
  await page.getByRole("button", { name: "Open vocabulary" }).waitFor();
  await page.getByText("Máy pha cà phê espresso").waitFor();
  await page.getByRole("button", { name: "Open vocabulary" }).click();
  const dialog = page.getByRole("dialog", { name: "Espresso machine" });
  await dialog.waitFor();
  await page
    .getByRole("button", { name: "Open vocabulary" })
    .waitFor({ state: "hidden" });
  await page.getByText("IPA transcription is not available.").waitFor();
  await page
    .getByText("Audio uses the browser voice when you press the button.")
    .waitFor();
  await page.waitForTimeout(220);
  const headerBottom = await page
    .locator(".vocabulary-card-header")
    .evaluate((element) => element.getBoundingClientRect().bottom);
  const titleTop = await page
    .locator("#vocabulary-card-title")
    .evaluate((element) => element.getBoundingClientRect().top);
  assert.ok(
    titleTop >= headerBottom,
    "vocabulary title must follow its header",
  );
  assert.deepEqual(await page.evaluate(() => window.vocabularySmokeSpeech), []);

  const screenshotPath = resolve("dist/vocabulary-card-smoke.png");
  mkdirSync(resolve("dist"), { recursive: true });
  await page.screenshot({ path: screenshotPath, fullPage: true });
  await dialog.getByRole("button", { name: /Hear word/ }).click();
  assert.deepEqual(await page.evaluate(() => window.vocabularySmokeSpeech), [
    "Espresso machine",
  ]);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(`Vocabulary browser smoke passed; screenshot: ${screenshotPath}`);
} finally {
  await browser.close();
  await server.close();
}
