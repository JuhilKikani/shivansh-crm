import { describe, expect, it } from "vitest";
import { identityKeys, schemas } from "@/lib/crm/resources";
import { matchesFileType } from "@/lib/crm/file-types";
import { localDate, utcDate } from "@/features/crm-fields";

describe("Phase 2 CRM inputs", () => {
  it("matches normalized identities without using the customer's name", () => {
    const a = schemas.customers.parse({ name: "Sample A", phone: "98765 43210", handle: "@sample" });
    const b = schemas.customers.parse({ name: "Different name", whatsapp: "+91-9876543210", handle: "SAMPLE" });
    expect(identityKeys(a)).toEqual(identityKeys(b));
    expect(identityKeys(schemas.customers.parse({ name: a.name }))).toEqual([]);
  });
  it("keeps prices optional and rejects invalid tiers or hidden fields", () => {
    const input = { name: "Sample product", category: "Hoodies" };
    expect(schemas.products.parse(input).basePrice).toBeUndefined();
    expect(schemas.products.safeParse({ ...input, basePrice: -1 }).success).toBe(false);
    expect(schemas.products.safeParse({ ...input, workspaceId: "foreign" }).success).toBe(false);
    expect(schemas.products.safeParse({ ...input, pricingTiers: [{ quantity: 10, price: 5 }, { quantity: 10, price: 4 }] }).success).toBe(false);
  });
  it("rejects a file disguised as an image or PDF", () => {
    expect(matchesFileType(Buffer.from("<script>"), "image/png")).toBe(false);
    expect(matchesFileType(Buffer.from("%PDF-1.7"), "application/pdf")).toBe(true);
    expect(matchesFileType(Buffer.from("%PDF-1.7"), "image/jpeg")).toBe(false);
  });
  it("round-trips a follow-up date in the configured business time zone", () => {
    const local = "2026-12-06T16:30";
    const utc = utcDate(local, "Asia/Kolkata");
    expect(utc).toEqual("2026-12-06T11:00:00.000Z");
    expect(localDate(utc, "Asia/Kolkata")).toEqual(local);
  });
});
