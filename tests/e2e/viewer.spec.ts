import { expect, test, type Page } from "@playwright/test";
import { card, login, showPlaces } from "./helpers";

const VIEWER = process.env.E2E_VIEWER_USERNAME ?? "";
const VIEWER_PASS = process.env.E2E_VIEWER_PASSWORD ?? "";

/** The view-only login: sees the whole trip, can change nothing. */
test.describe("view-only login", () => {
  test.beforeAll(() => {
    if (!VIEWER || !VIEWER_PASS) {
      throw new Error(
        "Set E2E_VIEWER_USERNAME and E2E_VIEWER_PASSWORD in .env.local, then run " +
          "npm run create-user -- --e2e-viewer",
      );
    }
  });

  async function openAsViewer(page: Page) {
    await login(page, VIEWER, VIEWER_PASS);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "New trip" })).toHaveCount(0);
    await page.getByRole("link", { name: /New York, Feb 2027/ }).click();
    await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
  }

  const section = (page: Page, name: string) =>
    page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name });

  test("sees the trip without edit controls", async ({ page }) => {
    await openAsViewer(page);
    await expect(page.getByTestId("view-only")).toHaveText("View only");
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);

    // Places: votes and planned days are shown, but nothing can be pressed or typed.
    await section(page, "Places").click();
    await showPlaces(page);
    await expect(page.getByRole("button", { name: "Add place" })).toHaveCount(0);
    const moma = card(page, "MoMA");
    await expect(moma).toBeVisible();
    await expect(moma.getByRole("button")).toHaveCount(0);
    await expect(moma.getByRole("spinbutton")).toHaveCount(0);
    await expect(moma.getByRole("img", { name: /Tomás/ })).toBeVisible();

    // Days & map: the stops are listed without drag, move or remove controls.
    await section(page, "Days & map").click();
    await expect(page.getByTestId("stop").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Drag / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add a place to this day" })).toHaveCount(0);

    // Budget: everything is visible; the rates cannot be changed.
    await section(page, "Budget").click();
    await expect(page.getByTestId("budget-total")).toBeVisible();
    await expect(page.getByRole("spinbutton", { name: "USD to EUR" })).toHaveAttribute(
      "readonly",
      "",
    );
    await expect(page.getByRole("button", { name: /today/ })).toHaveCount(0);

    // Travel: flights and checklists without add, edit or tick.
    await section(page, "Travel").click();
    await expect(page.getByRole("button", { name: "Add flight" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Edit the hotel in settings" })).toHaveCount(0);
    const boxes = page.getByTestId("checklist").getByRole("checkbox");
    if (await boxes.count()) await expect(boxes.first()).toBeDisabled();
    await expect(page.getByPlaceholder("Add an item")).toHaveCount(0);
  });

  test("is sent away from the pages that change things", async ({ page }) => {
    await openAsViewer(page);
    const tripUrl = page.url().split("?")[0];
    await page.goto(`${tripUrl}/settings`);
    await expect(page).toHaveURL(new RegExp(`${tripUrl.replace(/[/.]/g, "\$&")}$`));
    await page.goto("/trips/new");
    await expect(page).toHaveURL(/\/$/);
  });
});
