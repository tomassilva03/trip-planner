import { describe, expect, it } from "vitest";
import { bboxOf, MAX_OFFLINE_TILES, tilesFor } from "@/lib/offline-map";

describe("offline map tiles", () => {
  it("covers the trip area", () => {
    const b = bboxOf([
      [40.7587, -73.9825],
      [40.7033, -74.017],
      [40.7813, -73.974],
    ])!;
    expect(b.west).toBeCloseTo(-74.027, 3);
    const z11 = tilesFor(b, 11, 11);
    expect(z11.length).toBeGreaterThan(0);
    expect(z11.every(([z]) => z === 11)).toBe(true);
    // Zoom 11 to 14 for Manhattan stays well under the cap.
    expect(tilesFor(b, 11, 14).length).toBeLessThan(MAX_OFFLINE_TILES);
  });
  it("returns null without points", () => {
    expect(bboxOf([])).toBeNull();
  });
});
