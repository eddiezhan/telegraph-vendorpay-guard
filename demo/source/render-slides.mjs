import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const sourceDirectory = path.dirname(new URL(import.meta.url).pathname);
const outputDirectory = path.resolve(sourceDirectory, "../rendered");
const slidePath = path.join(sourceDirectory, "slides.html");
const scenePlan = JSON.parse(
  await (await import("node:fs/promises")).readFile(
    path.join(sourceDirectory, "scene-plan.json"),
    "utf8",
  ),
);

await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });

  for (const [index, scene] of scenePlan.entries()) {
    await page.goto(`file://${slidePath}?scene=${index}`, {
      waitUntil: "load",
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await window.sceneReady;
    });
    await page.screenshot({
      path: path.join(
        outputDirectory,
        `${String(index).padStart(2, "0")}-${scene.id}.png`,
      ),
      type: "png",
    });
    process.stdout.write(`rendered ${scene.id}\n`);
  }
} finally {
  await browser.close();
}
