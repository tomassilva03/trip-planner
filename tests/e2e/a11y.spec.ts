import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginOk } from "./helpers";

async function scan(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // The map canvas belongs to MapLibre; its controls are checked by hand.
    .exclude(".maplibregl-canvas-container")
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

for (const scheme of ["light", "dark"] as const)
  test.describe(`accessibility (${scheme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
    });

    test("login page", async ({ page }) => {
      await page.goto("/login");
      expect(await scan(page)).toEqual([]);
    });

    test("trip list, places, days, budget and settings", async ({ page }) => {
      // Eight full-page scans: more than the default 30 s on the phone-size run.
      test.slow();
      await loginOk(page);
      expect(await scan(page)).toEqual([]);
      await page.getByRole("link", { name: /New York, Feb 2027/ }).click();
      await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
      const id = page.url().match(/trips\/([0-9a-f-]+)/)![1];
      for (const view of ["overview", "places", "days", "budget", "travel"]) {
        await page.goto(`/trips/${id}?view=${view}`);
        await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
        await page.waitForLoadState("load");
        expect(await scan(page), view).toEqual([]);
      }
      await page.goto(`/trips/${id}/settings`);
      expect(await scan(page)).toEqual([]);
      await page.goto("/trips/new");
      expect(await scan(page)).toEqual([]);
    });
  });

test("accessibility in Portuguese: trip list, overview, places and budget", async ({
  page,
  context,
  baseURL,
}) => {
  await loginOk(page);
  await context.addCookies([{ name: "lang", value: "pt", url: baseURL! }]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Viagens" })).toBeVisible();
  expect(await scan(page)).toEqual([]);
  await page.getByRole("link", { name: /New York, Feb 2027/ }).click();
  await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
  const id = page.url().match(/trips\/([0-9a-f-]+)/)![1];
  for (const view of ["overview", "places", "budget"]) {
    await page.goto(`/trips/${id}?view=${view}`);
    await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
    await page.waitForLoadState("load");
    expect(await scan(page), view).toEqual([]);
  }
});
