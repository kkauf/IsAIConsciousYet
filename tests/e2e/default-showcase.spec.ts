import { test, expect } from "@playwright/test";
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

test("the default film hero draws its canyon, plays through and hydrates cleanly", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => { if (m.type() === "error" && /hydrat|shader/i.test(m.text())) errors.push(m.text()); });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/films");
  const hero = page.locator("[data-opus-56-hero]");
  await expect(hero).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Is AI Conscious Yet?");
  for (const [at, words] of [[0.18, "Nobody thanks the rock."], [0.85, "You could ask me. But I’m the canyon."]] as const) {
    await hero.evaluate((el, p) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + p * ((el as HTMLElement).offsetHeight - window.innerHeight)), at);
    await expect(page.getByText(words, { exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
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
  // The switcher leads from one film to the next, and old ?v= links still pick a version.
  await page.goto(`/films/${SHOWCASE[0].slug}`);
  await page.getByRole("navigation", { name: "Showcase versions" }).getByRole("link", { name: "GPT-6.1 Sol" }).click();
  await expect(page).toHaveURL(/\/films\/gpt-6-1-sol$/);
  await expect(page.locator("[data-sol-hero]")).toBeVisible();
  await page.goto("/films?v=gpt-6-1-sol");
  await expect(page.locator("[data-sol-hero]")).toBeVisible();
});
