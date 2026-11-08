import { expect, test, type Page } from "@playwright/test";
import { openNewYork, showPlaces } from "./helpers";

test.describe.configure({ mode: "serial" });

async function showBudget(page: Page) {
  const nav = page.getByRole("navigation", { name: "Sections" });
  if (await nav.isVisible()) await nav.getByRole("button", { name: "Budget" }).click();
  else await page.getByRole("tab", { name: "Budget" }).click();
}

async function setField(page: Page, label: string, value: string) {
  const f = page.getByLabel(label, { exact: true });
  await f.fill(value);
  await f.press("Enter");
}

test.describe("budget", () => {
  test("shows the seed budget and the unpriced places", async ({ page }) => {
    await openNewYork(page);
    await showBudget(page);
    await expect(page.getByTestId("budget-total")).toHaveText("€4,706");
    await expect(page.getByText("€4,705.78")).toBeVisible();
    await expect(page.getByTestId("budget-each")).toHaveText("€2,353");
    await expect(page.getByText("€2,352.89")).toBeVisible();
    const table = page.getByTestId("budget-table");
    await expect(table).toContainText("Meals, per person per day (16 person-days)");
    await expect(table).toContainText("$70 × 16");
    await expect(table).toContainText("£25 × 2");
    await expect(table).toContainText("Buffer (10%)");
    await expect(page.getByTestId("unpriced")).toHaveText(
      "No price yet for: TKTS Broadway tickets, Hudson Yards and Edge, Jazz bar in the West Village, Brooklyn thrift and vintage, Chinatown dumplings. They are not in the total. Type a price on the card to include them.",
    );
  });

  test("rates and meals per day change the total and are saved", async ({ page }) => {
    await openNewYork(page);
    await showBudget(page);
    // Meals 80 instead of 70: +10 x 16 x 0.9 x 1.1 = +158.40 -> 4,864.18
    await setField(page, "Meals $ per person per day", "80");
    await expect(page.getByTestId("budget-total")).toHaveText("€4,864");
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,864");
    await expect(page.getByTestId("budget-table")).toContainText("$80 × 16");
    // GBP 1.30: +0.11 x 50 x 1.1 = +6.05 -> 4,870.23
    await setField(page, "GBP to EUR", "1.3");
    await expect(page.getByText("€4,870.23")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await showBudget(page);
    await expect(page.getByText("€4,870.23")).toBeVisible();
    await expect(page.getByLabel("GBP to EUR", { exact: true })).toHaveValue("1.3");

    await setField(page, "Meals $ per person per day", "70");
    await setField(page, "GBP to EUR", "1.19");
    await expect(page.getByText("€4,705.78")).toBeVisible();
    // Out-of-range values are ignored.
    await setField(page, "USD to EUR", "0");
    await expect(page.getByLabel("USD to EUR", { exact: true })).toHaveValue("0.9");
    await page.waitForLoadState("networkidle");
  });

  test("a price typed on a card updates the day cost and the budget", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const price = page.getByLabel("Price per person in dollars for Hudson Yards and Edge");
    await price.fill("40");
    await price.press("Enter");
    await showBudget(page);
    // 40 x 2 x 0.9 x 1.1 = 79.20 more
    await expect(page.getByText("€4,784.98")).toBeVisible();
    await expect(page.getByTestId("unpriced")).not.toContainText("Hudson Yards");
    await expect(page.getByTestId("budget-table")).toContainText("Hudson Yards and Edge (Thu 11)");

    const nav = page.getByRole("navigation", { name: "Sections" });
    if (await nav.isVisible()) await nav.getByRole("button", { name: "Days & map" }).click();
    else await page.getByRole("tab", { name: "Days & map" }).click();
    await page
      .getByRole("tablist", { name: "Days" })
      .getByRole("tab", { name: /^Thu 11/ })
      .click();
    await expect(page.getByTestId("day-summary")).toContainText("$40 per person + 1 unpriced");

    await showPlaces(page);
    await price.fill("");
    await price.press("Enter");
    await expect(page.getByTestId("hdr-total")).toHaveText("€4,706");
    await page.waitForLoadState("networkidle");
  });
});
