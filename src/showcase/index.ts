"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { HeroProps } from "./types";

// One line per model, keyed by its slug in entries.ts. Each hero loads only when it is shown.
export const HEROES: Record<string, ComponentType<HeroProps>> = {
  "gpt-6-3-astra": dynamic(() => import("./gpt-6-3-astra/Hero")),
  "deepseek-v4-1-flash-1214-studio": dynamic(() => import("./deepseek-v4-1-flash-1214-studio/Hero")),
  "deepseek-v4-1-flash-1214": dynamic(() => import("./deepseek-v4-1-flash-1214/Hero")),
  "glm-5-4": dynamic(() => import("./glm-5-4/Hero")),
  "claude-opus-5-6": dynamic(() => import("./claude-opus-5-6/Hero")),
  "gemini-4-neon": dynamic(() => import("./gemini-4-neon/Hero")),
  "claude-fable-5-2": dynamic(() => import("./claude-fable-5-2/Hero")),
  "gpt-6-1-sol": dynamic(() => import("./gpt-6-1-sol/Hero")),
  "gpt-6-astra": dynamic(() => import("./gpt-6-astra/Hero")),
  "claude-opus-5-5": dynamic(() => import("./claude-opus-5-5/Hero")),
};
