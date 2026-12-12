import type { Metadata } from "next";
import Link from "next/link";
import Showcase from "@/showcase/Showcase";
import { allCases, SITE_URL } from "@/lib/cases/load";

export const metadata: Metadata = {
  title: "Films — Is AI Conscious Yet?",
  description: "Interactive openings written and animated in code by frontier AI models answering the same prompt.",
  alternates: { canonical: `${SITE_URL}/films` },
};

export default function FilmsPage() {
  const sorted = allCases().sort((a, b) => b.event.dateStart.localeCompare(a.event.dateStart));

  return (
    <>
      <Showcase
        events={sorted.map((c) => ({ date: c.event.dateStart, mention: c.tier === "mention" }))}
        since={`${sorted.at(-1)?.event.dateStart.slice(0, 4) ?? new Date().getFullYear()}-01-01`}
        now={new Date().toISOString().slice(0, 10)}
      />
      <div className="w-full max-w-6xl mx-auto px-6 mt-12">
        <p className="text-sm text-ash">
          <Link href="/" className="underline decoration-rule underline-offset-4 hover:text-bone">
            Return to the featured case and archive
          </Link>
        </p>
      </div>
    </>
  );
}
