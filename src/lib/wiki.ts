import type { Star } from "./sky/catalog";
import type { ObjectRef } from "./sky/describe";
import type { Messier } from "./sky/messier";

export interface WikiSummary {
  title: string;
  url: string;
  image: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
}

/** Wikipedia article titles to try, best first. */
export function wikiCandidates(
  ref: ObjectRef,
  data: { stars: Map<number, Star>; messier: Map<string, Messier> },
): string[] {
  if (ref.kind === "body") {
    if (ref.id === "Sun" || ref.id === "Moon") return [ref.id];
    return [`${ref.id} (planet)`, ref.id];
  }
  if (ref.kind === "dso") {
    const m = data.messier.get(ref.id);
    const n = ref.id.replace(/^M/, "");
    return [m?.commonName, `Messier ${n}`].filter((x): x is string => !!x);
  }
  const star = data.stars.get(ref.id);
  if (!star?.name) return [];
  return [`${star.name} (star)`, star.name];
}

const TITLE = /^[\p{L}\p{N} .,'()\-–]{1,80}$/u;

/** Only plain article titles go to the proxy. */
export const isValidTitle = (t: string) => TITLE.test(t);

const IMAGE_HOSTS = ["https://upload.wikimedia.org/", "https://thumb.wikimedia.org/"];

interface RawSummary {
  type?: string;
  title?: string;
  thumbnail?: { source?: string; width?: number; height?: number };
  content_urls?: { desktop?: { page?: string } };
}

/** Reduce a Wikipedia REST summary to what the UI needs. Null for disambiguation or malformed pages. */
export function normalizeSummary(raw: unknown): WikiSummary | null {
  const r = raw as RawSummary | null;
  if (!r || r.type !== "standard" || typeof r.title !== "string") return null;
  const url = r.content_urls?.desktop?.page;
  if (typeof url !== "string" || !url.startsWith("https://en.wikipedia.org/")) return null;
  const src = r.thumbnail?.source;
  const image = typeof src === "string" && IMAGE_HOSTS.some((h) => src.startsWith(h)) ? src : null;
  return {
    title: r.title,
    url,
    image,
    imageWidth: image ? (r.thumbnail?.width ?? null) : null,
    imageHeight: image ? (r.thumbnail?.height ?? null) : null,
  };
}
