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
  const [show, setShow] = useState(false);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("v");
    if (wanted && SHOWCASE.some((e) => e.slug === wanted)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(true);
    }
  }, []);

  if (!show) return null;
  return <Showcase events={events} since={since} now={now} />;
}
