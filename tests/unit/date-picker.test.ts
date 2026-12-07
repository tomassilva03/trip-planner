import { describe, expect, it } from "vitest";
import { parseTyped } from "@/components/date-picker";

describe("parseTyped", () => {
  it("reads day/month/year and ISO dates", () => {
    expect(parseTyped("06/02/2027")?.toString()).toBe("2027-02-06");
    expect(parseTyped(" 6/2/2027 ")?.toString()).toBe("2027-02-06");
    expect(parseTyped("06.02.2027")?.toString()).toBe("2027-02-06");
    expect(parseTyped("2027-02-06")?.toString()).toBe("2027-02-06");
  });

  it("refuses dates that do not exist and other text", () => {
    expect(parseTyped("30/02/2027")).toBeNull();
    expect(parseTyped("29/02/2027")).toBeNull();
    expect(parseTyped("29/02/2028")?.toString()).toBe("2028-02-29");
    expect(parseTyped("12/13/2027")).toBeNull();
    expect(parseTyped("")).toBeNull();
    expect(parseTyped("tomorrow")).toBeNull();
  });
});
