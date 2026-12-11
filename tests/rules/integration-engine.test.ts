import { initializeApp, deleteApp } from "firebase-admin/app";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { syntheticAdapter } from "@/lib/integrations/synthetic-adapter";
import { getFirestore } from "firebase-admin/firestore";
import { it, expect, vi } from "vitest";
import { accountRecord } from "@/lib/integrations/channels";
import { registerVerifiedAccount } from "@/lib/firebase/social-routing";
import { ingestVerifiedBatch, processDueEvent } from "@/lib/integrations/event-engine";
import { digest, oauthState } from "@/lib/integrations/security";
import { authorizationFlow } from "@/lib/integrations/oauth-flow";
vi.mock("server-only", () => ({}));

it("recovers duplicate synthetic deliveries and isolates identities across two companies", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:18080");
  const app = initializeApp({ projectId: "demo-shivansh" }, "integration-engine");
  const db = getFirestore(app);
  try {
    await Promise.all(["engine-a", "engine-b"].map(async workspace => {
      const root = db.collection("workspaces").doc(workspace);
      await root.set({ status: "active" });
      await root.collection("users").doc("tester").set({ role: "admin", status: "active" });
      const actor = { workspace, uid: "tester", platform: "instagram" } as const;
      const state = await oauthState(db, actor);
      await expect(oauthState(db, { ...actor, uid: "other" }, state)).rejects.toThrow();
      await oauthState(db, actor, state);
      await expect(oauthState(db, actor, state)).rejects.toThrow();
      const callback = "https://example.test/instagram";
      const flow = authorizationFlow(db, new Map([["instagram", callback]]), randomBytes(32));
      const start = await flow.start({ ...actor, callback });
      await expect(flow.callback({ ...actor, callback: callback + "/changed" }, start.state)).rejects.toThrow();
      const result = await flow.callback({ ...actor, callback }, start.state);
      expect(createHash("sha256").update(result.codeVerifier).digest("base64url")).toBe(start.codeChallenge);
      const expired = await flow.start({ ...actor, callback });
      await db.collection("integrationAuthorizationStates").doc(digest(expired.state)).update({ expiresAt: 0 });
      await expect(flow.callback({ ...actor, callback }, expired.state)).rejects.toThrow();
      const account = accountRecord.parse({ workspaceId: workspace, platform: "instagram", accountId: "account", externalAccountId: workspace, status: "connected", name: "Fixture", enabledCapabilities: ["receivePrivate", "receiveComments"] });
      await registerVerifiedAccount(db, account);
      const key = randomBytes(32);
      const adapter = syntheticAdapter("instagram", key);
      const event = { externalEventId: "one", identityId: "customer", occurredAt: new Date(0).toISOString(), text: "Synthetic",
        kind: "message", visibility: "private", threadId: "thread", messageId: "message", direction: "incoming", messageType: "text" };
      const send = async (events: object[]) => {
        const raw = Buffer.from(JSON.stringify({ externalAccount: workspace, events }));
        const signature = createHmac("sha256", key).update(raw).digest("hex");
        await expect(ingestVerifiedBatch(db, adapter, raw, new Headers())).rejects.toThrow("Invalid delivery.");
        return ingestVerifiedBatch(db, adapter, raw, new Headers({ "x-synthetic-signature": "sha256=" + signature }));
      };
      await send([event, event]);
      const jobs = await root.collection("integrationEvents").get();
      expect(jobs.size).toBe(1);
      const job = jobs.docs[0].ref;
      await job.update({ state: "processing", lease: "expired", dueAt: 0, attempts: 1 });
      await Promise.all([processDueEvent(job), processDueEvent(job)]);
      expect((await job.get()).get("state")).toBe("processed");
      expect((await root.collection("customers").count().get()).data().count).toBe(1);
      const threads = await root.collection("conversations").get();
      expect(threads.size).toBe(1);
      expect((await threads.docs[0].ref.collection("messages").get()).size).toBe(1);
      await send([{ externalEventId: "public", identityId: "customer", occurredAt: event.occurredAt, text: "Synthetic comment",
        kind: "comment", visibility: "public", mediaId: "reel", commentId: "comment", mediaType: "reel", replyStatus: "unreplied" }]);
      const [publicJob] = (await root.collection("integrationEvents").where("state", "==", "pending").get()).docs;
      expect(await processDueEvent(publicJob.ref)).toBe(true);
      expect((await root.collection("socialComments").count().get()).data().count).toBe(1);
      expect((await root.collection("conversations").count().get()).data().count).toBe(1);
      await send([{ ...event, externalEventId: "stale", threadId: "stale" }]);
      const [stale] = (await root.collection("integrationEvents").where("state", "==", "pending").get()).docs;
      await registerVerifiedAccount(db, account);
      expect(await processDueEvent(stale.ref)).toBe(false);
      expect((await stale.ref.get()).get("state")).toBe("quarantined");
    }));
  } finally { await deleteApp(app); }
});
