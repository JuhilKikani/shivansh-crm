import "server-only";
import { randomUUID } from "node:crypto";
import { getApps } from "firebase-admin/app";
import { getFirestore, FieldValue, type DocumentReference, type Firestore, type Transaction } from "firebase-admin/firestore";
import { accountRecord, normalizedEvent, type ChannelAdapter, type NormalizedEvent } from "./channels";
import { digest } from "./security";
import { routeVerifiedAccount } from "@/lib/firebase/social-routing";

function eventKey(event: NormalizedEvent) {
  return digest(JSON.stringify([event.platform, event.accountId, event.kind, event.externalEventId]));
}
async function destination(tx: Transaction, root: DocumentReference, event: NormalizedEvent, externalAccount: string, connectionRevision: number) {
  const [company, snapshot] = await tx.getAll(root, root.collection("socialAccounts").doc(event.accountId));
  const account = accountRecord.safeParse(snapshot.data());
  return company.exists && company.get("status") !== "archived" && account.success &&
    account.data.workspaceId === root.id && event.workspaceId === root.id && account.data.accountId === event.accountId &&
    (account.data.connectionRevision ?? 0) === connectionRevision && account.data.externalAccountId === externalAccount && account.data.platform === event.platform && !account.data.revokedAt && account.data.status === "connected" && (event.kind === "signal" || account.data.enabledCapabilities.includes(event.kind === "message" ? "receivePrivate" : "receiveComments"));
}
export async function ingestVerifiedBatch(db: Firestore, adapter: ChannelAdapter, raw: Uint8Array, headers: Headers,
  expected?: { workspace: string; accountId: string; revision: number }, enabledWorkspaces?: ReadonlySet<string>) {
  if (adapter.syntheticOnly && (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080" ||
    !getApps().some(app => app.options.projectId === "demo-shivansh" && getFirestore(app) === db))) throw Error("Local emulator required.");
  if (raw.byteLength > 262144 || !await adapter.verify(raw, headers)) throw Error("Invalid delivery.");
  const accounts = [...new Set(adapter.identifyAccounts(raw))];
  if (!accounts.length || accounts.length > 32) throw Error("Invalid batch.");
  let count = 0;
  for (const externalAccount of accounts) {
    const route = await routeVerifiedAccount(db, adapter.platform, externalAccount, adapter.namespace);
    if (enabledWorkspaces && (!route || !enabledWorkspaces.has(route.workspaceId))) continue;
    if (!route || (expected && (route.workspaceId !== expected.workspace || route.accountId !== expected.accountId ||
      route.connectionRevision !== expected.revision))) throw Error("Unknown destination.");
    const root = db.collection("workspaces").doc(route.workspaceId);
    const events = adapter.normalize(raw, route);
    count += events.length;
    if (count > 100) throw Error("Batch limit exceeded.");
    for (const item of events) {
      const event = normalizedEvent.parse(item);
      if (event.platform !== route.platform || event.accountId !== route.accountId || event.workspaceId !== route.workspaceId) throw Error("Invalid destination.");
      const ref = root.collection("integrationEvents").doc(eventKey(event));
      await db.runTransaction(async tx => {
        const exists = (await tx.get(ref)).exists;
        if (!await destination(tx, root, event, externalAccount, route.connectionRevision)) throw Error("Destination unavailable.");
        if (!exists) tx.create(ref, { event, externalAccount, connectionRevision: route.connectionRevision, accountId: event.accountId,
          platform: event.platform, kind: event.kind, schemaVersion: 1, state: "pending", attempts: 0, dueAt: 0, receivedAt: FieldValue.serverTimestamp() });
      });
    }
  }
  return count;
}

export async function persistSynchronizedEvents(db: Firestore, account: { workspaceId: string; accountId: string; platform: NormalizedEvent["platform"];
  externalAccountId: string; connectionRevision?: number }, input: NormalizedEvent[]) {
  if (input.length > 100) throw Error("Batch limit exceeded.");
  const root = db.collection("workspaces").doc(account.workspaceId);
  for (const item of input) {
    const event = normalizedEvent.parse(item);
    if (event.platform !== account.platform || event.workspaceId !== account.workspaceId || event.accountId !== account.accountId) throw Error("Invalid destination.");
    const ref = root.collection("integrationEvents").doc(eventKey(event));
    await db.runTransaction(async tx => {
      const exists = (await tx.get(ref)).exists;
      if (!await destination(tx, root, event, account.externalAccountId, account.connectionRevision ?? 0)) throw Error("Destination unavailable.");
      if (!exists) tx.create(ref, { event, externalAccount: account.externalAccountId, connectionRevision: account.connectionRevision ?? 0,
        accountId: event.accountId, platform: event.platform, kind: event.kind, schemaVersion: 1, state: "pending", attempts: 0, dueAt: 0,
        receivedAt: FieldValue.serverTimestamp() });
    });
  }
}

// Trusted worker entry point. Callers authorize a bounded workspace batch before claiming jobs.
export async function processDueEvent(ref: DocumentReference) {
  const root = ref.parent.parent;
  if (!root || root.parent.path !== "workspaces" || ref.parent.id !== "integrationEvents") throw Error("Invalid job reference.");
  const lease = randomUUID();
  const claimed = await ref.firestore.runTransaction(async tx => {
    const row = await tx.get(ref);
    if (!row.exists || !["pending", "processing", "retry"].includes(row.get("state")) || row.get("dueAt") > Date.now()) return false;
    if (row.get("attempts") >= 5) { tx.update(ref, { state: "failed", errorCode: "lease_exhausted", dueAt: FieldValue.delete(), lease: FieldValue.delete() }); return false; }
    tx.update(ref, { state: "processing", lease, attempts: FieldValue.increment(1), dueAt: Date.now() + 60_000 });
    return true;
  });
  if (!claimed) return false;
  try {
    return await ref.firestore.runTransaction(async tx => {
      const row = await tx.get(ref);
      if (row.get("lease") !== lease || row.get("state") !== "processing" || row.get("dueAt") <= Date.now()) return false;
      const parsed = normalizedEvent.safeParse(row.get("event"));
      if (!parsed.success || !await destination(tx, root, parsed.data, row.get("externalAccount"), row.get("connectionRevision"))) {
        tx.update(ref, { state: "quarantined", errorCode: "destination_unavailable", event: FieldValue.delete(), dueAt: FieldValue.delete(), lease: FieldValue.delete() });
        return false;
      }
      const event = parsed.data;
      const key = (type: string, id: string) => digest(JSON.stringify([event.platform, event.accountId, type, id]));
      if (event.kind === "signal") {
        if (event.signal === "revoked") tx.update(root.collection("socialAccounts").doc(event.accountId), { status: "disconnected", revokedAt: event.occurredAt });
        let applied = event.signal === "revoked";
        if (event.resourceId && ["delivered", "read", "echo", "messageDeleted", "commentDeleted"].includes(event.signal) && (event.threadId || event.signal === "commentDeleted")) {
          const target = event.signal === "commentDeleted"
            ? root.collection("socialComments").doc(key("comment", event.resourceId))
            : root.collection("conversations").doc(key("thread", event.threadId!)).collection("messages").doc(key("message", event.resourceId));
          const current = await tx.get(target);
          const deleted = event.signal.endsWith("Deleted");
          const thread = deleted && event.signal === "messageDeleted" ? target.parent.parent : null;
          const preview = thread ? await tx.get(thread) : null;
          const rank = ["received", "sent", "delivered", "read"];
          const next = event.signal === "echo" ? "sent" : event.signal;
          if (deleted || rank.indexOf(next) > rank.indexOf(current.get("deliveryStatus"))) {
            tx.set(target, deleted ? { deleted: true, text: "", deletedAt: event.occurredAt } : { deliveryStatus: next }, { merge: true });
          }
          if (thread && preview?.get("lastProviderMessageId") === event.resourceId) tx.update(thread, { lastMessagePreview: "" });
          applied = true;
        }
        tx.update(ref, { state: applied ? "processed" : "ignored", processedAt: FieldValue.serverTimestamp(), event: FieldValue.delete(), dueAt: FieldValue.delete(), lease: FieldValue.delete() });
        return true;
      }
      const identity = root.collection("externalIdentities").doc(key("identity", event.identityId));
      const existing = await tx.get(identity);
      const customer = existing.exists ? root.collection("customers").doc(existing.get("customerId")) : root.collection("customers").doc();
      const stamp = FieldValue.serverTimestamp();
      const thread = event.kind === "message" ? root.collection("conversations").doc(key("thread", event.threadId)) : null;
      const recordRef = event.kind === "message" && thread
        ? thread.collection("messages").doc(key("message", event.messageId))
        : root.collection("socialComments").doc(key("comment", event.kind === "comment" ? event.commentId : event.externalEventId));
      const oldRecord = await tx.get(recordRef);
      const oldThread = thread ? await tx.get(thread) : null;
      const receipts = event.kind === "message" && event.platform === "instagram" && event.direction === "outgoing"
        ? await tx.get(root.collection("outgoingActions").where("providerMessageId", "==", event.messageId).limit(5)) : null;
      const newer = (old: unknown) => typeof old !== "string" || Date.parse(event.occurredAt) >= Date.parse(old);
      if (!existing.exists) {
        const name = (event.displayName || event.username || "Channel customer").slice(0, 120);
        tx.create(customer, { name, searchName: name.toLowerCase(), ...(event.username ? { handle: event.username.slice(0, 100) } : {}),
          revision: 1, archived: false, createdAt: stamp, updatedAt: stamp });
        tx.create(identity, { platform: event.platform, accountId: event.accountId, externalCustomerId: event.identityId, customerId: customer.id, firstSeenAt: stamp });
      }
      if (!existing.exists || newer(existing.get("lastInteraction"))) {
        tx.set(identity, { lastInteraction: event.occurredAt, ...(event.username ? { username: event.username } : {}),
          ...(event.displayName ? { displayName: event.displayName } : {}) }, { merge: true });
      }
      if (!oldRecord.get("deleted") && thread && event.kind === "message" && newer(oldThread?.get("lastProviderTime"))) {
        tx.set(thread, {
          ...(!oldThread?.exists ? { name: "Channel conversation", searchName: "channel conversation", archived: false, assignedTo: null, mode: "Human Manual", revision: 1, createdAt: stamp } : {}),
          visibility: "private", identityId: identity.id, channel: event.platform, accountId: event.accountId, customerId: customer.id, externalThreadId: event.threadId,
          lastProviderTime: event.occurredAt, lastProviderMessageId: event.messageId, lastActivityAt: new Date(event.occurredAt),
          lastMessagePreview: event.text.slice(0, 160), updatedAt: stamp,
        }, { merge: true });
      }
      if (!oldRecord.get("deleted") && thread && event.kind === "message" && event.direction === "incoming" &&
        newer(oldThread?.get("lastInboundAt")) && (!oldRecord.exists || oldThread?.exists)) {
        tx.set(thread, { lastInboundAt: event.occurredAt,
          ...(oldRecord.exists || event.source?.ingestedVia === "history" ? {} : { unread: FieldValue.increment(1) }) }, { merge: true });
      }
      const providerCreatedAt = event.kind === "comment" && event.source?.timestampKind === "creation" ? event.occurredAt : oldRecord.get("providerCreatedAt");
      if (!oldRecord.get("deleted") && newer(oldRecord.get("occurredAt"))) tx.set(recordRef, { ...event,
        ...(providerCreatedAt ? { providerCreatedAt } : {}), ...(oldRecord.get("deliveryStatus") ? { deliveryStatus: oldRecord.get("deliveryStatus") } : {}), sourceEventId: ref.id, schemaVersion: 1, customerId: customer.id,
        createdAt: oldRecord.get("createdAt") ?? new Date(event.occurredAt), updatedAt: stamp });
      else if (!oldRecord.get("deleted") && providerCreatedAt && providerCreatedAt !== oldRecord.get("providerCreatedAt")) {
        tx.update(recordRef, { providerCreatedAt });
      }
      for (const receipt of receipts?.docs ?? []) {
        if (receipt.get("accountId") === event.accountId && receipt.get("connectionRevision") === row.get("connectionRevision")) {
          tx.update(receipt.ref, { echoObservedAt: stamp });
        }
      }
      tx.update(ref, { state: "processed", processedAt: stamp, event: FieldValue.delete(), dueAt: FieldValue.delete(), lease: FieldValue.delete() });
      return true;
    });
  } catch {
    await ref.firestore.runTransaction(async tx => {
      const row = await tx.get(ref);
      if (row.get("state") === "processing" && row.get("lease") === lease)
        tx.update(ref, { state: row.get("attempts") >= 5 ? "failed" : "retry", errorCode: "processing_failed",
          dueAt: row.get("attempts") >= 5 ? FieldValue.delete() : Date.now() + 1000 * 2 ** row.get("attempts"), lease: FieldValue.delete() });
    });
    throw Error("Event processing failed.");
  }
}
