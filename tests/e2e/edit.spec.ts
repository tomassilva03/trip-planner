import { expect, test, type Page } from "./fixtures";
import { card, loginOk, openNewYork, pickDate, showPlaces, saved } from "./helpers";

test.describe.configure({ mode: "serial" });

// A tiny valid JPEG (1x1 px) for the upload test.
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=",
  "base64",
);

async function addPlace(page: Page, name: string, price: string) {
  await showPlaces(page);
  await page.getByRole("button", { name: "Add place" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Category").selectOption("Museums");
  await dialog.getByLabel("Price $ per person").fill(price);
  await dialog.getByLabel("No fixed location").check();
  await dialog.getByRole("button", { name: "Add place" }).click();
}

test.describe("create and edit", () => {
  test("a second trip has its own places, days and budget", async ({ page }, info) => {
    const tripName = `Lisbon test ${info.project.name}`;
    await loginOk(page);
    await page.getByRole("link", { name: "New trip" }).click();
    await page.getByLabel("Name", { exact: true }).fill(tripName);
    await page.getByLabel("City (used for photo and map searches)").fill("Lisbon");
    await pickDate(page, page.getByLabel("First day"), "01/05/2027");
    await pickDate(page, page.getByLabel("Last day"), "03/05/2027");
    await expect(page.getByText("3 days on the plan.")).toBeVisible();
    await page.getByLabel("Traveller 2", { exact: true }).fill("Inês S");
    await page.getByLabel("Hotel name").fill("Test hotel");
    await page.getByLabel("Start from a copy of another trip’s budget items").selectOption({
      label: "New York, Feb 2027",
    });
    await page.getByRole("button", { name: "Create trip" }).click();

    await expect(page.getByRole("heading", { name: tripName })).toBeVisible();
    await expect(page.getByTestId("hdr-count")).toHaveText("0");
    await showPlaces(page);
    await expect(page.getByText("0 of 0 places")).toBeVisible();

    // Add a place, put it on day 1, and check nothing from New York shows up.
    await addPlace(page, "Belém Tower", "10");
    // After adding, the editor reopens so a photo can be added.
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Edit place" })).toBeVisible();
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "tower.jpg",
      mimeType: "image/jpeg",
      buffer: JPEG,
    });
    await expect(dialog.getByRole("img", { name: "Photo of Belém Tower" })).toBeVisible();
    await expect(dialog.getByText("Own photo")).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();

    const tower = card(page, "Belém Tower");
    await expect(tower.locator("img")).toHaveAttribute(
      "src",
      /\/storage\/v1\/object\/sign\/place-photos\//,
    );
    await expect(page.getByText("1 of 1 places")).toBeVisible();
    const days = tower.getByRole("group", { name: "Plan day for Belém Tower" }).getByRole("button");
    await expect(days).toHaveText(["Sat 1", "Sun 2", "Mon 3"]);
    await tower.getByRole("button", { name: "Add to Sat 1" }).click();
    await expect(page.getByTestId("hdr-count")).toHaveText("1");
    await expect(tower.getByRole("button", { name: /^Inês S vote/ })).toBeVisible();

    // Budget: copied NY items (marked as estimates) + the tower, no NY activities.
    const nav = page.getByRole("navigation", { name: "Sections" });
    if (await nav.isVisible()) await nav.getByRole("button", { name: "Budget" }).click();
    else await page.getByRole("tab", { name: "Budget" }).click();
    const table = page.getByTestId("budget-table");
    await expect(table).toContainText("Flights, TAP Porto-Newark return (both)");
    await expect(table).not.toContainText("quoted");
    await expect(table).toContainText("Belém Tower (Sat 1)");
    await expect(table).not.toContainText("Top of the Rock");
    await expect(table).toContainText("(6 person-days)");
    await saved(page);

    // Edit the place: price and fixed date.
    await showPlaces(page);
    await tower.getByRole("button", { name: "Edit" }).click();
    await dialog.getByLabel("Price $ per person").fill("12");
    await dialog
      .getByLabel("Only on one day (events such as a game)")
      .selectOption({ label: "Sun 2 May" });
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(tower).toContainText("$12 per person");
    await expect(tower).toContainText("only on Sun 2 May");
    // The fixed date took it off Sat 1.
    await expect(page.getByTestId("hdr-count")).toHaveText("0");
    await expect(tower.getByRole("button", { name: "Add to Sat 1" })).toBeDisabled();

    // Settings: rename a traveller, add a budget item.
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Trip settings" })).toBeVisible();
    await page.getByLabel("Traveller 2", { exact: true }).fill("Ines");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
    await page.getByRole("button", { name: "Add budget item" }).click();
    const item = page.getByTestId("budget-item").last();
    await item.getByLabel("Item", { exact: true }).fill("Museum pass");
    await item.getByLabel("Price each").fill("30");
    await item.getByLabel("Quantity").fill("2");
    await item.getByLabel("Real quoted price (not an estimate)").check();
    await item.getByRole("button", { name: "Save item" }).click();
    await expect(item.getByText("Saved.")).toBeVisible();

    // The trip list shows both trips, each with its own numbers.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /New York, Feb 2027/ })).toContainText(
      "39 places, 25 on the plan",
    );
    await expect(page.getByRole("link", { name: new RegExp(tripName) })).toContainText(
      "1 places, 0 on the plan",
    );
    await page.getByRole("link", { name: new RegExp(tripName) }).click();
    await expect(page.getByRole("heading", { name: tripName })).toBeVisible();
    await showPlaces(page);
    await expect(
      card(page, "Belém Tower").getByRole("button", { name: /^Ines vote/ }),
    ).toBeVisible();

    // Delete the place (in-page confirmation), then the trip.
    await card(page, "Belém Tower").getByRole("button", { name: "Edit" }).click();
    await dialog.getByRole("button", { name: "Delete place" }).click();
    await expect(dialog.getByRole("heading", { name: "Delete Belém Tower?" })).toBeVisible();
    await dialog.getByRole("button", { name: "Delete place" }).click();
    await expect(page.getByText("0 of 0 places")).toBeVisible();

    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Delete trip…" }).click();
    await page.getByRole("button", { name: "Delete trip", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: new RegExp(tripName) })).toHaveCount(0);
  });

  test("edit a New York place and validate input", async ({ page }) => {
    await openNewYork(page);
    await showPlaces(page);
    const rooftop = card(page, "Rooftop bar");
    await rooftop.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("No fixed location")).toBeChecked();
    await dialog.getByLabel("Name", { exact: true }).fill("");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Give the place a name.");
    await dialog.getByLabel("Name", { exact: true }).fill("Rooftop bar");
    await dialog.getByLabel("Price $ per person").fill("-5");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Price must be a number");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });
});
