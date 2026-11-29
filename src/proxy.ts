import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { editorOnlyRedirect, isPublicPath, isViewer } from "@/lib/auth";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  capCookie,
  cookieOptions,
  sessionTooOld,
} from "@/lib/supabase/config";
import { nodeRealtime } from "@/lib/supabase/node-realtime";

/**
 * Runs before every page and API route. Refreshes the Supabase session cookie and
 * sends anyone without a session to /login (API routes get a 401 instead).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions,
    realtime: nodeRealtime,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, capCookie(options)),
        );
      },
    },
  });

  // Keep this call directly after createServerClient: it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  let signedIn = Boolean(data?.claims?.sub);
  if (signedIn && sessionTooOld(data?.claims, Date.now() / 1000)) {
    await supabase.auth.signOut({ scope: "local" });
    signedIn = false;
  }
  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublicPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return copyCookies(response, NextResponse.redirect(url));
  }

  const viewerTo = signedIn && isViewer(data?.claims) ? editorOnlyRedirect(pathname) : null;
  if (viewerTo) {
    const url = request.nextUrl.clone();
    url.pathname = viewerTo;
    url.search = "";
    return copyCookies(response, NextResponse.redirect(url));
  }

  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return copyCookies(response, NextResponse.redirect(url));
  }

  return response;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|vendor/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
