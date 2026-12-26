// The share card of each film: a still from the film itself, 1200 x 630, saved as public/films/<slug>.jpg.
// Run against a running site: node tools/film-cards.mjs [slug …] [--base-url http://localhost:4000] [--try]
// --try saves five stills along the scroll to /tmp/film-cards instead, to pick the moment for STILLS.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

// How far through the film the still is taken (0 to 1) and how long to wait there, in ms.
const STILLS = {
  "gpt-6-3-astra": [0.72, 700],
  "deepseek-v4-1-flash-1214-studio": [0.78, 1500],
  "deepseek-v4-1-flash-1214": [1, 10500],
  "glm-5-4": [0, 5000],
  "claude-opus-5-6": [0, 3200],
  "gemini-4-neon": [0.65, 2500],
  "claude-fable-5-2": [0, 2500],
  "gpt-6-1-sol": [0, 2500],
  "gpt-6-astra": [0.45, 2500],
  "claude-opus-5-5": [0, 3500],
};

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const base = flag("--base-url") ?? "http://localhost:4000";
const tryOut = args.includes("--try");
const slugs = args.filter((a) => !a.startsWith("--"));
const out = tryOut ? "/tmp/film-cards" : path.resolve("public/films");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
await Promise.all(
  (slugs.length ? slugs : Object.keys(STILLS)).map(async (slug) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`${base}/films/${slug}`, { waitUntil: "load" });
    // Only the film: no site header, switcher or development badge.
    await page.addStyleTag({ content: "header, nav[aria-label='Showcase versions'], nextjs-portal { display: none !important } main { padding-top: 0 !important }" });
    // A film may only take its full length once its script runs.
    await page.waitForTimeout(1500);
    for (const [at, wait] of tryOut ? [0, 0.25, 0.45, 0.65, 0.85].map((p) => [p, 2500]) : [STILLS[slug] ?? [0, 3000]]) {
      await page.evaluate((p) => {
        const film = document.querySelector("#showcase").previousElementSibling;
        scrollTo(0, p * (film.offsetHeight - innerHeight));
      }, at);
      await page.waitForTimeout(wait);
      await page.screenshot({ path: path.join(out, tryOut ? `${slug}-${String(at * 100).padStart(2, "0")}.jpg` : `${slug}.jpg`), type: "jpeg", quality: 86 });
    }
    await page.close();
  }),
);
await browser.close();
