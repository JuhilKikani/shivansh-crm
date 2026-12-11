import "server-only";
import { randomUUID } from "node:crypto";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { ingestVerifiedBatch } from "./event-engine";
import { accountRecord, internalAccountId } from "./channels";
import { workspaceId } from "@/lib/crm/company";
import type { AdapterRegistry } from "./adapter-registry";

export async function synchronizePage(db: Firestore, registry: AdapterRegistry, workspace: string, accountId: string) {
  const root = db.collection("workspaces").doc(workspaceId.parse(workspace));
  const ref = root.collection("socialAccounts").doc(internalAccountId.parse(accountId));
  const checkpoint = ref.collection("sync").doc("checkpoint");
  const lease = randomUUID();
  const claim = await db.runTransaction(async tx => {
    const [company, snapshot, saved] = await tx.getAll(root, ref, checkpoint);
    const account = accountRecord.parse(snapshot.data());
    const revision = account.connectionRevision ?? 0;
    const current = saved.get("connectionRevision") === revision;
    const now = Date.now();
    if (account.workspaceId !== workspace || account.accountId !== accountId || !company.exists ||
      company.get("status") === "archived" || (account.rateLimitedUntil ?? 0) > now ||
      (current && (saved.get("complete") === true || saved.get("resumeAt") > now || saved.get("leaseUntil") > now))) return null;
    const adapter = registry.resolve(account, "sync");
    if (!adapter.syncPage) throw Error("Synchronization unavailable.");
    const cursor: string | null = current ? saved.get("cursor") ?? null : null;
    tx.set(checkpoint, { cursor, complete: false, lease, leaseUntil: now + 60_000, connectionRevision: revision });
    return { account, adapter, cursor, revision };
  });
  if (!claim) return false;
  const { account, adapter, cursor, revision } = claim;
  try {
    const result = await adapter.syncPage!(account, cursor);
    if (result.next !== null && (result.next === cursor || result.next.length > 2048)) throw Error("Invalid synchronization cursor.");
    if (result.body.length) {
      if (result.body.length > 262144 || !await adapter.verify(result.body, result.headers)) throw Error("Invalid synchronization response.");
      if (adapter.identifyAccounts(result.body).some(id => id !== account.externalAccountId)) throw Error("Invalid synchronization destination.");
      await ingestVerifiedBatch(db, adapter, result.body, result.headers, { workspace, accountId, revision });
    }
    return await db.runTransaction(async tx => {
      const [current, owner, company] = await tx.getAll(checkpoint, ref, root);
      if (current.get("lease") !== lease || current.get("leaseUntil") <= Date.now() ||
        (owner.get("connectionRevision") ?? 0) !== revision || owner.get("status") !== "connected" || owner.get("revokedAt") ||
        !company.exists || company.get("status") === "archived") return false;
      tx.set(checkpoint, { cursor: result.next, complete: result.next === null, connectionRevision: revision,
        resumeAt: result.retryAt ?? 0, state: result.next === null ? "completed" : "checkpointed" });
      tx.update(ref, { lastSyncAt: new Date().toISOString() });
      return true;
    });
  } catch {
    await db.runTransaction(async tx => {
      if ((await tx.get(checkpoint)).get("lease") !== lease) return;
      tx.update(checkpoint, { state: "retry", resumeAt: Date.now() + 30_000, errorCode: "sync_failed",
        lease: FieldValue.delete(), leaseUntil: FieldValue.delete() });
    });
    throw Error("Synchronization page failed.");
  }
}
