import { describe, expect, it } from "vitest";
import { editorOnlyRedirect, isPublicPath, isViewer, safeNext, usernameToEmail } from "@/lib/auth";
import { SESSION_MAX_AGE_S, capCookie, sessionTooOld } from "@/lib/supabase/config";

describe("usernameToEmail", () => {
  it("builds the Supabase email from the username", () => {
    expect(usernameToEmail("Tomas", "planner.local")).toBe("tomas@planner.local");
    expect(usernameToEmail("  ines.s ", "x.test")).toBe("ines.s@x.test");
    expect(usernameToEmail("Viagens@planner.local", "planner.local")).toBe("viagens@planner.local");
    expect(usernameToEmail("viagens@other.com", "planner.local")).toBeNull();
  });
  it("rejects anything that is not a plain username", () => {
    for (const bad of ["", "a b", "a@b.com", "../x", "-x", "x".repeat(65)]) {
      expect(usernameToEmail(bad, "planner.local")).toBeNull();
    }
  });
});

describe("safeNext", () => {
  it("allows same-site paths only", () => {
    expect(safeNext("/trips/1")).toBe("/trips/1");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext(String.raw`/\evil.example`)).toBe("/");
    expect(safeNext("/login")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});

describe("isPublicPath", () => {
  it("keeps everything but the login page private", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/trips/abc")).toBe(false);
    expect(isPublicPath("/api/health")).toBe(false);
    expect(isPublicPath("/api/keepalive")).toBe(true);
  });
});

describe("session lifetime", () => {
  it("caps the cookie at 30 days", () => {
    expect(capCookie({ maxAge: 400 * 86400 }).maxAge).toBe(SESSION_MAX_AGE_S);
    expect(capCookie({ maxAge: 0 }).maxAge).toBe(0);
    expect(capCookie({}).maxAge).toBe(SESSION_MAX_AGE_S);
  });
  it("expires sessions 30 days after sign-in, even after refreshes", () => {
    const now = 2_000_000_000;
    const at = (daysAgo: number) => ({
      amr: [{ method: "password", timestamp: now - daysAgo * 86400 }],
    });
    expect(sessionTooOld(at(29), now)).toBe(false);
    expect(sessionTooOld(at(31), now)).toBe(true);
    expect(sessionTooOld({}, now)).toBe(false);
  });
});

describe("view-only logins", () => {
  it("reads the viewer role from app_metadata only", () => {
    expect(isViewer({ app_metadata: { role: "viewer" } })).toBe(true);
    expect(isViewer({ app_metadata: { role: "editor" } })).toBe(false);
    expect(isViewer({ app_metadata: {} })).toBe(false);
    expect(isViewer({})).toBe(false);
    expect(isViewer(null)).toBe(false);
    // user_metadata can be changed by the user, so it must not count.
    expect(isViewer({ user_metadata: { role: "viewer" } } as { app_metadata?: unknown })).toBe(
      false,
    );
  });
  it("keeps viewers out of the pages that only change things", () => {
    expect(editorOnlyRedirect("/trips/new")).toBe("/");
    expect(editorOnlyRedirect("/trips/abc/settings")).toBe("/trips/abc");
    expect(editorOnlyRedirect("/trips/abc/settings/")).toBe("/trips/abc");
    expect(editorOnlyRedirect("/trips/abc")).toBeNull();
    expect(editorOnlyRedirect("/")).toBeNull();
  });
});
