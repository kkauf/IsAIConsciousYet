import { allCases, caseLastModified, SITE_URL } from "@/lib/cases/load";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Atom feed of case files, newest modification first.
export function GET() {
  const cases = allCases()
    .map((c) => ({ c, updated: caseLastModified(c) }))
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const entries = cases.map(({ c, updated }) => {
    const url = `${SITE_URL}/cases/${c.slug}`;
    return [
      "  <entry>",
      `    <title>${esc(c.title)}</title>`,
      `    <link href="${url}"/>`,
      `    <id>${url}</id>`,
      `    <updated>${updated}</updated>`,
      `    <summary>${esc(c.event.unaskedBehaviour)}</summary>`,
      "  </entry>",
    ].join("\n");
  });
  const body = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    "  <title>Is AI Conscious Yet?</title>",
    "  <subtitle>Case files on what AI systems did, with named readings quoted word for word.</subtitle>",
    `  <link href="${SITE_URL}/"/>`,
    `  <link rel="self" href="${SITE_URL}/feed.xml"/>`,
    `  <id>${SITE_URL}/</id>`,
    `  <updated>${cases[0]?.updated ?? new Date().toISOString()}</updated>`,
    "  <author><name>Is AI Conscious Yet?</name></author>",
    ...entries,
    "</feed>",
    "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "application/atom+xml; charset=utf-8" } });
}
