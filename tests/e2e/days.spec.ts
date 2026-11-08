import { expect, test, type Page } from "@playwright/test";
import { card, openNewYork, showPlaces, saved } from "./helpers";

test.describe.configure({ mode: "serial" });

async function showDays(page: Page) {
  const nav = page.getByRole("navigation", { name: "Sections" });
  if (await nav.isVisible()) await nav.getByRole("button", { name: "Days & map" }).click();
  else await page.getByRole("tab", { name: "Days & map" }).click();
}
const dayTab = (page: Page, label: string) =>
  page.getByRole("tablist", { name: "Days" }).getByRole("tab", { name: new RegExp(`^${label}`) });
const stopNames = (page: Page) => page.getByTestId("stop").locator("div.text-sm").allTextContents();
const mapReady = (page: Page) =>
  expect(page.getByTestId("day-map")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });

test.describe("days and map", () => {
  test("day tabs, summary, map and Google Maps link", async ({ page }) => {
    await openNewYork(page);
    await showDays(page);
    await expect(dayTab(page, "Sun 7")).toContainText("5 stops");
    await dayTab(page, "Sun 7").click();
    await expect(page.getByTestId("day-summary")).toContainText("5 stops");
    await expect(page.getByTestId("day-summary")).toContainText("$45 per person");
    await expect(page.getByText("Positions are approximate.")).toBeVisible();
    await mapReady(page);
    await expect(page.locator(".map-pin")).toHaveCount(6); // hotel + 5 stops
    const link = page.getByRole("link", { name: /Open this day in Google Maps/ });
    await expect(link).toHaveAttribute("href", /travelmode=walking/);

    // Mon 8 goes downtown: long legs, transit and the "subway likely" tag.
    await dayTab(page, "Mon 8").click();
    await expect(link).toHaveAttribute("href", /travelmode=transit/);
    await expect(page.locator(".map-leg-tag").first()).toHaveText("subway likely");
    await expect(page.getByTestId("day-summary")).toContainText("by subway");
  });

  test("off-map places are listed but not drawn", async ({ page }) => {
    await openNewYork(page);
    await showDays(page);
    await dayTab(page, "Tue 9").click();
    await expect(page.getByTestId("stop")).toContainText("Hunter Mountain ski day");
    await expect(page.getByTestId("stop")).toContainText("Off the map");
    await mapReady(page);
    await expect(page.locator(".map-pin")).toHaveCount(1); // just the hotel
  });

  test("a game on the ski day shows the clash warning", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    await card(page, "Knicks vs Charlotte Hornets")
      .getByRole("button", { name: "Add to Tue 9" })
      .click();
    await showDays(page);
    await expect(dayTab(page, "Tue 9")).toHaveAttribute("aria-selected", "true");
    const warn = page.getByRole("note");
    await expect(warn).toContainText(
      "Knicks vs Charlotte Hornets is on the same day as Hunter Mountain ski day",
    );
    await expect(warn).toContainText("Wed 10 Feb");
    await mapReady(page);
    await expect(page.locator(".map-pin")).toHaveCount(2);
    await page
      .getByRole("button", { name: "Remove Knicks vs Charlotte Hornets from the day" })
      .click();
    await expect(warn).toHaveCount(0);
    await expect(page.locator(".map-pin")).toHaveCount(1);
    await saved(page);
  });

  test("move up, move down and remove redraw and persist", async ({ page }) => {
    await openNewYork(page);
    await showDays(page);
    await dayTab(page, "Sun 7").click();
    expect(await stopNames(page)).toEqual([
      "Top of the Rock",
      "New York Public Library",
      "St. Patrick’s Cathedral",
      "5th Avenue",
      "Central Park",
    ]);
    await page.getByRole("button", { name: "Move Central Park earlier" }).click();
    await page.getByRole("button", { name: "Move Top of the Rock later" }).click();
    expect(await stopNames(page)).toEqual([
      "New York Public Library",
      "Top of the Rock",
      "St. Patrick’s Cathedral",
      "Central Park",
      "5th Avenue",
    ]);
    const link = page.getByRole("link", { name: /Open this day in Google Maps/ });
    await expect(link).toHaveAttribute("href", /destination=5th\+Avenue\+New\+York/);
    await saved(page);
    await page.reload();
    await showDays(page);
    await dayTab(page, "Sun 7").click();
    expect((await stopNames(page))[0]).toBe("New York Public Library");

    // Put it back.
    await page.getByRole("button", { name: "Move Top of the Rock earlier" }).click();
    await page.getByRole("button", { name: "Move 5th Avenue earlier" }).click();
    expect(await stopNames(page)).toEqual([
      "Top of the Rock",
      "New York Public Library",
      "St. Patrick’s Cathedral",
      "5th Avenue",
      "Central Park",
    ]);
    await page.getByRole("button", { name: "Remove Central Park from the day" }).click();
    await expect(dayTab(page, "Sun 7")).toContainText("4 stops");
    await expect(page.getByTestId("day-summary")).toContainText("4 stops");
    await showPlaces(page);
    await card(page, "Central Park").getByRole("button", { name: "Add to Sun 7" }).click();
    await saved(page);
  });

  test("drag and drop reorders stops", async ({ page }, info) => {
    test.skip(
      info.project.name === "mobile",
      "Pointer drag runs on desktop; phones use the arrows",
    );
    await openNewYork(page);
    await showDays(page);
    await dayTab(page, "Mon 8").click();
    const handle = page.getByRole("button", { name: "Drag Brooklyn Bridge walk to reorder" });
    const target = page.getByRole("button", {
      name: "Drag Statue of Liberty and Ellis Island ferry to reorder",
    });
    await handle.scrollIntoViewIfNeeded();
    const a = (await handle.boundingBox())!;
    const b = (await target.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2, a.y - 10, { steps: 5 });
    await page.mouse.move(b.x + b.width / 2, b.y - b.height, { steps: 12 });
    await page.mouse.up();
    await expect
      .poll(() => stopNames(page))
      .toEqual([
        "Brooklyn Bridge walk",
        "Statue of Liberty and Ellis Island ferry",
        "9/11 Memorial and Financial District",
      ]);
    await page.getByRole("button", { name: "Move Brooklyn Bridge walk later" }).click();
    await page.getByRole("button", { name: "Move Brooklyn Bridge walk later" }).click();
    await saved(page);
  });

  test("a stop moves to another day from Days & map, and places are added there", async ({
    page,
  }) => {
    await openNewYork(page);
    await showDays(page);
    await dayTab(page, "Sun 7").click();
    await expect(dayTab(page, "Sun 7")).toContainText("5 stops");

    // Move the last stop to Monday: the view stays on Sunday.
    await page.getByLabel("Move Central Park to another day").selectOption({ label: "Mon 8 Feb" });
    await expect(dayTab(page, "Sun 7")).toContainText("4 stops");
    await expect(dayTab(page, "Mon 8")).toContainText("4 stops");
    await expect(page.getByTestId("day-summary")).toContainText("Sun 7 Feb");
    await saved(page);

    // And back, to the end of Sunday where it was.
    await dayTab(page, "Mon 8").click();
    await page.getByLabel("Move Central Park to another day").selectOption({ label: "Sun 7 Feb" });
    await expect(dayTab(page, "Sun 7")).toContainText("5 stops");
    await saved(page);

    // Add a place from the day itself, then take it off again.
    await dayTab(page, "Sun 7").click();
    await page.getByRole("button", { name: "Add a place to this day" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Search places").fill("The Met");
    await dialog.getByRole("button", { name: "Add The Met to Sun 7 Feb" }).click();
    await expect(dayTab(page, "Sun 7")).toContainText("6 stops");
    await dialog.getByRole("button", { name: "Remove The Met from Sun 7 Feb" }).click();
    await expect(dayTab(page, "Sun 7")).toContainText("5 stops");
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toBeHidden();
    await saved(page);
  });
});
