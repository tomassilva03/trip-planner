/**
 * Finds a freely licensed photo for each place on Wikipedia / Wikimedia Commons, downloads
 * it once (about 800 px wide) and stores it in the private `place-photos` bucket.
 * The app never loads images from Wikimedia at runtime.
 *
 *   npm run photos                  places without a photo, all trips
 *   npm run photos -- --force       look again for every place (replaces photos)
 *   npm run photos -- --trip <id>   one trip only
 *   npm run photos -- --dry-run     report matches without downloading
 *   npm run photos -- --only "Central Park"   (re)fetch places whose name contains this
 *
 * Places with no fixed location (pizza crawl, bagels, comedy club, rooftop bar) are skipped:
 * they keep the category illustration until you upload your own photo.
 *
 * Wikimedia asks API clients to identify themselves: set WIKIMEDIA_CONTACT in .env.local
 * (an email or URL) and it is added to the User-Agent.
 */
import { adminClient } from "./lib/admin";
import { isFreeLicense, similarity, stripHtml, wantsPhoto } from "./lib/photo-match";

const args = process.argv.slice(2);
const force = args.includes("--force");
const dryRun = args.includes("--dry-run");
const tripArg = args.includes("--trip") ? args[args.indexOf("--trip") + 1] : null;
const onlyArg = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;

/**
 * Places whose name is an activity, not a subject with its own article: the Wikipedia
 * article to take the photo from. Tried first, by exact title, without the distance check.
 */
const HINTS: Record<string, string> = {
  "9/11 Memorial and Financial District": "National September 11 Memorial & Museum",
  "Knicks vs Charlotte Hornets": "Madison Square Garden",
  "Rangers vs Islanders": "Madison Square Garden",
  "TKTS Broadway tickets": "TKTS",
  "Chinatown dumplings": "Chinatown, Manhattan",
};

const BUCKET = "place-photos";
const WIDTH = 800;
const UA = `trip-planner/1.0 (private, non-commercial${
  process.env.WIKIMEDIA_CONTACT ? "; " + process.env.WIKIMEDIA_CONTACT : ""
})`;

type Photo = {
  thumbUrl: string;
  mime: string;
  credit: string;
  license: string;
  sourceUrl: string;
  via: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function api(host: string, params: Record<string, string>) {
  const url =
    `https://${host}/w/api.php?` +
    new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params });
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(250); // stay well under the anonymous rate limits
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.status === 429 || res.status >= 500) {
      const retry = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retry) && retry > 0 ? retry * 1000 : 2000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new Error(`${host} ${res.status}`);
    return res.json();
  }
  throw new Error(`${host} kept failing`);
}

/** File details from Commons (or en.wikipedia for local files). Null if not freely licensed. */
async function fileInfo(file: string, via: string): Promise<Photo | null> {
  for (const host of ["commons.wikimedia.org", "en.wikipedia.org"]) {
    const j = await api(host, {
      action: "query",
      titles: `File:${file}`,
      prop: "imageinfo",
      iiprop: "url|extmetadata|mime",
      iiurlwidth: String(WIDTH),
    });
    const page = j.query?.pages?.[0];
    const info = page?.imageinfo?.[0];
    if (!info) continue;
    const meta = info.extmetadata ?? {};
    const license = stripHtml(meta.LicenseShortName?.value ?? "");
    if (!isFreeLicense(license, meta.NonFree?.value === "true")) return null;
    if (!/^image\/(jpeg|png|webp)$/.test(info.mime)) return null;
    return {
      thumbUrl: info.thumburl ?? info.url,
      mime: info.mime === "image/png" && info.thumburl ? "image/png" : info.mime,
      credit: stripHtml(meta.Artist?.value ?? "Unknown author").slice(0, 200) || "Unknown author",
      license,
      sourceUrl: info.descriptionurl,
      via,
    };
  }
  return null;
}

type Article = { file: string; title: string; at: [number, number] | null };

/** Lead image (and coordinates) of a Wikipedia article; no disambiguation pages. */
async function articleImage(title: string): Promise<Article | null> {
  const j = await api("en.wikipedia.org", {
    action: "query",
    titles: title,
    redirects: "1",
    prop: "pageimages|pageprops|coordinates",
    piprop: "name",
    ppprop: "disambiguation",
  });
  const p = j.query?.pages?.[0];
  if (!p || p.missing || p.pageprops?.disambiguation !== undefined || !p.pageimage) return null;
  const c = p.coordinates?.[0];
  return { file: p.pageimage, title: p.title, at: c ? [c.lat, c.lon] : null };
}

function km(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** An article is plausible if it is near the pin (when both have coordinates). */
const near = (a: Article, at: [number, number] | null, maxKm = 1.5) =>
  !at || (a.at !== null && km(a.at, at) <= maxKm);

async function tryArticle(title: string, at: [number, number] | null, strict: boolean) {
  const a = await articleImage(title);
  if (!a) return null;
  // An exact title without coordinates is fine; search hits must be near the pin.
  // Big places (parks) have their article pin far from ours, so exact titles get 5 km.
  if (at && (strict ? !near(a, at) : a.at !== null && !near(a, at, 5))) return null;
  return fileInfo(a.file, `Wikipedia: ${a.title}`);
}

async function findPhoto(
  name: string,
  city: string | null,
  at: [number, number] | null,
): Promise<Photo | null> {
  // 0. A hand-picked article for places named after an activity.
  if (HINTS[name]) {
    const photo = await tryArticle(HINTS[name], null, false);
    if (photo) return photo;
  }
  // 1. An article titled like the place ("Top of the Rock", "MoMA" -> redirect).
  for (const t of [name, city ? `${name} (${city})` : "", city ? `${name}, ${city}` : ""]) {
    if (!t) continue;
    const photo = await tryArticle(t, at, false);
    if (photo) return photo;
  }
  // 2. Articles near the pin whose title matches the name.
  if (at) {
    const g = await api("en.wikipedia.org", {
      action: "query",
      list: "geosearch",
      gscoord: `${at[0]}|${at[1]}`,
      gsradius: "600",
      gslimit: "40",
    });
    const ranked = ((g.query?.geosearch ?? []) as { title: string; dist: number }[])
      .map((h) => ({ ...h, score: similarity(name, h.title, city) }))
      .filter((h) => h.score >= 0.5)
      .sort((a, b) => b.score - a.score || a.dist - b.dist);
    for (const h of ranked.slice(0, 3)) {
      const photo = await tryArticle(h.title, at, true);
      if (photo) return photo;
    }
  }
  // 3. Wikipedia search, best-matching title, near the pin.
  const q = city ? `${name} ${city}` : name;
  const s = await api("en.wikipedia.org", {
    action: "query",
    list: "search",
    srsearch: q,
    srlimit: "6",
  });
  const ranked = ((s.query?.search ?? []) as { title: string }[])
    .map((h) => ({ title: h.title, score: similarity(name, h.title, city) }))
    .filter((h) => h.score >= 0.5)
    .sort((a, b) => b.score - a.score);
  for (const h of ranked.slice(0, 3)) {
    const photo = await tryArticle(h.title, at, true);
    if (photo) return photo;
  }
  // 4. Commons file search.
  const c = await api("commons.wikimedia.org", {
    action: "query",
    list: "search",
    srnamespace: "6",
    srsearch: `${q} filetype:bitmap`,
    srlimit: "5",
  });
  for (const h of (c.query?.search ?? []) as { title: string }[]) {
    if (similarity(name, h.title, city) < 0.6) continue;
    const photo = await fileInfo(h.title.replace(/^File:/, ""), "Commons search");
    if (photo) return photo;
  }
  return null;
}

async function main() {
  const db = adminClient();
  let tripsQ = db.from("trips").select("id, name, city");
  if (tripArg) tripsQ = tripsQ.eq("id", tripArg);
  const { data: trips, error } = await tripsQ;
  if (error) throw error;

  const report: { trip: string; place: string; result: string }[] = [];
  const log = (r: { trip: string; place: string; result: string }) => {
    report.push(r);
    const ok = r.result.startsWith("photo") || r.result.startsWith("would");
    console.log(`${ok ? "✓" : "·"} ${r.place}: ${r.result}`);
  };
  for (const trip of trips ?? []) {
    let q = db
      .from("places")
      .select("id, name, lat, lng, off_map, photo_path")
      .eq("trip_id", trip.id)
      .order("created_at");
    if (onlyArg) q = q.ilike("name", `%${onlyArg}%`);
    else if (!force) q = q.is("photo_path", null);
    const { data: places, error: pErr } = await q;
    if (pErr) throw pErr;

    for (const p of places ?? []) {
      if (!wantsPhoto(p) && !HINTS[p.name]) {
        log({ trip: trip.name, place: p.name, result: "skipped: no fixed location" });
        continue;
      }
      try {
        const at: [number, number] | null =
          p.lat !== null && p.lng !== null ? [p.lat, p.lng] : null;
        const photo = await findPhoto(p.name, trip.city, at);
        if (!photo) {
          log({ trip: trip.name, place: p.name, result: "no free photo found" });
          continue;
        }
        if (dryRun) {
          log({
            trip: trip.name,
            place: p.name,
            result: `would use ${photo.via} (${photo.license})`,
          });
          continue;
        }
        const img = await fetch(photo.thumbUrl, { headers: { "User-Agent": UA } });
        if (!img.ok) throw new Error(`download ${img.status}`);
        const bytes = Buffer.from(await img.arrayBuffer());
        const ext =
          photo.mime === "image/png" ? "png" : photo.mime === "image/webp" ? "webp" : "jpg";
        const path = `${trip.id}/${p.id}.${ext}`;
        const up = await db.storage
          .from(BUCKET)
          .upload(path, bytes, { contentType: photo.mime, upsert: true, cacheControl: "31536000" });
        if (up.error) throw up.error;
        const upd = await db
          .from("places")
          .update({
            photo_path: path,
            photo_credit: photo.credit,
            photo_license: photo.license,
            photo_source_url: photo.sourceUrl,
          })
          .eq("id", p.id);
        if (upd.error) throw upd.error;
        log({
          trip: trip.name,
          place: p.name,
          result: `photo (${Math.round(bytes.length / 1024)} KB, ${photo.license}, ${photo.via})`,
        });
      } catch (e) {
        log({ trip: trip.name, place: p.name, result: `error: ${(e as Error).message}` });
      }
      await sleep(800); // be gentle with the Wikimedia APIs
    }
  }

  const got = report.filter((r) => r.result.startsWith("photo") || r.result.startsWith("would"));
  console.log(`\n${got.length} with a photo, ${report.length - got.length} without.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
