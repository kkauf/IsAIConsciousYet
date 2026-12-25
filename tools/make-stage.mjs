// Builds an empty stage, where a model makes its film without having read the site:
// node tools/make-stage.mjs <slug> "<model name>"
// It prints a commit of this repository that holds only the stage and has no history. How to use it: src/showcase/README.md.
// The stage holds the prompt, what the page needs, and a bare page with the measures of the real one. No text of
// this site, no case files, no other films. The finished folder src/showcase/<slug>/ fits the site as it is.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [slug, model] = process.argv.slice(2);
if (!slug || !model) throw new Error('usage: node tools/make-stage.mjs <slug> "<model name>"');

const repo = path.resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(path.join(repo, file), "utf8");
const prompt = read("src/showcase/entries.ts").match(/PROMPT =\s*"([^"]+)"/)[1];
const pkg = JSON.parse(read("package.json"));
// The versions this repository runs with, so the piece behaves the same there and the browser for photos is installed.
const lock = JSON.parse(read("package-lock.json")).packages;
const pin = (names) => Object.fromEntries(names.map((n) => [n, lock[`node_modules/${n}`].version]));
const today = new Date().toLocaleDateString("en-CA");

const files = {
  "README.md": read("src/showcase/BRIEF.md").replaceAll("{{model}}", model).replaceAll("{{slug}}", slug).replaceAll("{{prompt}}", prompt),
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

const temp = mkdtempSync(path.join(tmpdir(), "stage-"));
const folder = path.join(temp, "stage");
for (const [name, text] of Object.entries(files)) {
  const file = path.join(folder, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}
execFileSync("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: folder, stdio: "ignore" });
// An index of its own, so the checkout this runs in stays as it is.
const env = { ...process.env, GIT_INDEX_FILE: path.join(temp, "index") };
const git = (...args) => execFileSync("git", ["-C", repo, `--work-tree=${folder}`, ...args], { env, encoding: "utf8" }).trim();
git("add", "-A", "--", ".");
console.log(git("commit-tree", git("write-tree"), "-m", `An empty stage for ${model}`));
rmSync(temp, { recursive: true });
