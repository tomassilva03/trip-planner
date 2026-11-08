import { expect, test } from "@playwright/test";
import { card, openNewYork, showPlaces, saved } from "./helpers";

// Tests share one database, so they run in order and undo their own changes.
test.describe.configure({ mode: "serial" });

test.describe("trip list and places", () => {
  test("trip list shows the seeded trip with its total", async ({ page }) => {
    await openNewYork(page);
    await page.goto("/");
    const row = page.getByRole("link", { name: /New York, Feb 2027/ });
    await expect(row).toContainText("39 places, 25 on the plan");
    await expect(row).toContainText("€4,706");
  });

  test("header totals, filters and category chips", async ({ page }) => {
    await openNewYork(page);
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,706");
    await expect(page.getByTestId("hdr-each")).toHaveText("€2,353");
    await expect(page.getByTestId("hdr-count")).toHaveText("25");
    await showPlaces(page);
    await expect(page.getByText("39 of 39 places")).toBeVisible();

    await page.getByRole("button", { name: /^Museums 3$/ }).click();
    await expect(page.getByText("3 of 39 places")).toBeVisible();
    await page.getByRole("button", { name: /^All 39$/ }).click();

    await page.getByLabel("Search places").fill("skating");
    await expect(page.getByText("2 of 39 places")).toBeVisible();
    await page.getByLabel("Search places").fill("");

    await page.getByLabel("Filter by status").selectOption("on");
    await expect(page.getByText("25 of 39 places")).toBeVisible();
    await page.getByLabel("Filter by status").selectOption("off");
    await expect(page.getByText("14 of 39 places")).toBeVisible();
  });

  test("a game with a fixed date can only go on that day", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const knicks = card(page, "Knicks vs Charlotte Hornets");
    await expect(knicks.getByRole("button", { name: "Add to Tue 9" })).toBeEnabled();
    await expect(knicks.getByRole("button", { name: "Add to Wed 10" })).toBeDisabled();
    await expect(knicks.getByRole("button", { name: "Add to Sat 6" })).toBeDisabled();
  });

  test("day chips add and remove a place, and it survives a reload", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const met = card(page, "The Met");
    await met.getByRole("button", { name: "Add to Mon 8" }).click();
    await expect(met.getByRole("button", { name: "Remove from Mon 8" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("hdr-count")).toHaveText("26");
    await saved(page);
    await page.reload();
    await showPlaces(page);
    await expect(page.getByTestId("hdr-count")).toHaveText("26");
    // Moving to another day keeps one entry; clicking the active day removes it.
    await card(page, "The Met").getByRole("button", { name: "Add to Sun 7" }).click();
    await expect(page.getByTestId("hdr-count")).toHaveText("26");
    await card(page, "The Met").getByRole("button", { name: "Remove from Sun 7" }).click();
    await expect(page.getByTestId("hdr-count")).toHaveText("25");
    await saved(page);
    await page.reload();
    await expect(page.getByTestId("hdr-count")).toHaveText("25");
  });

  test("votes cycle and are saved per traveller", async ({ page, browser }) => {
    await openNewYork(page);
    await showPlaces(page);
    const met = card(page, "The Met");
    await met.getByRole("button", { name: /^Tomás vote/ }).click();
    await expect(met.getByRole("button", { name: "Tomás vote for The Met: Yes" })).toBeVisible();
    await met.getByRole("button", { name: /^Inês vote/ }).click();
    await expect(met.getByText("Both yes")).toBeVisible();
    await saved(page);

    // A second device sees the same votes.
    const other = await browser.newPage();
    await openNewYork(other);
    await showPlaces(other);
    const met2 = card(other, "The Met");
    await expect(met2.getByRole("button", { name: "Tomás vote for The Met: Yes" })).toBeVisible();
    await expect(met2.getByRole("button", { name: "Inês vote for The Met: Yes" })).toBeVisible();
    await other.getByLabel("Filter by status").selectOption("yes");
    await expect(other.getByText("1 of 39 places")).toBeVisible();
    await other.close();

    // Cycle Tomás round to "none": Yes -> Maybe -> No -> none.
    for (const v of ["Maybe", "No", "none"]) {
      await met.getByRole("button", { name: /^Tomás vote/ }).click();
      await expect(met.getByRole("button", { name: `Tomás vote for The Met: ${v}` })).toBeVisible();
    }
    // And Inês back to "none" so the test leaves no votes behind.
    for (const v of ["Maybe", "No", "none"]) {
      await met.getByRole("button", { name: /^Inês vote/ }).click();
      await expect(met.getByRole("button", { name: `Inês vote for The Met: ${v}` })).toBeVisible();
    }
    await saved(page);
  });

  test("typing a price updates the total", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const price = page.getByLabel("Price per person in dollars for TKTS Broadway tickets");
    await price.fill("50");
    await price.press("Enter");
    // 50 x 2 x 0.90 x 1.10 = 99 more: 4,705.78 + 99 = 4,804.78
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,805");
    await saved(page);
    await page.reload();
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,805");
    await showPlaces(page);
    const again = page.getByLabel("Price per person in dollars for TKTS Broadway tickets");
    await expect(again).toHaveValue("50");
    await again.fill("");
    await again.press("Enter");
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,706");
    await saved(page);
  });

  test("the list layout plans places with a day menu, and is remembered", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const layout = page.getByRole("group", { name: "Layout" });
    await layout.getByRole("button", { name: "List" }).click();
    await expect(layout.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("place-row")).toHaveCount(39);
    await expect(page.getByTestId("place-card")).toHaveCount(0);

    const met = page
      .getByTestId("place-row")
      .filter({ has: page.getByRole("heading", { name: "The Met", exact: true }) });
    await met.getByLabel("Day for The Met").selectOption({ label: "Mon 8 Feb" });
    await expect(page.getByTestId("hdr-count")).toHaveText("26");
    await saved(page);

    // Remembered on this device after a reload.
    await page.reload();
    await showPlaces(page);
    await expect(page.getByTestId("place-row")).toHaveCount(39);
    await expect(met.getByLabel("Day for The Met")).toHaveValue("2027-02-08");
    await met.getByLabel("Day for The Met").selectOption("");
    await expect(page.getByTestId("hdr-count")).toHaveText("25");
    await saved(page);

    await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Grid" }).click();
    await expect(page.getByTestId("place-card")).toHaveCount(39);
  });
});
