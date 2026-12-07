import { expect, type Locator, type Page } from "@playwright/test";

export const E2E_USER = process.env.E2E_USERNAME ?? "";
export const E2E_PASS = process.env.E2E_PASSWORD ?? "";

export async function login(page: Page, username = E2E_USER, password = E2E_PASS) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function loginOk(page: Page) {
  await login(page);
  await expect(page).toHaveURL(/\/$/);
}

export async function openNewYork(page: Page) {
  await loginOk(page);
  await page.getByRole("link", { name: /New York, Feb 2027/ }).click();
  await expect(page.getByRole("heading", { name: "New York, Feb 2027" })).toBeVisible();
}

export const card = (page: Page, name: string) =>
  page.getByTestId("place-card").filter({ has: page.getByRole("heading", { name, exact: true }) });

/** On phones the places grid is its own tab. */
export async function showPlaces(page: Page) {
  const nav = page.getByRole("navigation", { name: "Sections" });
  if (!(await nav.isVisible())) return;
  // Retry: a tap that lands before hydration is lost.
  await expect(async () => {
    await nav.getByRole("button", { name: "Places" }).click();
    await expect(page.getByLabel("Search places")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
}

/** Waits until every change on the trip page has been saved. */
export async function saved(page: Page) {
  await expect(page.locator("[data-saving]")).toHaveAttribute("data-saving", "false");
}

/** Sets a date field (the calendar button): opens it, types the date, presses Enter. */
export async function pickDate(page: Page, trigger: Locator, ddmmyyyy: string) {
  await trigger.click();
  const typed = page.getByLabel("Type the date as DD/MM/YYYY");
  await typed.fill(ddmmyyyy);
  await typed.press("Enter");
  await expect(typed).toBeHidden();
}
