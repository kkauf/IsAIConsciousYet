// Photographs a film while someone works on it: node tools/look.mjs <slug> [--base-url http://localhost:4000] [--out /tmp/look]
// [--size 1440x900] [--at 0,0.25,0.5,0.75,1] (places along the film) [--frames 1] (stills per place, 700 ms apart) [--still] (reduced motion) [--no-js]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const value = (name, fallback) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : fallback);
const base = value("--base-url", "http://localhost:4000");
const out = value("--out", "/tmp/look");
const [width, height] = value("--size", "1440x900").split("x").map(Number);
const places = value("--at", "0,0.25,0.5,0.75,1").split(",").map(Number);
const frames = Number(value("--frames", "1"));
const slug = args.find((a) => !a.startsWith("--"));
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({
  viewport: { width, height },
  javaScriptEnabled: !args.includes("--no-js"),
  reducedMotion: args.includes("--still") ? "reduce" : "no-preference",
});
page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text()));
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.goto(`${base}/films/${slug}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
for (const at of places) {
  const film = await page.locator("#showcase").evaluate((el) => el.previousElementSibling.offsetHeight);
  await page.evaluate((y) => scrollTo(0, y), at * Math.max(0, film - height));
  for (let i = 0; i < frames; i++) {
    await page.waitForTimeout(700);
    const file = `${out}/${slug}-${width}-${String(Math.round(at * 100)).padStart(3, "0")}-${i}.png`;
    await page.screenshot({ path: file });
    console.log(file);
  }
}
await browser.close();
