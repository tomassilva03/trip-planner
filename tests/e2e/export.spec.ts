import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { openNewYork } from "./helpers";

test("the trip downloads as a spreadsheet with the itinerary, budget, flights and hotel", async ({
  page,
}) => {
  await openNewYork(page);
  const button = page.getByRole("button", { name: "Download spreadsheet" });
  await expect(button).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(download.suggestedFilename()).toBe("trip-new-york-feb-2027.xlsx");

  const files = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const workbook = strFromU8(files["xl/workbook.xml"]);
  for (const tab of ["Itinerary", "Budget", "Flights and hotel"])
    expect(workbook).toContain(`<sheet name="${tab}"`);
  const itinerary = strFromU8(files["xl/worksheets/sheet1.xml"]);
  expect(itinerary).toContain("Times Square");
  expect(itinerary).toContain("Flight out: OPO 08:30 to EWR 15:40");
  expect(itinerary).toContain("Be at EWR by 20:05");
  expect(strFromU8(files["xl/worksheets/sheet3.xml"])).toContain(
    "Hampton Inn by Hilton New York Times Square",
  );
});
