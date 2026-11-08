import { describe, expect, it } from "vitest";
import { isFreeLicense, similarity, stripHtml, wantsPhoto } from "../../scripts/lib/photo-match";

describe("photo matching", () => {
  it("accepts free licences only", () => {
    for (const l of ["CC BY-SA 4.0", "CC BY 2.0", "CC0", "Public domain", "PD-US", "GFDL"]) {
      expect(isFreeLicense(l)).toBe(true);
    }
    expect(isFreeLicense("Fair use")).toBe(false);
    expect(isFreeLicense("CC BY-SA 3.0", true)).toBe(false);
    expect(isFreeLicense("All rights reserved")).toBe(false);
    expect(isFreeLicense("")).toBe(false);
  });

  it("scores titles against place names", () => {
    const city = "New York";
    expect(similarity("Bryant Park", "Bryant Park", city)).toBe(1);
    expect(similarity("The Met", "Metropolitan Museum of Art", city)).toBeLessThan(1);
    expect(similarity("The Met", "Met Gala", city)).toBeLessThan(1);
    expect(similarity("Williamsburg", "Williamsburg, Brooklyn", city)).toBeGreaterThan(0.5);
    expect(similarity("Grand Central Terminal", "New York Groove", city)).toBeLessThan(0.5);
    expect(similarity("Katz’s Deli", "Katz's Delicatessen", city)).toBeGreaterThanOrEqual(0.5);
    expect(similarity("Top of the Rock", "File:Top of the Rock view.jpg", city)).toBeGreaterThan(
      0.5,
    );
  });

  it("cleans credits and skips generic places", () => {
    expect(stripHtml('<a href="x">Jane &amp; Joe</a>  ')).toBe("Jane & Joe");
    expect(wantsPhoto({ lat: null, off_map: false })).toBe(false);
    expect(wantsPhoto({ lat: null, off_map: true })).toBe(true);
    expect(wantsPhoto({ lat: 40.7, off_map: false })).toBe(true);
  });
});
