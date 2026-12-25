import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DATA_LINKS, SITE_URL } from "@/lib/cases/load";
import { SHOWCASE } from "@/showcase/entries";
import Film from "../Film";

export const dynamicParams = false;
export const generateStaticParams = () => SHOWCASE.map((e) => ({ slug: e.slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async ({ params }: Props) => {
  const { slug } = await params;
  return SHOWCASE.find((e) => e.slug === slug);
};

// The card is a still of the film itself, public/films/<slug>.jpg (tools/film-cards.mjs).
export async function generateMetadata(props: Props): Promise<Metadata> {
  const e = await find(props);
  if (!e) return { title: "Not found" };
  const url = `${SITE_URL}/films/${e.slug}`;
  const title = `“${e.title}” by ${e.model}`;
  const description = `${e.about} ${e.model}’s answer to “Is AI conscious yet?”, written and animated in code by the model. Every model gets the same prompt.`;
  const image = { url: `${SITE_URL}/films/${e.slug}.jpg`, width: 1200, height: 630, alt: `A still from “${e.title}”, made in code by ${e.model}` };
  return {
    title: `${title} | Is AI Conscious Yet?`,
    description,
    alternates: { canonical: url, types: DATA_LINKS },
    openGraph: { siteName: "Is AI Conscious Yet?", type: "article", url, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function FilmPage(props: Props) {
  const e = await find(props);
  if (!e) notFound();
  return <Film slug={e.slug} />;
}
