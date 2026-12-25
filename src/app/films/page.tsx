import type { Metadata } from "next";
import { DATA_LINKS, SITE_URL } from "@/lib/cases/load";
import { SHOWCASE } from "@/showcase/entries";
import Film from "./Film";

const title = "One question, one prompt, every new AI model";
const description = `${SHOWCASE.length} frontier models answered “Is AI conscious yet?” with a film, each written and animated in code by the model itself from the same prompt.`;
const image = { url: `${SITE_URL}/films/${SHOWCASE[0].slug}.jpg`, width: 1200, height: 630, alt: `A still from “${SHOWCASE[0].title}”, made in code by ${SHOWCASE[0].model}` };

// The newest film also has its own page. That one is the address for search; this one always shows the latest.
export const metadata: Metadata = {
  title: "Films by AI models | Is AI Conscious Yet?",
  description,
  alternates: { canonical: `${SITE_URL}/films/${SHOWCASE[0].slug}`, types: DATA_LINKS },
  openGraph: { siteName: "Is AI Conscious Yet?", type: "website", url: `${SITE_URL}/films`, title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function FilmsPage() {
  return <Film />;
}
