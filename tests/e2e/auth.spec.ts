import { expect, test } from "@playwright/test";
import { E2E_PASS, E2E_USER, login } from "./helpers";

test.describe("auth", () => {
  test.beforeAll(() => {
    if (!E2E_USER || !E2E_PASS) throw new Error("Set E2E_USERNAME and E2E_PASSWORD in .env.local");
  });

  test("unauthenticated visits redirect to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/trips/anything");
    await expect(page).toHaveURL(/\/login\?next=%2Ftrips%2Fanything$/);
    await expect(page.getByLabel("Username")).toBeVisible();
  });

  test("API routes return 401 without a session", async ({ request }) => {
    const res = await request.get("/api/health", { maxRedirects: 0 });
    expect(res.status()).toBe(401);
  });

  test("wrong password shows an error, unknown user shows the same error", async ({ page }) => {
    await login(page, E2E_USER, "definitely-not-the-password");
    const alert = page.locator("#login-error");
    await expect(alert).toHaveText("Wrong username or password.");
    await expect(page).toHaveURL(/\/login/);
    await login(page, "nobody-here", "definitely-not-the-password");
    await expect(page.locator("#login-error")).toHaveText("Wrong username or password.");
  });

  test("right password lands on / and sign out works", async ({ page, context }) => {
    await login(page);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Trips" })).toBeVisible();

    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
    expect(session).toBeTruthy();
    const days = (session!.expires - Date.now() / 1000) / 86400;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThan(31);

    expect((await page.request.get("/api/health")).status()).toBe(200);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("next parameter returns to the requested page", async ({ page }) => {
    await page.goto("/api-does-not-matter");
    await expect(page).toHaveURL(/next=/);
    await page.getByLabel("Username").fill(E2E_USER);
    await page.getByLabel("Password").fill(E2E_PASS);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/api-does-not-matter$/);
  });
});

test("signing out on one device keeps the other signed in", async ({ browser }) => {
  const a = await browser.newPage();
  const b = await browser.newPage({ storageState: undefined });
  await login(a);
  await expect(a).toHaveURL(/\/$/);
  const other = await browser.newContext();
  const c = await other.newPage();
  await login(c);
  await expect(c).toHaveURL(/\/$/);
  await a.getByRole("button", { name: "Sign out" }).click();
  await expect(a).toHaveURL(/\/login$/);
  await c.reload();
  await expect(c.getByRole("heading", { name: "Trips" })).toBeVisible();
  await Promise.all([a.close(), b.close(), other.close()]);
});
