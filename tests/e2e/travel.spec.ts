import { expect, test, type Page } from "./fixtures";
import { openNewYork, pickDate, saved } from "./helpers";

test.describe.configure({ mode: "serial" });

const show = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name }).click();

test.describe("overview and travel", () => {
  test("the overview opens first, with the flight, the hotel and the days", async ({ page }) => {
    await openNewYork(page);
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav.getByRole("button", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const flight = page.getByTestId("flight");
    await expect(flight).toHaveCount(1);
    await expect(flight).toContainText("OPO");
    await expect(flight).toContainText("EWR");
    await expect(flight).toContainText("08:30");
    await expect(page.getByRole("region", { name: "Hotel" })).toContainText(
      "Hampton Inn by Hilton New York Times Square",
    );
    await expect(page.getByRole("region", { name: "Checklists" })).toContainText("0 of 16 done");

    // A day tile opens that day on the map.
    await page.getByRole("button", { name: /^Wed 10: 5 stops/ }).click();
    await expect(nav.getByRole("button", { name: "Days & map" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("day-summary")).toContainText("Wed 10 Feb");
  });

  test("checklist items can be ticked, added and removed, and are saved", async ({ page }) => {
    await openNewYork(page);
    await show(page, "Travel");
    const before = page.getByTestId("checklist").filter({ hasText: "Before the trip" });
    await expect(before).toContainText("0 of 6 done");
    await before
      .getByRole("checkbox", {
        name: "Apply for the ESTA for both of us, at least 72 hours before",
      })
      .check();
    await expect(before).toContainText("1 of 6 done");

    await before.getByLabel("Add to before the trip").fill("Print the hotel booking");
    await before.getByRole("button", { name: "Add" }).click();
    await expect(before).toContainText("1 of 7 done");
    await saved(page);

    await page.reload();
    const again = page.getByTestId("checklist").filter({ hasText: "Before the trip" });
    await expect(again).toContainText("1 of 7 done");
    await again.getByRole("button", { name: "Remove “Print the hotel booking”" }).click();
    await again
      .getByRole("checkbox", {
        name: "Apply for the ESTA for both of us, at least 72 hours before",
      })
      .uncheck();
    await expect(again).toContainText("0 of 6 done");
    await saved(page);
  });

  test("a flight can be added, edited and deleted", async ({ page }) => {
    await openNewYork(page);
    await show(page, "Travel");
    await expect(page.getByTestId("flight")).toHaveCount(2);
    await page.getByRole("button", { name: "Add flight" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Which flight").selectOption("other");
    await pickDate(page, dialog.getByLabel("Date"), "09/02/2027");
    await dialog.getByLabel("Flight number").fill("B6 101");
    await dialog.getByRole("group", { name: "From" }).getByLabel("Airport code").fill("jfk");
    await dialog.getByLabel("Departs").fill("09:15");
    await dialog.getByRole("group", { name: "To" }).getByLabel("Airport code").fill("BOS");
    await dialog.getByLabel("Arrives", { exact: true }).fill("10:30");
    await dialog.getByRole("button", { name: "Add flight" }).click();
    await expect(page.getByTestId("flight")).toHaveCount(3);
    // Kept in date order, the code in capitals.
    await expect(page.getByTestId("flight").nth(1)).toContainText("JFK");
    await expect(page.getByTestId("flight").nth(1)).toContainText("B6 101");

    await page.getByRole("button", { name: "Edit the flight JFK to BOS" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete flight" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete flight" }).click();
    await expect(page.getByTestId("flight")).toHaveCount(2);
  });

  test("a bad airport code is refused with a clear message", async ({ page }) => {
    await openNewYork(page);
    await show(page, "Travel");
    await page.getByRole("button", { name: "Add flight" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("group", { name: "From" }).getByLabel("Airport code").fill("PO");
    await dialog.getByLabel("Departs").fill("09:15");
    await dialog.getByRole("group", { name: "To" }).getByLabel("Airport code").fill("BOS");
    await dialog.getByLabel("Arrives", { exact: true }).fill("10:30");
    await dialog.getByRole("button", { name: "Add flight" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      "Airport codes have three letters, like OPO or EWR",
    );
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId("flight")).toHaveCount(2);
  });

  test("the first and last days show the way from and to the airport", async ({ page }) => {
    await openNewYork(page);
    await show(page, "Days & map");
    const tab = (label: string) =>
      page
        .getByRole("tablist", { name: "Days" })
        .getByRole("tab", { name: new RegExp(`^${label}`) });

    await tab("Sat 6").click();
    const arrive = page.getByTestId("transfer");
    await expect(arrive).toHaveCount(1);
    await expect(arrive).toContainText("Arriving at EWR");
    await expect(arrive).toContainText("lands at 15:40");
    await expect(
      arrive.getByRole("link", { name: "Directions from EWR to the hotel" }),
    ).toHaveAttribute("href", /travelmode=transit/);
    await expect(arrive).toContainText("AirTrain and NJ Transit from Newark to Penn Station");

    await tab("Sun 7").click();
    await expect(page.getByTestId("transfer")).toHaveCount(0);

    await tab("Sat 13").click();
    const leave = page.getByTestId("transfer");
    await expect(leave).toContainText("Going to EWR");
    await expect(leave).toContainText("be at the airport by 20:05");
    await expect(leave).toContainText("Check out by 11:00 and leave the bags at the hotel");
  });
});
