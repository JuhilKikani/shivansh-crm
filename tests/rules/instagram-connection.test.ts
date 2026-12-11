import { randomBytes, randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { confirmInstagramConnection, disconnectInstagram, instagramDraft, saveInstagramDraft } from "@/lib/integrations/instagram/connection";
import { accountRecord, normalizedMessage } from "@/lib/integrations/channels";
import { persistSynchronizedEvents, processDueEvent } from "@/lib/integrations/event-engine";
import { digest } from "@/lib/integrations/security";
import { instagramRuntime } from "@/lib/integrations/instagram/runtime";
import { sendInstagram } from "@/lib/integrations/instagram/outgoing";
import type { InstagramConfig } from "@/lib/integrations/instagram/config";

it("binds account and credential to one company and records an ambiguous send without retry", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:18080");
  const app = initializeApp({ projectId: "demo-shivansh" }, "instagram-phase3a");
  const db = getFirestore(app);
  const config: InstagramConfig = { appId: "123456", appSecret: "synthetic-instagram-fixture",
    verifyToken: "synthetic-verification-fixture", callback: "https://crm.example.test/api/integrations/instagram/callback",
    key: randomBytes(32), version: "v26.0", outboundEnabled: true };
  const grant = { profile: { user_id: "123456789", username: "synthetic" }, permissions: ["instagram_business_basic", "instagram_business_manage_messages"],
    expiresAt: Date.now() + 86400_000, token: "synthetic-access-only" };
  const uid = "tester";
  try {
    const first = db.doc("workspaces/ig-phase-first"), second = db.doc("workspaces/ig-phase-second");
    for (const root of [first, second]) {
      await root.set({ status: "active" });
      await root.collection("users").doc(uid).set({ status: "active", role: "admin" });
    }
    const firstId = await saveInstagramDraft(db, config, first.id, uid, grant);
    const secondId = await saveInstagramDraft(db, config, second.id, uid, grant);
    await expect(confirmInstagramConnection(db, second.id, uid, firstId)).rejects.toThrow();
    await confirmInstagramConnection(db, first.id, uid, firstId);
    await expect(confirmInstagramConnection(db, second.id, uid, secondId)).rejects.toThrow();
    const ref = first.collection("socialAccounts").doc("ig-123456789");
    const account = accountRecord.parse((await ref.get()).data());
    expect(await instagramRuntime(db, config).token(account)).toBe(grant.token);
    await first.collection("customers").doc("customer").set({ optOut: false });
    await first.collection("settings").doc("workspace").set({ emergencyStop: false });
    await first.collection("conversations").doc("thread").set({ accountId: account.accountId, channel: "instagram", customerId: "customer",
      externalThreadId: "1111", lastInboundAt: new Date().toISOString() });
    const input = { workspace: first.id, uid, resource: "thread", type: "sendPrivate", key: randomUUID(), text: "Synthetic approved reply" } as const;
    const transport = vi.fn<typeof fetch>(async () => {
      expect((await first.collection("outgoingActions").where("state", "==", "sending").get()).size).toBe(1);
      throw Error("Simulated network timeout");
    });
    expect(await sendInstagram(db, config, input, new Set(["1111"]), transport)).toMatch(/unknown/);
    expect(await sendInstagram(db, config, input, new Set(["1111"]), transport)).toMatch(/unknown/);
    expect(transport).toHaveBeenCalledTimes(1);
    const accepted = vi.fn<typeof fetch>(async () => Response.json({ message_id: "provider-message" }));
    expect(await sendInstagram(db, config, { ...input, key: randomUUID() }, new Set(["1111"]), accepted))
      .toBe("Instagram accepted the reply.");
    const status = (await first.collection("outgoingActions").where("state", "==", "accepted").get()).docs[0];
    expect(status.get("providerMessageId")).toBe("provider-message");

    async function processQueued() {
      const queued = await first.collection("integrationEvents").where("state", "==", "pending").get();
      for (const job of queued.docs) expect(await processDueEvent(job.ref)).toBe(true);
    }
    await processQueued();
    expect((await status.ref.get()).get("echoObservedAt")).toBeUndefined();
    const projected = (await first.collection("conversations").where("visibility", "==", "private").get()).docs[0];
    const messages = projected.ref.collection("messages");
    expect((await messages.get()).docs.map(row => row.get("messageId"))).toEqual(["provider-message"]);
    const echo = normalizedMessage.parse({ kind: "message", accountId: account.accountId, workspaceId: first.id, platform: "instagram",
      direction: "outgoing", occurredAt: new Date().toISOString(), visibility: "private", identityId: "1111", threadId: "1111",
      text: input.text, messageType: "text", messageId: "provider-message", externalEventId: digest("message:provider-message") });
    await persistSynchronizedEvents(db, account, [echo, { ...echo, direction: "incoming", messageId: "historical",
      externalEventId: "historical", source: { ingestedVia: "history" } }]);
    await processQueued();
    expect((await status.ref.get()).get("echoObservedAt")).toBeDefined();
    expect((await messages.where("messageId", "==", "provider-message").get()).size).toBe(1);
    expect((await messages.where("messageId", "==", "historical").get()).size).toBe(1);
    expect((await projected.ref.get()).get("lastInboundAt")).toBeUndefined();
    expect((await second.collection("outgoingActions").get()).empty).toBe(true);
    await disconnectInstagram(db, first.id, uid, account.accountId);
    await expect(instagramRuntime(db, config).token(account)).rejects.toThrow();
    const unified = { ...config, version: "v27.0" as const, unifiedConfigId: "90000" };
    const unifiedGrant = { ...grant, profile: { user_id: "123456780", username: "unified-fixture" }, expiresAt: null, providerBusinessId: "1200",
      providerConfigId: "90000", permissions: ["instagram_basic", "instagram_manage_messages"] };
    const unifiedDraft = await saveInstagramDraft(db, unified, second.id, uid, unifiedGrant);
    expect(await instagramDraft(db, second.id, uid, unifiedDraft)).toMatchObject({ username: "unified-fixture",
      providerBusinessId: "1200", providerConfigId: "90000" });
    expect(await instagramDraft(db, first.id, uid, unifiedDraft)).toBeNull();
    expect(await instagramDraft(db, second.id, "other", unifiedDraft)).toBeNull();
    await expect(confirmInstagramConnection(db, second.id, uid, unifiedDraft, "80000")).rejects.toThrow();
    await confirmInstagramConnection(db, second.id, uid, unifiedDraft, "90000");
    const connected = accountRecord.parse((await second.collection("socialAccounts").doc("ig-123456780").get()).data());
    expect(connected.providerConfigId).toBe("90000");
    expect(connected.enabledCapabilities).toContain("sendPrivate");
    expect(connected.enabledCapabilities).not.toContain("tokenRefresh");
    expect(await instagramRuntime(db, unified).token(connected)).toBe(grant.token);
    expect(() => instagramRuntime(db, config).token(connected)).toThrow();
  } finally { await deleteApp(app); }
});
