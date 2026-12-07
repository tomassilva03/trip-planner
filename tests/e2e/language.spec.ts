import { readFile } from "node:fs/promises";
import { expect, test } from "./fixtures";
import { strFromU8, unzipSync } from "fflate";
import { E2E_PASS, E2E_USER, loginOk } from "./helpers";

test.describe("languages", () => {
  test("the app switches to Portuguese and remembers it", async ({ page }) => {
    await loginOk(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
    const switcher = page.getByRole("group", { name: "Language" });
    await switcher.getByRole("button", { name: /^PT/ }).click();
    await expect(page.getByRole("heading", { name: "Viagens" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    const row = page.getByRole("link", { name: /New York, Feb 2027/ });
    await expect(row).toContainText("39 lugares, 25 no plano");
    await expect(row).toContainText("4706 €");

    // The trip page, its sections, money and dates follow.
    await row.click();
    const nav = page.getByRole("navigation", { name: "Secções" });
    await expect(nav.getByRole("button", { name: "Resumo" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByText("Sáb 6 a Sáb 13 fev 2027")).toBeVisible();
    await expect(page.getByTestId("hdr-total")).toHaveText("4706 €");
    await nav.getByRole("button", { name: "Lugares" }).click();
    await expect(page.getByText("39 de 39 lugares")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Museus 3$/ })).toBeVisible();
    await nav.getByRole("button", { name: "Orçamento" }).click();
    await expect(page.getByRole("heading", { name: "Orçamento para os dois" })).toBeVisible();
    await expect(page.getByText("4705,78 €")).toBeVisible();

    // The spreadsheet is in Portuguese too.
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Descarregar folha de cálculo" }).click(),
    ]);
    const files = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const workbook = strFromU8(files["xl/workbook.xml"]);
    expect(workbook).toContain('<sheet name="Itinerário"');
    expect(workbook).toContain('<sheet name="Voos e hotel"');

    // A reload keeps the choice; switching back is one tap.
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Viagens" })).toBeVisible();
    await page.getByRole("group", { name: "Idioma" }).getByRole("button", { name: /^EN/ }).click();
    await expect(page.getByRole("heading", { name: "Trips" })).toBeVisible();
  });

  test("a Portuguese browser starts in Portuguese, wrong passwords included", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ locale: "pt-PT" });
    const page = await ctx.newPage();
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Planeador de viagens" })).toBeVisible();
    await page.getByLabel("Nome de utilizador").fill(E2E_USER);
    await page.getByLabel("Palavra-passe").fill(`${E2E_PASS}-wrong`);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator("#login-error")).toHaveText(
      "Nome de utilizador ou palavra-passe errados.",
    );
    await ctx.close();
  });

  test("signing in works after choosing Portuguese on the sign-in page", async ({ browser }) => {
    const ctx = await browser.newContext({ locale: "en-GB" });
    const page = await ctx.newPage();
    await page.goto("/login");
    await page
      .getByRole("group", { name: "Language" })
      .getByRole("button", { name: /^PT/ })
      .click();
    await expect(page.getByRole("heading", { name: "Planeador de viagens" })).toBeVisible();
    await page.getByLabel("Nome de utilizador").fill(E2E_USER);
    await page.getByLabel("Palavra-passe").fill(E2E_PASS);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("heading", { name: "Viagens" })).toBeVisible();
    await ctx.close();
  });

  test("a Portuguese browser can sign in", async ({ browser }) => {
    const ctx = await browser.newContext({ locale: "pt-PT" });
    const page = await ctx.newPage();
    await page.goto("/login");
    await page.getByLabel("Nome de utilizador").fill(E2E_USER);
    await page.getByLabel("Palavra-passe").fill(E2E_PASS);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("heading", { name: "Viagens" })).toBeVisible();
    await ctx.close();
  });
});
