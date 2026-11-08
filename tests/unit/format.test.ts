import { describe, expect, it } from "vitest";
import { eur, eurCents, kmText, money, priceText } from "@/lib/format";

describe("format", () => {
  it("formats euros en-GB", () => {
    expect(eur(4705.78)).toBe("€4,706");
    expect(eurCents(2352.892)).toBe("€2,352.89");
  });
  it("formats other currencies", () => {
    expect(money(40.27, "USD")).toBe("$40.27");
    expect(money(25, "GBP")).toBe("£25");
    expect(money(1234.5, "USD")).toBe("$1,234.5");
  });
  it("formats distances and prices", () => {
    expect(kmText(0.01)).toBe("<0.1 km");
    expect(kmText(2.345)).toBe("2.3 km");
    expect(priceText(null)).toBe("Price not checked");
    expect(priceText(0)).toBe("Free");
    expect(priceText(45)).toBe("$45 per person");
  });
});
