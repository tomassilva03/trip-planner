import { test as base } from "@playwright/test";

export * from "@playwright/test";

/** The seed's rates: the trip page fetches today's rates on open and saves them if they differ. */
export const SEED_RATES = { usd_to_eur: 0.9, gbp_to_eur: 1.19, date: "2026-11-06" };

/**
 * Every test answers /api/rates with the seed's rates, so opening a trip changes nothing.
 * A test can add its own page.route for /api/rates: the newest route wins.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route("**/api/rates", (r) => r.fulfill({ json: SEED_RATES }));
    await provide(page);
  },
});
