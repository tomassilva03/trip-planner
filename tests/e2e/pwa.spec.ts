import { expect, test } from "@playwright/test";
import { card, openNewYork, showPlaces } from "./helpers";

test.describe("PWA and offline", () => {
  test("manifest and icons are public", async ({ request }) => {
    const m = await request.get("/manifest.webmanifest");
    expect(m.status()).toBe(200);
    const json = await m.json();
    expect(json.display).toBe("standalone");
    expect(json.icons.length).toBeGreaterThan(0);
    const icon = await request.get("/icons/192");
    expect(icon.status()).toBe(200);
    expect(icon.headers()["content-type"]).toContain("image/png");
    const sw = await request.get("/sw.js");
    expect(sw.status()).toBe(200);
    expect(sw.headers()["content-type"]).toContain("javascript");
  });

  test("a trip opened online still opens offline, read only", async ({ page, context }) => {
    await openNewYork(page);
    const url = page.url();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Load the page once under the service worker so it is cached.
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    await context.setOffline(true);
    try {
      await page.goto(url);
      await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
      await expect(page.getByText("Offline, read only.")).toBeVisible();
      await expect(page.getByTestId("hdr-total")).toHaveText("€4,706");
      await showPlaces(page);
      await card(page, "The Met")
        .getByRole("button", { name: /^Tomás vote/ })
        .click();
      await expect(
        page.getByText("You are offline, so the plan is read only for now."),
      ).toBeVisible();
      await expect(
        card(page, "The Met").getByRole("button", { name: "Tomás vote for The Met: none" }),
      ).toBeVisible();

      // A page never opened online shows the offline page.
      await page.goto("/trips/00000000-0000-0000-0000-000000000000");
      await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });
});
