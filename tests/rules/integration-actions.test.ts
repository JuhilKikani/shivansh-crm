import { randomBytes } from "node:crypto";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { expect, it, vi } from "vitest";
import { accountRecord } from "@/lib/integrations/channels";
import { AdapterRegistry } from "@/lib/integrations/adapter-registry";
import { syntheticAdapter } from "@/lib/integrations/synthetic-adapter";
import { synchronizePage } from "@/lib/integrations/synchronization";
import { registerVerifiedAccount } from "@/lib/firebase/social-routing";
import { syntheticOutgoing } from "@/lib/integrations/outgoing";
import { CredentialVault } from "@/lib/integrations/credential-vault";
vi.mock("server-only", () => ({}));
it("resumes sync and checks catalogue eligibility, takeover, emergency stop and ambiguous outcomes", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:18080");
  const app = initializeApp({ projectId: "demo-shivansh" }, "synthetic-actions");
  const db = getFirestore(app);
  try {
    const root = db.doc("workspaces/actions-test");
    const account = accountRecord.parse({ workspaceId: root.id, platform: "instagram", accountId: "a", externalAccountId: "actions-account",
      status: "connected", name: "Synthetic", automationEnabled: true, rateLimitedUntil: 0, permissions: ["fixture.send"], enabledCapabilities: ["sendPrivate", "receivePrivate", "sync"] });
    await root.set({ status: "active" });
    await registerVerifiedAccount(db, account);
    const key = randomBytes(32);
    const registry = new AdapterRegistry([syntheticAdapter("instagram", key)]);
    expect(await synchronizePage(db, registry, root.id, "a")).toBe(true);
    expect(await synchronizePage(db, registry, root.id, "a")).toBe(true);
    expect(await synchronizePage(db, registry, root.id, "a")).toBe(false);
    expect((await root.collection("integrationEvents").count().get()).data().count).toBe(1);
    const vault = new CredentialVault(db, new Map([["v1", key]]), "v1");
    const context = { workspace: root.id, platform: "instagram", account: "a", purpose: "access" } as const;
    await vault.rotate(context, "synthetic", 0, null);
    expect(await vault.read(context)).toBe("synthetic");
    await vault.revoke(context);
    await expect(vault.read(context)).rejects.toThrow();
    const thread = root.collection("conversations").doc("thread");
    const settings = root.collection("settings").doc("workspace");
    await Promise.all([
      root.collection("users").doc("operator").set({ status: "active", role: "admin" }),
      settings.set({ emergencyStop: false, automationPreference: true, channelAutomationDrafts: { instagram: true } }),
      root.collection("customers").doc("customer").set({ optIn: true, optOut: false }),
      thread.set({ channel: "instagram", accountId: "a", visibility: "private", customerId: "customer", mode: "AI Automatic",
        syntheticPolicyAllowed: true, syntheticWindowExpiresAt: Date.now() + 3600000 }),
      root.collection("catalogues").doc("catalogue").set({ active: true, archived: false, approvedForSharing: true,
        name: "Synthetic", language: "English", productIds: ["product"], externalUrl: "https://example.test/catalogue" }),
    ]);
    const input = { workspace: root.id, uid: "operator", accountId: "a", conversationId: "thread", action: "sendPrivate",
      actor: "automatic", key: "first", text: "Synthetic", catalogueId: "catalogue", productId: "product", language: "English" } as const;
    const cancelled = { ...input, key: "cancelled" };
    expect(await syntheticOutgoing(db, cancelled, "draft")).toBe("draft");
    expect(await syntheticOutgoing(db, cancelled, "queue")).toBe("queued");
    expect(await syntheticOutgoing(db, cancelled, "cancel")).toBe("cancelled");
    expect(await syntheticOutgoing(db, cancelled, "execute")).toBe("cancelled");
    expect(await syntheticOutgoing(db, input, "queue")).toBe("queued");
    await thread.update({ mode: "Human Manual" });
    expect(await syntheticOutgoing(db, input, "execute")).toBe("denied");
    await thread.update({ mode: "AI Automatic" });
    const ambiguous = { ...input, key: "second" };
    expect(await syntheticOutgoing(db, ambiguous, "queue")).toBe("queued");
    expect(await syntheticOutgoing(db, ambiguous, "execute", "unknown")).toBe("unknown");
    expect(await syntheticOutgoing(db, ambiguous, "execute")).toBe("unknown");
    await settings.update({ emergencyStop: true });
    expect(await syntheticOutgoing(db, { ...input, key: "third" }, "queue")).toBe("denied");
    await expect(syntheticOutgoing(db, { ...input, key: "foreign", catalogueId: "missing" }, "queue")).rejects.toThrow();
  } finally { await deleteApp(app); }
});
