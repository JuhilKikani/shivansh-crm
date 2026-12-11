import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { externalId, normalizedEvent, plannedCapabilities, type Platform } from "./channels";
import type { IntegrationAdapter } from "./adapter-registry";
import { verifyMetaSignature } from "./security";

const envelope = z.object({ externalAccount: externalId, events: z.array(z.unknown()).max(100) }).strict();
export function syntheticAdapter(platform: Platform, key: Buffer): IntegrationAdapter {
  if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080") throw Error("Local emulator required.");
  const parse = (raw: Uint8Array) => envelope.parse(JSON.parse(Buffer.from(raw).toString("utf8")));
  return {
    platform, syntheticOnly: true, enabled: plannedCapabilities[platform],
    async verify(raw, headers) { return verifyMetaSignature(raw, headers.get("x-synthetic-signature"), key); },
    identifyAccounts(raw) { return [parse(raw).externalAccount]; },
    normalize(raw, account) {
      return parse(raw).events.map(item => normalizedEvent.parse({ ...z.record(z.string(), z.unknown()).parse(item),
        workspaceId: account.workspaceId, accountId: account.accountId, platform }));
    },
    async syncPage(account, cursor) {
      const events = [{ kind: "message", externalEventId: "sync-fixture", identityId: "fixture-customer", threadId: "fixture-thread",
        messageId: "fixture-message", occurredAt: "2026-12-10T00:00:00Z", direction: "incoming", messageType: "text",
        visibility: "private", text: "Synthetic sync fixture" }];
      const body = Buffer.from(JSON.stringify({ externalAccount: account.externalAccountId,
        events: platform === "instagram" && account.enabledCapabilities.includes("receivePrivate") ? events : [] }));
      const signature = createHmac("sha256", key).update(body).digest("hex");
      return { body, headers: new Headers({ "x-synthetic-signature": "sha256=" + signature }), next: cursor === null ? "final" : null };
    },
  };
}
