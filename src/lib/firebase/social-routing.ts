import "server-only";
import { createHash } from "node:crypto";
import type { Firestore, Transaction, DocumentReference } from "firebase-admin/firestore";
import { accountRecord, externalId, internalAccountId, plannedCapabilities, type ConnectedAccount, type Platform } from "@/lib/integrations/channels";
import { workspaceId } from "@/lib/crm/company";

function routeKey(platform: Platform, account: string, namespace?: string) {
  return createHash("sha256").update(JSON.stringify(namespace ? [platform, namespace, account] : [platform, account])).digest("hex");
}

/** Called only after a future provider authorization flow verifies account ownership. */
export async function registerVerifiedAccount(db: Firestore, input: ConnectedAccount,
  attach?: (tx: Transaction, accountRef: DocumentReference, revision: number) => Promise<void>) {
  const account = accountRecord.parse(input);
  workspaceId.parse(account.workspaceId);
  if (account.enabledCapabilities.some(capability => !plannedCapabilities[account.platform].includes(capability))) throw new Error("Unsupported account capability.");
  const route = db.collection("socialAccountRoutes").doc(routeKey(account.platform, account.externalAccountId, account.providerNamespace));
  const root = db.collection("workspaces").doc(account.workspaceId);
  const accountRef = root.collection("socialAccounts").doc(account.accountId);
  await db.runTransaction(async tx => {
    const [owner, company, existing] = await tx.getAll(route, root, accountRef);
    if (!company.exists || company.get("status") === "archived") throw new Error("Account destination is unavailable.");
    if (owner.exists && (owner.get("workspaceId") !== account.workspaceId || owner.get("accountId") !== account.accountId)) throw new Error("External account already has an owner.");
    if (existing.exists && (existing.get("externalAccountId") !== account.externalAccountId || existing.get("platform") !== account.platform || existing.get("providerNamespace") !== account.providerNamespace)) throw new Error("Connected account identity cannot change.");
    const revision = (existing.get("connectionRevision") ?? 0) + 1;
    await attach?.(tx, accountRef, revision);
    tx.set(route, { workspaceId: account.workspaceId, accountId: account.accountId });
    tx.set(accountRef, { ...account, connectionRevision: revision });
  });
}

/** Route identifiers extracted only after validating the provider request signature. */
export async function routeVerifiedAccount(db: Firestore, platform: Platform, providerAccount: string, namespace?: string) {
  const id = externalId.parse(providerAccount);
  const route = await db.collection("socialAccountRoutes").doc(routeKey(platform, id, namespace)).get();
  const workspace = workspaceId.safeParse(route.get("workspaceId"));
  const accountId = internalAccountId.safeParse(route.get("accountId"));
  if (!workspace.success || !accountId.success) return null;
  const root = db.collection("workspaces").doc(workspace.data);
  const [company, snapshot] = await db.getAll(root, root.collection("socialAccounts").doc(accountId.data));
  if (!company.exists || company.get("status") === "archived") return null;
  const account = accountRecord.safeParse(snapshot.data());
  if (!account.success || account.data.revokedAt || account.data.providerNamespace !== namespace || account.data.platform !== platform || account.data.workspaceId !== workspace.data
    || account.data.accountId !== accountId.data || account.data.externalAccountId !== id || account.data.status !== "connected") return null;
  return { workspaceId: workspace.data, platform, accountId: accountId.data, externalAccountId: id, connectionRevision: account.data.connectionRevision ?? 0 };
}
