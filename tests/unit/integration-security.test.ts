import { createHmac, randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { metaChallenge, openCredential, readWebhookBody, sealCredential, verifyMetaSignature } from "@/lib/integrations/security";
it("binds encrypted credentials to the account, workspace, purpose and key version", () => {
  const key = randomBytes(32);
  const keys = new Map([["v1", key]]);
  const context = { workspace: "demo-a", account: "sample", platform: "instagram", purpose: "access" } as const;
  const record = sealCredential("synthetic", context, "v1", key);
  expect(openCredential(record, context, keys)).toBe("synthetic");
  for (const change of [{ workspace: "demo-b" }, { account: "another" }, { purpose: "refresh" as const }]) {
    expect(() => openCredential(record, { ...context, ...change }, keys)).toThrow();
  }
  expect(() => openCredential({ ...record, tag: "" }, context, keys)).toThrow();
  expect(() => openCredential({ ...record, version: "v2" }, context, keys)).toThrow();
});
it("checks signatures on bounded original bytes", () => {
  const key = randomBytes(32), body = Buffer.from('{"fixture":true}');
  const signature = "sha256=" + createHmac("sha256", key).update(body).digest("hex");
  expect(verifyMetaSignature(body, signature, key)).toBe(true);
  expect(verifyMetaSignature(Buffer.from("{}"), signature, key)).toBe(false);
  expect(verifyMetaSignature(body, null, key)).toBe(false);
});

it("bounds streamed deliveries and verifies the subscription challenge", async () => {
  const request = new Request("https://example.test/webhook", { method: "POST", body: "fixture" });
  await expect(readWebhookBody(request, 3)).rejects.toThrow("Invalid delivery.");
  const small = new Request("https://example.test/webhook", { method: "POST", body: "ok" });
  expect((await readWebhookBody(small, 2)).toString()).toBe("ok");
  const params = new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": "fixture", "hub.challenge": "value" });
  expect(metaChallenge(params, "fixture")).toBe("value");
  expect(() => metaChallenge(params, "wrong")).toThrow("Invalid challenge.");
});
