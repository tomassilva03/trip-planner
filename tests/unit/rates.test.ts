import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/rates/route";
import { rateDateText, ratesFromEcb } from "@/lib/rates";

const ECB = { amount: 1, base: "EUR", date: "2026-11-06", rates: { GBP: 0.83415, USD: 1.1165 } };

describe("rates", () => {
  it("turns ECB dollars and pounds per euro into euros per dollar and per pound", () => {
    expect(ratesFromEcb(ECB)).toEqual({
      usd_to_eur: 0.8957,
      gbp_to_eur: 1.1988,
      date: "2026-11-06",
    });
  });

  it("refuses anything that is not the expected answer", () => {
    expect(ratesFromEcb(null)).toBeNull();
    expect(ratesFromEcb({ ...ECB, base: "USD" })).toBeNull();
    expect(ratesFromEcb({ ...ECB, rates: { USD: 1.1 } })).toBeNull();
    expect(ratesFromEcb({ ...ECB, rates: { USD: 0, GBP: 0.8 } })).toBeNull();
    expect(ratesFromEcb({ ...ECB, date: "6 Nov" })).toBeNull();
    // Outside what the trip settings accept (more than 10 euros a dollar).
    expect(ratesFromEcb({ ...ECB, rates: { USD: 0.05, GBP: 0.8 } })).toBeNull();
  });

  it("writes the date in en-GB", () => {
    expect(rateDateText("2026-11-06")).toBe("6 Nov 2026");
  });
});

describe("GET /api/rates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("answers with the rates", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(ECB)),
    );
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      usd_to_eur: 0.8957,
      gbp_to_eur: 1.1988,
      date: "2026-11-06",
    });
  });

  it("says so when the rate service fails or is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 503 })),
    );
    expect((await GET()).status).toBe(502);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const res = await GET();
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/Type the rates in instead/);
  });
});
