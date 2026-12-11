import { createHmac, randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { instagramClient } from "@/lib/integrations/instagram/client";
import { instagramWebhooks } from "@/lib/integrations/instagram/webhooks";
import { instagramHistory } from "@/lib/integrations/instagram/history";
import { accountRecord } from "@/lib/integrations/channels";
import { instagramMessagingVerdict } from "@/lib/integrations/instagram/outgoing";
import type { InstagramConfig } from "@/lib/integrations/instagram/config";

const config: InstagramConfig = { appId: "123456", appSecret: "synthetic-fixture-secret", verifyToken: "synthetic-webhook-verification",
  callback: "https://crm.example.test/api/integrations/instagram/callback", key: randomBytes(32), version: "v26.0", outboundEnabled: false };

it("uses Instagram Login endpoints and actual grants without redirects", async () => {
  const transport = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ data: [{ access_token: "short-fixture", user_id: "900",
      permissions: "instagram_business_basic,instagram_business_manage_messages" }] }))
    .mockResolvedValueOnce(Response.json({ access_token: "long-fixture", expires_in: 5184000 }))
    .mockResolvedValueOnce(Response.json({ user_id: "200", username: "embro_fixture" }));
  const client = instagramClient(config, transport);
  const authorize = client.authorizationUrl("synthetic-state");
  expect(authorize.origin).toBe("https://www.instagram.com");
  expect(authorize.searchParams.get("redirect_uri")).toBe(config.callback);
  expect(authorize.searchParams.get("scope")).not.toContain("publishing");
  const result = await client.exchange("synthetic-code");
  expect(result.profile.user_id).toBe("200");
  expect(result.permissions).toEqual(["instagram_business_basic", "instagram_business_manage_messages"]);
  expect(transport.mock.calls.map(([url]) => new URL(String(url)).host)).toEqual(["api.instagram.com", "graph.instagram.com", "graph.instagram.com"]);
  expect(transport.mock.calls.every(([, init]) => init?.redirect === "error")).toBe(true);
  expect(transport.mock.calls[2][1]?.headers).toMatchObject({ Authorization: "Bearer long-fixture" });
});

it("binds Unified Login to the verified shared asset, configuration, granted permissions and actual expiry", async () => {
  const unified = { ...config, version: "v27.0" as const, unifiedConfigId: "90000" };
  const transport = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ access_token: "synthetic-system-user" }))
    .mockResolvedValueOnce(Response.json({ data: { app_id: config.appId, is_valid: true, expires_at: 0,
      scopes: ["instagram_basic", "instagram_manage_messages", "ads_read"] } }))
    .mockResolvedValueOnce(Response.json({ client_business_id: "1200" }))
    .mockResolvedValueOnce(Response.json({ data: [{ id: "200", username: "embro_fixture" }] }));
  const client = instagramClient(unified, transport);
  const login = client.authorizationUrl("test-state");
  expect(login.host).toBe("www.facebook.com");
  expect(login.searchParams.get("config_id")).toBe("90000");
  expect(login.searchParams.get("state")).toBe("test-state");
  expect(login.searchParams.has("scope")).toBe(false);
  expect(await client.exchange("mock-code")).toMatchObject({ providerConfigId: "90000", providerBusinessId: "1200",
    profile: { user_id: "200", username: "embro_fixture" }, expiresAt: null, permissions: ["instagram_basic", "instagram_manage_messages"] });
  const requests = transport.mock.calls.map(([url]) => new URL(String(url)));
  expect(requests.map(url => url.pathname)).toEqual(["/v27.0/oauth/access_token", "/v27.0/debug_token", "/v27.0/me", "/v27.0/me/assigned_instagram_accounts"]);
  expect(requests.every(url => url.host === "graph.facebook.com")).toBe(true);
  expect(transport.mock.calls[3][1]?.headers).toMatchObject({ Authorization: "Bearer synthetic-system-user" });
});

it("verifies bytes and distinguishes customer messages, echoes, comments and attachments", async () => {
  const webhook = instagramWebhooks(config.appSecret);
  const raw = Buffer.from(JSON.stringify({ object: "instagram", entry: [{ id: "200", time: 1797000000,
    messaging: [
      { sender: { id: "100" }, recipient: { id: "200" }, timestamp: 1797000000000,
        message: { mid: "abc", text: "Hello", attachments: [{ type: "image", payload: { url: "http://127.0.0.1/private" } }] } },
      { sender: { id: "200" }, recipient: { id: "100" }, timestamp: 1797000000001, message: { mid: "def", is_echo: true } },
    ], changes: [{ field: "comments", value: { id: "400", parent_id: "300", from: { id: "100" }, media: { id: "500", media_product_type: "REELS" }, text: "Fixture" } }],
  }, { id: "900" }] }));
  const signature = "sha256=" + createHmac("sha256", config.appSecret).update(raw).digest("hex");
  const headers = new Headers({ "x-hub-signature-256": signature });
  expect(await webhook.verify(raw, headers)).toBe(true);
  expect(await webhook.verify(Buffer.from("{}"), headers)).toBe(false);
  expect(webhook.identifyAccounts(raw)).toEqual(["200", "900"]);
  const records = webhook.normalize(raw, { workspaceId: "embro-test", accountId: "ig-200", externalAccountId: "200", platform: "instagram" });
  expect(records).toMatchObject([
    { kind: "message", identityId: "100", direction: "incoming", source: { attachmentTypes: "image" } },
    { kind: "message", identityId: "100", direction: "outgoing" },
    { kind: "comment", visibility: "public", mediaType: "reel", parentCommentId: "300" },
  ]);
  expect(JSON.stringify(records)).not.toContain("127.0.0.1");
  const restricted = instagramWebhooks(config.appSecret, { accountId: "200", message: "Hello" });
  const account = { workspaceId: "embro-test", accountId: "ig-200", externalAccountId: "200", platform: "instagram" } as const;
  expect(restricted.normalize(raw, account)).toMatchObject([{ kind: "message", direction: "incoming", text: "Hello" }]);
  expect(restricted.normalize(raw, { ...account, externalAccountId: "900" })).toEqual([]);
});

it("allows only the approved author, text and media for a live comment pilot", () => {
  const webhook = instagramWebhooks(config.appSecret, {
    accountId: "200", message: "approved DM", comment: { mediaId: "500", username: "pilot.tester", text: "Approved comment" },
  });
  const value = { id: "401", from: { id: "100", username: "pilot.tester" },
    media: { id: "500", media_product_type: "REELS" }, text: "Approved comment" };
  const raw = Buffer.from(JSON.stringify({ object: "instagram", entry: [{ id: "200", time: 1797000000,
    changes: [
      { field: "comments", value },
      { field: "comments", value: { ...value, id: "402", from: { id: "300", username: "another.user" } } },
      { field: "comments", value: { ...value, id: "403", media: { id: "501" } } },
      { field: "comments", value: { ...value, id: "404", text: "Different comment" } },
    ],
  }] }));
  expect(webhook.normalize(raw, { workspaceId: "embro-test", accountId: "ig-200", platform: "instagram", externalAccountId: "200" }))
    .toMatchObject([{ kind: "comment", mediaType: "reel", visibility: "public", commentId: "401", mediaId: "500" }]);
});

it("normalizes the v27 messages field wrapper and string timestamps", () => {
  const time = "1797000000000";
  const raw = Buffer.from(JSON.stringify({ object: "instagram", entry: [{ id: "200", time, changes: [
    { field: "messages", value: { timestamp: time, sender: { id: "100" }, recipient: { id: "200" },
      message: { mid: "fixture-message", text: "approved fixture" } } },
  ] }] }));
  const adapter = instagramWebhooks(config.appSecret, { accountId: "200", message: "approved fixture" });
  expect(adapter.normalize(raw, { workspaceId: "embro-test", accountId: "ig-200", platform: "instagram", externalAccountId: "200" }))
    .toMatchObject([{ kind: "message", direction: "incoming", identityId: "100", occurredAt: new Date(Number(time)).toISOString() }]);
});

it("uses provider cursors on the fixed Graph host and preserves historical sending direction", async () => {
  const remote = Response.json({ data: [{ id: "thread-123" }] });
  const transport = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(remote.clone())
    .mockResolvedValueOnce(Response.json({ data: [
      { id: "message-1", created_time: "2026-12-11T02:00:00+0000", from: { id: "100" }, to: { data: [{ id: "200" }] } },
    ], paging: { next: "https://untrusted.example.test/path", cursors: { after: "provider-cursor" } } }))
    .mockResolvedValueOnce(remote.clone())
    .mockResolvedValueOnce(Response.json({ data: [
      { id: "message-2", created_time: "2026-12-11T03:00:00+0000", from: { id: "200" }, to: { data: [{ id: "100" }] } },
    ] }));
  const client = instagramClient(config, transport);
  const account = accountRecord.parse({ platform: "instagram", workspaceId: "embro-test", accountId: "ig-200", externalAccountId: "200", name: "Fixture" });
  const first = await instagramHistory(client, account, "test-token", "messages", null);
  expect(first.events).toMatchObject([{ kind: "message", direction: "incoming", identityId: "100" }]);
  const resumed = await instagramHistory(client, account, "test-token", "messages", first.next);
  expect(resumed.events).toMatchObject([{ kind: "message", direction: "outgoing", identityId: "100" }]);
  expect(resumed.next).toBeNull();
  const request = new URL(String(transport.mock.calls[3][0]));
  expect(request.host).toBe("graph.instagram.com");
  expect(request.searchParams.get("after")).toBe("provider-cursor");
});

it("fails closed on missing timestamps, future timestamps and expired reply windows", () => {
  const now = Date.parse("2026-12-11T09:00:00Z");
  expect(instagramMessagingVerdict("sendPrivate", "2026-12-10T09:00:00Z", true, now).code).toBe("denied");
  expect(instagramMessagingVerdict("sendPrivate", "2026-12-10T09:00:01Z", true, now).code).toBe("allowed");
  expect(instagramMessagingVerdict("privateCommentReply", "2026-12-04T09:00:00Z", true, now).code).toBe("denied");
  expect(instagramMessagingVerdict("privateCommentReply", "2026-12-10T09:00:00Z", false, now).code).toBe("denied");
  expect(instagramMessagingVerdict("sendPrivate", "2026-12-12T09:00:00Z", true, now).code).toBe("denied");
});
