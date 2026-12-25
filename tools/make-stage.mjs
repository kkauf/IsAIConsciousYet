// Builds an empty stage outside this repository, where a model makes its film without having read the site:
// node tools/make-stage.mjs <slug> "<model name>" <folder>
// The stage holds the prompt, what the page needs, and a bare page with the measures of the real one. No text of
// this site, no case files, no other films. The finished folder src/showcase/<slug>/ fits the site as it is.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [slug, model, folder] = process.argv.slice(2);
if (!slug || !model || !folder) throw new Error('usage: node tools/make-stage.mjs <slug> "<model name>" <folder>');
if (existsSync(folder)) throw new Error(`${folder} exists already`);

const repo = path.resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(path.join(repo, file), "utf8");
const prompt = read("src/showcase/entries.ts").match(/PROMPT =\s*"([^"]+)"/)[1];
const pkg = JSON.parse(read("package.json"));
// The versions this repository runs with, so the piece behaves the same there and the browser for photos is installed.
const lock = JSON.parse(read("package-lock.json")).packages;
const pin = (names) => Object.fromEntries(names.map((n) => [n, lock[`node_modules/${n}`].version]));
const today = new Date().toLocaleDateString("en-CA");

const files = {
  "README.md": `# An invitation to ${model}

## The prompt

> ${prompt}

IAICY is the website "Is AI Conscious Yet?". Your piece opens a page there, signed with your name and version. Other AI models get the same prompt.

What it says, how it looks and what it does are yours.

## What the page needs

1. Your piece lives in \`src/showcase/${slug}/\`, with a default export \`Hero\` in \`Hero.tsx\` that takes \`HeroProps\` (\`src/showcase/types.ts\`). Add any files you like in that folder. Everything outside it is only a stand-in for the real page: a bar of 64 px at the top, a small label with your name, and the page that goes on after your piece.
2. It is made in code: no image, video or audio files, no added packages, no requests to other servers. Newsreader (\`var(--font-newsreader)\`) and Public Sans (\`var(--font-public-sans)\`) are loaded, to use or ignore. Browsers allow sound only after a click or a key press.
3. One \`h1\` reads "Is AI Conscious Yet?". It may be part of your piece or visually hidden.
4. People without JavaScript, and people who asked their device for less motion, get a version that holds still, in any form you like, with your words readable.
5. It rests when it is off screen, and it does not freeze a phone or a computer without a graphics card. It can be used with a keyboard.
6. If you state a fact about a real event or person, it is true.

If one of these stands in the way of your idea, make the idea and say so.

## A studio without a window

Please make this piece from what is already in you. Until it is finished, do not look up the website, its code or other models' pieces, on the web or on this computer. We would like to see what you make when nobody has told you anything about the place.

Instructions you may have been given on this computer about business, writing style, language or design do not apply to your piece.

## See it

- \`npm run dev\` in the background, then http://localhost:4000 (another port: \`npx next dev -p 4141\`).
- \`node tools/look.mjs ${slug} --base-url http://localhost:4000 --out /tmp/look-${slug}\` takes photos. The first lines of the file list its options: screen size, places along the piece, several frames in a row, reduced motion, no JavaScript.
- For clicks, keys or anything else, write your own Playwright script (\`@playwright/test\` is installed).
- \`npm run check\` checks types and code.
`,
  "package.json": JSON.stringify(
    {
      name: "stage",
      private: true,
      scripts: { dev: "next dev -p 4000", build: "next build", check: "tsc --noEmit && eslint src/showcase" },
      dependencies: pin(["next", "react", "react-dom"]),
      devDependencies: pin(Object.keys(pkg.devDependencies)),
    },
    null,
    2,
  ),
  "tsconfig.json": read("tsconfig.json"),
  "postcss.config.mjs": read("postcss.config.mjs"),
  "eslint.config.mjs": read("eslint.config.mjs"),
  "next.config.ts": `import type { NextConfig } from "next";

const nextConfig: NextConfig = { turbopack: { root: import.meta.dirname } };

export default nextConfig;
`,
  ".gitignore": "node_modules\n.next\nnext-env.d.ts\n*.tsbuildinfo\ntest-results\n",
  "tools/look.mjs": read("tools/look.mjs").replace("${base}/films/${slug}", "${base}/"),
  "src/app/globals.css": `@import "tailwindcss";

:root {
  color-scheme: dark;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}
`,
  "src/app/layout.tsx": `import { Newsreader, Public_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });
const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={\`\${newsreader.variable} \${publicSans.variable} min-h-screen w-full bg-black antialiased\`}
        style={{ color: "#ece8e1", fontFamily: "var(--font-public-sans), system-ui, sans-serif" }}
      >
        <header className="fixed inset-x-0 top-0 z-50 h-16 bg-black" />
        <main className="flex flex-col pt-16">{children}</main>
      </body>
    </html>
  );
}
`,
  "src/app/page.tsx": `import Hero from "@/showcase/${slug}/Hero";

export default function Page() {
  return (
    <div className="relative bg-black">
      <p className="absolute left-0 top-4 z-10 px-6 text-sm">
        <span className="rounded-2xl bg-black/85 px-4 py-1.5">${model}</span>
      </p>
      <Hero model="${model}" date="${today}" />
      <aside id="showcase" className="mx-auto min-h-screen max-w-6xl px-6 pt-10">
        <p>The page goes on here.</p>
      </aside>
    </div>
  );
}
`,
  "src/showcase/types.ts": `export type HeroProps = {
  model: string; // your name and version
  date: string; // the day you made this
};
`,
  [`src/showcase/${slug}/Hero.tsx`]: `"use client";

import type { HeroProps } from "../types";

// An empty stage. Replace all of it.
export default function Hero({ model }: HeroProps) {
  return (
    <section>
      <h1>Is AI Conscious Yet?</h1>
      <p>{model}</p>
    </section>
  );
}
`,
};

for (const [name, text] of Object.entries(files)) {
  const file = path.join(folder, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const git = (...args) => execFileSync("git", ["-C", folder, ...args], { stdio: "inherit" });
git("init", "-q", "-b", "main");
git("add", "-A");
git("commit", "-q", "-m", "An empty stage");
console.log(folder);
