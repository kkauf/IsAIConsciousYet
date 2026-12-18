"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import RubinsVaseFilm from "./RubinsVaseFilm";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export type ArchiveRow = {
  slug: string;
  title: string;
  tier: "case-file" | "mention";
  dateStart: string;
  dateEnd?: string;
  operator: string;
  summary: string;
  readingsCount: number;
  searchIndex: string;
};

export type FeaturedReading = {
  mark: "I" | "II";
  partyName: string;
  affiliation: string;
  dateLabel: string;
  excerpt: string;
  url: string;
  linkLabel: string;
  tone: "ice" | "ember";
};

export type FeaturedCaseView = {
  slug: string;
  title: string;
  dateStart: string;
  formattedDate: string;
  primaryPaperUrl: string;
  totalReadings: number;
  pair: [FeaturedReading, FeaturedReading];
};

function track(eventName: string, params: Record<string, string | number>) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", eventName, params);
  }
}

const fmtDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function shortDate(iso: string) {
  return fmtDate.format(new Date(`${iso}T12:00:00Z`)).replace("Sept", "Sep");
}

export default function DoubleTakeHome({
  featured,
  records,
  fullCount,
  mentionCount,
  siteUrl,
}: {
  featured: FeaturedCaseView;
  records: ArchiveRow[];
  fullCount: number;
  mentionCount: number;
  siteUrl: string;
}) {
  const [tier, setTier] = useState<"all" | "case-file" | "mention">("case-file");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(7);
  const [shareOpen, setShareOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const permalinkRef = useRef<HTMLInputElement>(null);
  const shareTriggerRef = useRef<HTMLButtonElement>(null);
  const closeShareRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!shareOpen) return;
    closeShareRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShareOpen(false);
        shareTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shareOpen]);

  const closeShare = () => {
    setShareOpen(false);
    shareTriggerRef.current?.focus();
  };

  const shareUrl = `${siteUrl}/cases/${featured.slug}`;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (r) => (tier === "all" || r.tier === tier) && (!q || r.searchIndex.includes(q)),
    );
  }, [records, tier, query]);

  const handleCopy = async () => {
    track("share_copy", { slug: featured.slug, method: "permalink" });
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("Link copied.");
    } catch {
      permalinkRef.current?.select();
      setCopyStatus("Link selected. Press Copy to save it.");
    }
  };

  return (
    <>
      <section
        id="latest"
        aria-labelledby="featured-question"
        className="w-full max-w-6xl mx-auto px-6 pt-6 pb-10 md:pt-8 md:pb-14 grid grid-cols-1 md:grid-cols-[50%_50%] items-center gap-6 md:gap-4 scroll-mt-16"
      >
        <div id="featured" className="order-2 md:order-1 relative z-10">
          <h1 className="text-[11px] tracking-[0.14em] uppercase text-ash mb-3">
            Is AI Conscious Yet?
          </h1>
          <div className="flex items-center gap-3 text-[11px] tracking-[0.14em] uppercase text-[#e1e3e6]">
            <span className="h-px w-8 bg-current" aria-hidden="true" />
            <span>Featured case</span>
            <span className="text-dim">/</span>
            <time dateTime={featured.dateStart} className="text-ash">
              {featured.formattedDate}
            </time>
          </div>

          <h2
            id="featured-question"
            className="font-serif font-normal text-[clamp(40px,11.2vw,56px)] md:text-[clamp(48px,5.1vw,74px)] leading-[1.01] tracking-[-0.04em] mt-5 mb-4 text-bone"
          >
            Does Claude
            <br />
            <span className="md:whitespace-nowrap">
              have an <em className="italic">inner life?</em>
            </span>
          </h2>

          <p className="max-w-[490px] text-[#c2c5cb] text-base md:text-[17px] leading-[1.55]">
            When Anthropic swapped one internal signal inside Claude, it called a Spanish passage &ldquo;French&rdquo;&mdash;while still writing fluent Spanish. Researchers noticed the split resembles a brain&rsquo;s conscious workspace, and disagree on what it means.{" "}
            <a
              href={featured.primaryPaperUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-event="source_open"
              onClick={() => track("source_open", { slug: featured.slug, party: "Anthropic (Primary paper)" })}
              className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4 whitespace-nowrap"
            >
              Read Anthropic&rsquo;s July 2026 paper ↗
            </a>
          </p>

          <div className="mt-6 md:mt-7 flex flex-wrap items-center gap-4 md:gap-6 text-sm">
            <a
              href="#readings"
              className="min-h-12 px-6 rounded-full bg-bone text-[#0d0e10] hover:bg-[#a8cefa] hover:text-black inline-flex items-center gap-3 transition-colors font-medium"
            >
              Compare readings
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3V21M5 14L12 21L19 14" />
              </svg>
            </a>
            <button
              ref={shareTriggerRef}
              type="button"
              data-event="share_copy"
              onClick={() => {
                setCopyStatus("");
                setShareOpen(true);
              }}
              className="min-h-11 inline-flex items-center gap-2 text-bone hover:text-[#a8cefa] transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V2M7 7L12 2L17 7M6 10H4V21H20V10H18" />
              </svg>
              Share case
            </button>
          </div>

          <p className="mt-5 text-sm text-[#c2c5cb] leading-relaxed max-w-[490px]">
            Takes no position · Quotes checked word for word against original sources (
            <a href="#method" className="text-[#c9dffa] underline decoration-rule underline-offset-4 hover:text-white">
              how files are checked
            </a>
            )
          </p>
        </div>

        <div className="order-1 md:order-2">
          <RubinsVaseFilm />
        </div>
      </section>

      <section
        id="readings"
        aria-labelledby="readings-heading"
        className="w-full max-w-6xl mx-auto px-6 border-t border-rule py-10 md:py-14 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="readings-heading" className="font-serif text-[clamp(30px,3.1vw,46px)] leading-[1.08] tracking-[-0.03em] text-bone">
            Two readings of the same finding
          </h2>
          <Link
            href={`/cases/${featured.slug}`}
            data-event="case_open"
            onClick={() => track("case_open", { slug: featured.slug, source: "readings_header" })}
            className="text-sm text-[#c9dffa] hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            All {featured.totalReadings} readings
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12H21M14 5L21 12L14 19" />
            </svg>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 my-8 md:my-10">
          {featured.pair.map((r, i) => (
            <figure
              key={r.partyName}
              className={`flex flex-col items-start ${
                i === 0
                  ? "md:pr-10 pb-8 md:pb-0"
                  : "border-t md:border-t-0 md:border-l border-rule pt-8 md:pt-0 md:pl-10"
              }`}
            >
              <figcaption className="flex items-center gap-3.5 text-[15px] leading-snug text-bone">
                <span
                  className={`grid place-items-center font-serif text-lg w-10 h-10 rounded-full border shrink-0 ${
                    r.tone === "ice"
                      ? "border-[#527097] text-[#a8cefa]"
                      : "border-[#8e624d] text-[#ffbb91]"
                  }`}
                >
                  {r.mark}
                </span>
                <span>
                  {r.partyName}
                  <small className="block text-ash text-[13px] mt-0.5">
                    {r.affiliation} · {r.dateLabel}
                  </small>
                </span>
              </figcaption>
              <blockquote className="font-serif text-[clamp(24px,2.2vw,34px)] leading-[1.2] tracking-[-0.02em] text-bone my-5">
                &ldquo;{r.excerpt}&rdquo;
              </blockquote>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                data-event="source_open"
                onClick={() => track("source_open", { slug: featured.slug, party: r.partyName })}
                className="mt-auto text-sm text-[#c9dffa] hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                {r.linkLabel}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 19 19 5M6 5H19V18" />
                </svg>
              </a>
            </figure>
          ))}
        </div>

        <div className="border-t border-rule pt-7 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="text-[11px] tracking-[0.14em] uppercase text-ash">What could narrow it down</div>
            <p className="font-serif text-2xl leading-[1.24] max-w-[680px] mt-3 text-bone">
              Three tests could separate one shared workspace from separate shortcuts: whether new items crowd out older ones, whether signals switch on abruptly instead of blending smoothly, and whether they share one stream.
            </p>
          </div>
          <Link
            href={`/cases/${featured.slug}`}
            onClick={() => track("case_open", { slug: featured.slug, source: "settle_cta" })}
            className="min-h-12 px-6 rounded-full border border-[#555960] hover:border-[#a8cefa] text-sm text-bone hover:text-[#a8cefa] inline-flex items-center gap-3 self-start md:self-center shrink-0 transition-colors"
          >
            Interactive demo &amp; full case
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12H21M14 5L21 12L14 19" />
            </svg>
          </Link>
        </div>
        <p className="mt-2 text-base text-bone/85 max-w-[680px]">
          Even if all three passed, they would show how Claude routes information&mdash;not whether Claude feels anything. That question remains open.
        </p>
      </section>

      <section
        id="archive"
        aria-labelledby="archive-heading"
        className="w-full max-w-6xl mx-auto px-6 border-t border-rule py-10 md:py-14 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <h2 id="archive-heading" className="font-serif text-[clamp(30px,3.1vw,46px)] leading-[1.08] tracking-[-0.03em] text-bone">
            The case files
          </h2>
          <span className="text-[11px] tracking-[0.14em] uppercase text-ash" aria-live="polite">
            {matches.length} {matches.length === 1 ? "record" : "records"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Record type" className="flex flex-wrap gap-2">
            {(
              [
                ["case-file", `Cases ${fullCount}`],
                ["mention", `Mentions ${mentionCount}`],
                ["all", `All ${records.length}`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={tier === value}
                onClick={() => {
                  setTier(value);
                  setLimit(7);
                }}
                className={`min-h-11 px-4 rounded-full border text-sm transition-colors ${
                  tier === value
                    ? "bg-bone text-[#0d0e10] border-bone font-medium"
                    : "border-rule text-bone hover:border-[#a8cefa] hover:text-[#a8cefa]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2.5 min-h-11 px-4 rounded-full border border-rule focus-within:border-[#a8cefa] w-full sm:w-[330px]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="text-ash shrink-0" aria-hidden="true">
              <path d="M20 20L15 15M17 10.5A6.5 6.5 0 1 1 4 10.5A6.5 6.5 0 1 1 17 10.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(7);
              }}
              aria-label="Search the archive"
              placeholder="Search models, people, quotes"
              className="w-full bg-transparent text-sm text-bone placeholder:text-ash focus:outline-none py-2"
            />
          </label>
        </div>

        <p className="text-sm text-ash mt-4 mb-6">
          Full cases pair a first-hand lab account with at least two competing named readings. Mentions are notable events missing one of those two requirements&mdash;open any entry to see which.
        </p>

        {matches.length === 0 ? (
          <p className="py-6 text-ash border-t border-rule">
            No records match.{" "}
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTier("all");
                setLimit(7);
              }}
              className="underline text-bone hover:text-[#a8cefa]"
            >
              Clear filters
            </button>
          </p>
        ) : (
          <ul className="divide-y divide-rule border-t border-rule">
            {matches.slice(0, limit).map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/cases/${c.slug}`}
                  onClick={() => track("case_open", { slug: c.slug, source: "archive_row" })}
                  className="group grid grid-cols-[1fr_auto_18px] md:grid-cols-[135px_1fr_130px_20px] items-center gap-x-3 gap-y-1.5 md:gap-5 py-5 hover:text-[#a8cefa] transition-colors"
                >
                  <time dateTime={c.dateStart} className="text-[11px] tracking-[0.08em] uppercase text-ash">
                    {shortDate(c.dateStart)}
                  </time>
                  <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto font-serif text-[clamp(21px,2vw,28px)] leading-[1.16] tracking-[-0.02em] text-bone group-hover:text-[#a8cefa] transition-colors">
                    {c.title}
                  </span>
                  <span
                    className={`col-start-2 col-end-4 row-start-1 md:col-auto md:row-auto text-right text-[11px] tracking-[0.08em] uppercase ${
                      c.tier === "mention" ? "text-mention" : "text-ash"
                    }`}
                  >
                    {c.tier === "mention" ? "Mention" : `${c.readingsCount} readings`}
                  </span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="col-start-3 row-start-2 md:col-auto md:row-auto text-ash group-hover:text-[#a8cefa]"
                    aria-hidden="true"
                  >
                    <path d="M3 12H21M14 5L21 12L14 19" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {matches.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((n) => n + 10)}
            className="mt-6 min-h-12 px-6 rounded-full border border-[#555960] hover:border-[#a8cefa] text-sm text-bone hover:text-[#a8cefa] inline-flex items-center gap-2.5 transition-colors"
          >
            Show more
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12H20M12 4V20" />
            </svg>
          </button>
        )}
      </section>

      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeShare();
          }}
        >
          <div className="w-full max-w-[480px] rounded-2xl bg-[#111419] border border-[#393d44] text-bone overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-rule">
              <h2 id="share-heading" className="font-serif text-2xl">
                Share this case
              </h2>
              <button
                ref={closeShareRef}
                type="button"
                aria-label="Close sharing"
                onClick={closeShare}
                className="w-9 h-9 rounded-full border border-[#454850] hover:bg-[#30343a] flex items-center justify-center"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 5L19 19M19 5L5 19" />
                </svg>
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-[#c5c7cc]">{featured.title}</p>
              <label className="block text-sm text-ash my-5">
                Published link
                <input
                  ref={permalinkRef}
                  readOnly
                  value={shareUrl}
                  onClick={(e) => e.currentTarget.select()}
                  className="mt-1.5 w-full bg-transparent border-b border-rule py-1.5 text-base text-bone focus:outline-none focus:border-[#a8cefa]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-11 px-5 rounded-full bg-bone text-[#0d0e10] hover:bg-[#a8cefa] text-sm font-medium transition-colors"
                >
                  Copy link
                </button>
                <a
                  href={`/cards/${featured.slug}.png`}
                  download="claude-inner-life-case-card.png"
                  onClick={() => track("share_copy", { slug: featured.slug, method: "card_png" })}
                  className="min-h-11 px-5 rounded-full border border-[#555960] hover:border-[#a8cefa] text-sm text-bone hover:text-[#a8cefa] inline-flex items-center gap-2 transition-colors"
                >
                  Save share card
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3V21M5 14L12 21L19 14" />
                  </svg>
                </a>
              </div>
              <p role="status" aria-live="polite" className="text-sm text-[#a8cefa] mt-3 min-h-5">
                {copyStatus}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
