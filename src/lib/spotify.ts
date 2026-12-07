/** Spotify links: a playlist or album link from the app or the website, made into its embed. */

const LINK =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album)\/([A-Za-z0-9]{22})(?:[/?#].*)?$/;

/** The small player for a Spotify playlist or album link, or null if it is not one. */
export function spotifyEmbedUrl(link: string | null | undefined): string | null {
  const m = link?.trim().match(LINK);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator` : null;
}
