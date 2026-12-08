import { describe, expect, it } from "vitest";
import { canAccess, isDemoMode, membershipSchema, sameOrigin } from "@/lib/auth-policy";
import { leadInput, productInput } from "@/lib/crm/domain";
import { blankLead, blankProduct, mockInbox, mockLeads, sampleConversations, sampleLeads } from "@/lib/crm/mock";
import { mockInstagram, previewProviders } from "@/lib/integrations/mock";

describe("staff boundary", () => {
  it("accepts only active invited roles", () => {
    expect(membershipSchema.safeParse({ status: "active", role: "sales_manager", displayName: "Mira" }).success).toBe(true);
    expect(membershipSchema.safeParse({ status: "inactive", role: "admin", displayName: "Mira" }).success).toBe(false);
    expect(membershipSchema.safeParse({ status: "active", role: "owner", displayName: "Mira" }).success).toBe(false);
  });
  it("gates management and administrative routes separately", () => {
    expect(canAccess("admin", "admin")).toBe(true);
    expect(canAccess("sales_manager", "manager")).toBe(true);
    expect(canAccess("sales_manager", "admin")).toBe(false);
    expect(canAccess("sales_executive", "manager")).toBe(false);
    expect(canAccess("sales_executive", "staff")).toBe(true);
  });
  it("limits demo mode to development without Firebase configuration", () => {
    expect(isDemoMode("development", false)).toBe(true);
    expect(isDemoMode("development", true)).toBe(false);
    expect(isDemoMode("production", false)).toBe(false);
    expect(isDemoMode(undefined, false)).toBe(false);
  });
  it("rejects missing and foreign origins", () => {
    expect(sameOrigin("https://example.test", "https://example.test")).toBe(true);
    expect(sameOrigin(null, "https://example.test")).toBe(false);
    expect(sameOrigin("https://example.test.attacker.test", "https://example.test")).toBe(false);
  });
});

describe("local services", () => {
  it("validates inputs and blocks unsafe catalogue URLs", () => {
    expect(leadInput.safeParse({ ...blankLead, name: "Demo", quantity: "-1" }).success).toBe(false);
    expect(leadInput.safeParse({ ...blankLead, name: "Demo", followUp: "2026-02-30" }).success).toBe(false);
    expect(productInput.safeParse({ ...blankProduct, name: "Example", catalogue: "javascript:alert(1)" }).success).toBe(false);
    expect(productInput.safeParse({ ...blankProduct, name: "Example", catalogue: "https://example.test/" }).success).toBe(true);
  });
  it("deduplicates active sample opportunities without blocking terminal records", () => {
    const active = sampleLeads[0];
    expect(() => mockLeads.save(sampleLeads, active)).toThrow(/active opportunity/);
    expect(mockLeads.save(sampleLeads, { ...active, stage: "Lost" })).toHaveLength(sampleLeads.length + 1);
    expect(mockLeads.save(sampleLeads, { ...active, stage: "Qualified" }, active)[0].stage).toBe("Qualified");
  });
  it("records a reply in a new local thread value", () => {
    const thread = sampleConversations[0];
    expect(mockInbox.recordReply(thread, " ").messages).toHaveLength(thread.messages.length);
    expect(mockInbox.recordReply(thread, "Hello").messages.at(-1)?.text).toBe("Hello");
    expect(thread.messages.at(-1)?.text).not.toBe("Hello");
  });
  it("returns model-specific mock capabilities and offline integration states", () => {
    expect(previewProviders.listModels("OpenAI")[0].thinking).not.toEqual(previewProviders.listModels("Anthropic Claude")[0].thinking);
    expect(previewProviders.checkConnection().code).toBe("SIMULATED");
    expect(previewProviders.preview("Anthropic Claude", "અમને 120 પીસ જોઈએ છે").qualified).toBe(true);
    expect(mockInstagram.getStatus().status).toBe("Not Connected");
  });
});
