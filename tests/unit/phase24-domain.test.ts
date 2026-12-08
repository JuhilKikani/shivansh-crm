import { expect, it } from "vitest";
import { companyProfile, workspaceId, workspacePath } from "@/lib/crm/company";
import { schemas } from "@/lib/crm/resources";
import { channelAvailability, normalizedEvent, plannedCapabilities } from "@/lib/integrations/channels";

it("validates company profiles and preserves unknown product quantities and pricing", () => {
  expect(companyProfile.parse({ name: "Company", slug: "company" })).toMatchObject({ currency: "INR", timezone: "Asia/Kolkata", email: "", logoUrl: "" });
  expect(companyProfile.safeParse({ name: "Company", slug: "company", logoUrl: "javascript:alert(1)" }).success).toBe(false);
  expect(workspaceId.safeParse("../cross-company").success).toBe(false);
  expect(workspacePath("shivansh-development", "/inbox")).toBe("/w/shivansh-development/inbox");
  const historical = schemas.products.parse({ name: "Legacy", category: "Garments" });
  expect(historical.availability).toBe("Unconfigured");
  expect(historical.readyStockQuantity).toBeUndefined();
  expect(historical.basePrice).toBeUndefined();
  expect(schemas.products.parse({ name: "Garment", category: "Garments", readyStockQuantity: 0 }).readyStockQuantity).toBe(0);
});

it("distinguishes planned and unsupported channel operations", () => {
  expect(plannedCapabilities.whatsapp).toContain("templates");
  expect(plannedCapabilities.instagram).toContain("privateCommentReply");
  expect(plannedCapabilities.youtube).toContain("replyPublic");
  expect(channelAvailability("youtube", "sendPrivate")).toMatch(/outside/);
  expect(channelAvailability("instagram", "sendPrivate")).toMatch(/after/);
  const author = { workspaceId: "a", platform: "youtube", accountId: "account", externalEventId: "event", identityId: "author",
    occurredAt: "2026-12-08T10:00:00Z", text: "Sample comment" };
  expect(normalizedEvent.safeParse({ ...author, kind: "comment", visibility: "public", mediaId: "video", commentId: "comment", mediaType: "short", replyStatus: "unreplied" }).success).toBe(true);
  expect(normalizedEvent.safeParse({ ...author, kind: "message", visibility: "private", threadId: "thread", messageId: "message", messageType: "text", direction: "incoming" }).success).toBe(false);
});
