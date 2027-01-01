import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";

// Never clicks the vote: that would write a real vote to the production counter.
const cases = readdirSync("content/cases")
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(`content/cases/${f}`, "utf8")))
  .filter((c) => c.status === "published");

test("the prism decodes for a reader who has spent time here, and starts at zero for a new one", async ({ page }) => {
  await page.goto("/why");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--spectrum").trim())).toBe("0");
  await page.addInitScript(() => localStorage.setItem("prism", JSON.stringify({ seconds: 900, cases: ["a", "b"], voted: true, visits: 2, lastSeen: Date.now() })));
  await page.goto("/why");
  await expect.poll(() => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue("--spectrum")))).toBeGreaterThan(0.9);
});

test("homepage leads with the featured disagreement, archive filters, and ends with the vote", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Is AI Conscious Yet?");
  await expect(page.getByRole("heading", { name: "Does Claude have an inner life?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Two readings of the same finding" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Cases \d+$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mentions \d+$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Yes" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\bablated\b/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Does Claude have an inner life?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Anthropic global workspace case renders the interactive Figure 20 signal swap without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/cases/2026-07-anthropic-global-workspace");
  await expect(page.getByTestId("workspace-language")).toHaveText("Spanish");
  await expect(page.getByTestId("workspace-author")).toHaveText("García Márquez");
  await page.getByRole("button", { name: "Swap signal to French" }).click();
  await expect(page.getByTestId("workspace-language")).toHaveText("French");
  await expect(page.getByTestId("workspace-author")).toHaveText("Victor Hugo");
  await page.getByRole("button", { name: "Restore Spanish signal" }).click();
  await expect(page.getByTestId("workspace-author")).toHaveText("García Márquez");
  await expect(page.locator("body")).toContainText("Capacity competition:");
  await expect(page.locator("body")).toContainText("how Claude routes information");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases/2026-07-anthropic-global-workspace");
  await expect(page.getByRole("button", { name: "Swap signal to French" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const c of cases) {
  test(`case file ${c.slug} shows its readings and sources`, async ({ page }) => {
    await page.goto(`/cases/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.title);
    await expect(page.locator("blockquote")).toHaveCount(c.readings.length);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Report an error" })).toHaveAttribute("href", /^https:\/\/github\.com\/kkauf\/IsAIConsciousYet\/issues\/new\?/);
  });

  test(`case file ${c.slug} is served as JSON`, async ({ request }) => {
    const res = await request.get(`/cases/${c.slug}.json`);
    expect(res.headers()["content-type"]).toContain("application/json");
    expect((await res.json()).slug).toBe(c.slug);
  });
}

test("data routes list every case file", async ({ request }) => {
  const data = await (await request.get("/cases.json")).json();
  expect(data.cases.map((c: { slug: string }) => c.slug).sort()).toEqual(cases.map((c) => c.slug).sort());
  const feed = await request.get("/feed.xml");
  expect(feed.headers()["content-type"]).toContain("application/atom+xml");
  const xml = await feed.text();
  expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
  expect(xml.match(/<entry>/g)).toHaveLength(cases.length);
  for (const c of cases) expect(xml).toContain(`/cases/${c.slug}</id>`);
  expect(await (await request.get("/")).text()).toContain('type="application/atom+xml" href="https://isaiconsciousyet.com/feed.xml"');
});

test("machine-readable routes list every case file", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const llms = await (await request.get("/llms.txt")).text();
  for (const c of cases) {
    expect(sitemap).toContain(`/cases/${c.slug}`);
    expect(llms).toContain(`/cases/${c.slug}`);
  }
  expect(sitemap).toMatch(/\/cases\/2026-07-anthropic-global-workspace<\/loc>\s*<lastmod>2026-12-18/);
  expect((await request.get("/robots.txt")).ok()).toBe(true);
  expect((await request.get("/opengraph-image")).headers()["content-type"]).toContain("image/png");
});

test("timeline shows every year's label inside the page, none overlapping", async ({ page }) => {
  for (const width of [320, 390, 640, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/timeline");
    const labels = page.locator(".tl-year-label");
    await expect(labels.last()).toBeVisible();
    const boxes = await labels.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right, top: r.top })));
    boxes.forEach((b, i) => {
      const next = boxes[i + 1];
      // Half a pixel of tolerance for subpixel rounding; a label on the next row has no neighbour to its right.
      expect(b.right).toBeLessThanOrEqual((next?.top === b.top ? next.left : width) + 0.5);
    });
  }
});

test("timeline draws every article and case file, and the filter hides the other kind", async ({ page, request }) => {
  const coverage = JSON.parse(readFileSync("content/coverage.json", "utf8"));
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The question, over time");
  await expect(page.locator(".tl-sq")).toHaveCount(coverage.articles.length);
  await expect(page.locator(".tl-case, .tl-mention")).toHaveCount(cases.length);
  await expect(page.locator('[data-kind="article"]')).toHaveCount(coverage.articles.length);
  await page.locator("label", { hasText: "Case files" }).click();
  await expect(page.locator('[data-kind="article"]:visible')).toHaveCount(0);
  await expect(page.locator('[data-kind="case"]:visible')).toHaveCount(cases.length);
  // Pointing at a square previews it; clicking it finds its row in the list.
  await page.locator("label", { hasText: "Everything" }).click();
  const square = page.locator(".tl-sq").last();
  const id = await square.getAttribute("data-id");
  await square.scrollIntoViewIfNeeded();
  const box = (await square.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator(".tl-card")).toContainText((await square.getAttribute("data-t"))!);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator(`li#${id}`)).toHaveAttribute("data-found", "");
  await page.goto("/");
  await expect(page.locator('.tl-chart a[href^="/timeline#m-"]').first()).toBeVisible();
  await expect(page.locator('.tl-chart [data-href^="/timeline#a-"]').first()).toBeAttached();
  expect((await request.get("/timeline/opengraph-image")).headers()["content-type"]).toContain("image/png");
});

test("each question page answers first, quotes only its own case files word for word and is linked from them", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const [slug, question, maker, leads] of [["is-claude-conscious", "Is Claude conscious?", "Anthropic", 1], ["is-chatgpt-conscious", "Is ChatGPT conscious?", "OpenAI", 2]] as const) {
    expect(sitemap).toContain(`/questions/${slug}</loc>`);
    await page.goto("/");
    await page.getByRole("link", { name: question, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(question);
    await expect(page.locator("article header")).toContainText("and nobody has ruled it out.");
    expect((await page.locator('meta[name="description"]').getAttribute("content"))!.length).toBeLessThanOrEqual(155);

    // Every statement shows the words, the name and the source of one reading in the case file it links to.
    const own = cases.filter((c) => c.event.operator.startsWith(maker));
    const shown = await page.locator("li:has(blockquote)").evaluateAll((items) => items.map((li) => ({
      name: li.querySelector("span")!.textContent, quote: li.querySelector("blockquote")!.textContent!, links: [...li.querySelectorAll("a")].map((a) => a.getAttribute("href")!),
    })));
    expect(shown.length).toBeGreaterThanOrEqual(5);
    const readingOf = ({ name, quote, links }: (typeof shown)[number]) => own.find((c) => links[1] === `/cases/${c.slug}`)?.readings.find((r: { partyName: string; quote: string; url: string; archivedUrl?: string }) => r.partyName === name && [quote, quote.replace(/^“|”$/g, "")].includes(r.quote) && [r.url, r.archivedUrl].includes(links[0]));
    for (const s of shown) expect(readingOf(s), `${s.name}: ${s.quote}`).toBeTruthy();

    // The quotes in the short answer are parts of statements below; all of them vanish when one is no longer there.
    const lead = await page.locator("article header a").evaluateAll((as) => as.map((a) => ({ text: a.textContent!.replace(/^“|”$/g, ""), href: a.getAttribute("href") })));
    expect(lead).toHaveLength(leads);
    for (const l of lead) expect(shown.some((s) => s.quote.includes(l.text) && s.links[0] === l.href), l.text).toBe(true);

    // Each event on the page links back to it.
    const events = await page.locator('section[aria-labelledby="events"] li a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(events.sort()).toEqual(own.map((c) => `/cases/${c.slug}`).sort());
    expect(await (await request.get(events[0]!)).text()).toContain(`href="/questions/${slug}"`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  // An event with several makers belongs to no single one.
  expect(await (await request.get("/cases/2026-11-vals-civilian-targeting")).text()).not.toContain('href="/questions/');
});
