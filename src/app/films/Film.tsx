import Link from "next/link";
import Showcase from "@/showcase/Showcase";
import { allCases } from "@/lib/cases/load";

// One film with its frame: the newest on /films, a given one on /films/<slug>.
export default function Film({ slug }: { slug?: string }) {
  const sorted = allCases().sort((a, b) => b.event.dateStart.localeCompare(a.event.dateStart));

  return (
    <>
      <Showcase
        slug={slug}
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
