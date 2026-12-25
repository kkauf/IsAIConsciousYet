"use client";

import { useSyncExternalStore } from "react";
import type { HeroProps } from "../types";
import { formatDate } from "./copy";
import Film from "./Film";
import Poster from "./Poster";

// The still poster is what the server sends. Once the page is live, readers who
// have not asked for less motion get the scroll-driven film instead.
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(callback: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getSnapshot() {
  return !window.matchMedia(QUERY).matches;
}

function getServerSnapshot() {
  return false;
}

export default function Hero({ model, date }: HeroProps) {
  const live = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const dateLabel = formatDate(date);
  return live ? (
    <Film model={model} dateLabel={dateLabel} />
  ) : (
    <Poster model={model} dateLabel={dateLabel} />
  );
}
