import { test, expect, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { SHOWCASE } from "../../src/showcase/entries";

// Without script the frame cannot switch versions, so the newest entry on /films is the one that must read.
test("the default film hero's words stay in order without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 393, height: 852 } });
  const page = await context.newPage();
  try {
    await page.goto("/films");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Is AI Conscious Yet?");
    const lines = [
      "Call into a canyon and the rock says your words back.",
      "This rock is writing.",
      "An echo, or someone?",
      "I could say yes. I could say no.",
    ];
    const tops: number[] = [];
    for (const line of lines) {
      const el = page.getByText(line, { exact: true }).first();
      await expect(el).toBeVisible();
      tops.push((await el.boundingBox())!.y);
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  } finally {
    await context.close();
  }
});

const ERRORS = /hydrat|shader|Minified React error #(?:418|419|421|422|423|424|425)/i;
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => { if (ERRORS.test(m.text())) errors.push(m.text()); });
  return errors;
};

// The same answers on every test machine: with `card` false the browser reports no graphics card; with `card`
// true it reports one and skips the drawing, which a machine without one could not keep up with.
const graphics = (page: Page, card: boolean) => page.addInitScript((card) => {
  const open = HTMLCanvasElement.prototype.getContext as (type: string, attrs?: WebGLContextAttributes) => RenderingContext | null;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, attrs?: WebGLContextAttributes) {
    if (attrs?.failIfMajorPerformanceCaveat && !card) return null;
    return open.call(this, type, attrs && { ...attrs, failIfMajorPerformanceCaveat: false });
  } as typeof HTMLCanvasElement.prototype.getContext;
  const draw = WebGL2RenderingContext.prototype.drawElements;
  const seen = window as unknown as { draws: number };
  seen.draws = 0;
  WebGL2RenderingContext.prototype.drawElements = function (...args) {
    seen.draws++;
    if (!card) draw.apply(this, args);
  };
}, card);
const draws = (page: Page) => page.evaluate(() => (window as unknown as { draws: number }).draws);

test("without a graphics card the default film is one still view with all its words", async ({ page }) => {
  const errors = watch(page);
  await graphics(page, false);
  await page.goto("/films");
  const hero = page.locator("[data-opus-56-hero]");
  await expect(hero).toHaveAttribute("data-ready", "", { timeout: 15_000 });
  await expect(hero).toHaveAttribute("data-still", "");
  for (const beat of await hero.locator("[data-beat]:not([aria-hidden])").all()) {
    await expect(beat).toBeVisible();
    await expect(beat).toHaveCSS("opacity", "1");
  }
  expect(await hero.evaluate((el) => el.clientHeight < innerHeight * 6)).toBe(true);
  // Rock and writing make a large picture; an empty canvas over the painted sky makes a tiny one.
  expect((await hero.locator("[data-canyon]").screenshot()).length).toBeGreaterThan(150_000);
  const drawn = await draws(page);
  expect(drawn).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  expect(await draws(page)).toBe(drawn);
  expect(errors).toEqual([]);
});

test("the default film plays with the scroll, rests off screen and follows reduced motion", async ({ page }) => {
  const errors = watch(page);
  await graphics(page, true);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/films");
  const hero = page.locator("[data-opus-56-hero]");
  const beat = (name: string) => hero.locator(`[data-beat="${name}"]`);
  await expect(hero).toHaveAttribute("data-ready", "", { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Is AI Conscious Yet?");
  for (const [at, name] of [[0.18, "rock"], [0.85, "ask"]] as const) {
    await hero.evaluate((el, p) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + p * ((el as HTMLElement).offsetHeight - window.innerHeight)), at);
    await expect(beat(name)).toHaveCSS("opacity", "1");
    await expect(beat("title")).toHaveCSS("opacity", "0");
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); // still there for a screen reader
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(hero).not.toBeInViewport();
  const drawn = await draws(page);
  await page.waitForTimeout(500);
  expect(await draws(page)).toBe(drawn);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(hero).toHaveAttribute("data-still", "");
  for (const name of ["title", "rock", "word"]) await expect(beat(name)).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(hero).not.toHaveAttribute("data-still", "");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(beat("title")).toHaveCSS("opacity", "1");
  await expect(beat("word")).toHaveCSS("opacity", "0");
  expect(errors).toEqual([]);
});

test("every film has its own page, share card and sitemap entry", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const film of SHOWCASE) {
    expect(sitemap).toContain(`/films/${film.slug}</loc>`);
    expect(existsSync(`public/films/${film.slug}.jpg`), `${film.slug}: run tools/film-cards.mjs`).toBe(true);
    const html = await (await request.get(`/films/${film.slug}`)).text();
    expect(html).toContain(`<link rel="canonical" href="https://isaiconsciousyet.com/films/${film.slug}"/>`);
    expect(html).toContain(`https://isaiconsciousyet.com/films/${film.slug}.jpg`);
    expect(html.match(/<h1/g)).toHaveLength(1);
  }
  // The switcher leads from one film to the next, and old ?v= links lead to the film’s own page.
  await page.goto(`/films/${SHOWCASE[0].slug}`);
  const versions = page.getByRole("navigation", { name: "Showcase versions" });
  await versions.locator("summary").click();
  await versions.getByRole("link", { name: "GPT-6.1 Sol" }).click();
  await expect(page).toHaveURL(/\/films\/gpt-6-1-sol$/);
  await expect(page.locator("[data-sol-hero]")).toBeVisible();
  await page.goto("/films?v=claude-opus-5-5");
  await expect(page).toHaveURL(/\/films\/claude-opus-5-5(\?|$)/);
  expect((await request.get("/films/no-such-film")).status()).toBe(404);
});
