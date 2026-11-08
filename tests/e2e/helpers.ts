import { expect, type Page } from "@playwright/test";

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
