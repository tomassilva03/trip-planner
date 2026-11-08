/** Matching rules for scripts/fetch-photos.ts (pure, unit tested). */

const FREE = /^(cc[ -]?(by|zero|0)|cc-by|public domain|pd\b|pd-|gfdl|cc0|attribution)/i;
const STOP = new Set(["the", "and", "of", "in", "at", "a", "an", "vs", "to", "on", "for"]);

/** True for Creative Commons, public domain and GFDL licences; false for fair use. */
export function isFreeLicense(license: string, nonFreeFlag = false): boolean {
  if (nonFreeFlag || /fair use|non-free/i.test(license)) return false;
  return FREE.test(license.trim());
}

export function words(s: string, extraStop: string[] = []): string[] {
  const stop = new Set([...STOP, ...extraStop]);
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w));
}

/**
 * How well an article or file title matches a place name: the share of the name's words
 * found in the title, minus a little for each extra title word. City words are ignored,
 * and short words match prefixes ("Met" ~ "Metropolitan").
 */
export function similarity(name: string, title: string, city: string | null = null): number {
  const cityWords = city ? words(city) : [];
  const a = words(name, cityWords);
  const b = words(
    title
      .replace(/\s*\(.*\)$/, "")
      .replace(/^File:/, "")
      .replace(/\.\w+$/, ""),
    cityWords,
  );
  if (!a.length || !b.length) return 0;
  const match = (x: string, y: string) =>
    x === y || (x.length >= 3 && y.length >= 3 && (x.startsWith(y) || y.startsWith(x)));
  const hit = a.filter((w) => b.some((t) => match(w, t))).length;
  const extra = b.filter((t) => !a.some((w) => match(w, t))).length;
  return hit / a.length - 0.15 * extra;
}

export function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Places that are not one spot (no pin and not a day trip) get no photo. */
export const wantsPhoto = (p: { lat: number | null; off_map: boolean }) =>
  p.lat !== null || p.off_map;
