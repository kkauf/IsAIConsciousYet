"use client";

import { useEffect, useState } from "react";
import Showcase from "@/showcase/Showcase";
import { SHOWCASE } from "@/showcase/entries";
import type { RecordEvent } from "@/showcase/types";

export default function ShowcaseOnDemand({
  events,
  since,
  now,
}: {
  events: RecordEvent[];
  since: string;
  now: string;
}) {
  const [slug, setSlug] = useState<string>();

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("v");
    if (wanted && SHOWCASE.some((e) => e.slug === wanted)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSlug(wanted);
    }
  }, []);

  if (!slug) return null;
  return <Showcase slug={slug} events={events} since={since} now={now} />;
}
