import { describe, expect, it } from "vitest";
import { nextBusinessDay, utcDate } from "@/lib/crm/business-time";
import { schemas } from "@/lib/crm/resources";

describe("Phase 2.3 domain validation", () => {
  it("finds the next business day across UTC midnight and a daylight-saving transition", () => {
    expect(nextBusinessDay(new Date("2026-12-07T20:00:00.000Z"), "Asia/Kolkata")).toBe("2026-12-08T18:30:00.000Z");
    expect(nextBusinessDay(new Date("2026-03-08T17:00:00.000Z"), "America/New_York")).toBe("2026-03-09T04:00:00.000Z");
    expect(() => utcDate("2026-03-08T02:30", "America/New_York")).toThrow(/unavailable/);
  });

  it("keeps earlier product and settings documents valid and rejects duplicate quantity tiers", () => {
    expect(schemas.settings.parse({ timezone: "Asia/Kolkata" }).providerPreview).toBeUndefined();
    expect(schemas.products.parse({ name: "Sample product", category: "Hoodies" }).variants).toEqual([]);
    expect(schemas.products.safeParse({ name: "Sample product", category: "Hoodies", pricingTiers: [{ quantity: 25, price: 100 }, { quantity: 25, price: 80 }] }).success).toBe(false);
  });

  it("accepts non-secret model preferences and rejects a credential field", () => {
    const route = { provider: "OpenAI", model: "Sample model", thinking: "Provider default", tokens: "250", temperature: "" };
    expect(schemas.settings.safeParse({ providerPreview: { route, tasks: {} } }).success).toBe(true);
    expect(schemas.settings.safeParse({ providerPreview: { route: { ...route, apiKey: "synthetic-marker" }, tasks: {} } }).success).toBe(false);
  });
});
