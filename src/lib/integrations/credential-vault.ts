import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { workspaceId } from "@/lib/crm/company";
import { accountRecord, internalAccountId } from "./channels";
import { openCredential, sealCredential, type CredentialContext } from "./security";

export class CredentialVault {
  constructor(private readonly db: Firestore, private readonly keys: ReadonlyMap<string, Buffer>, private readonly currentVersion: string) {}
  private refs(context: CredentialContext) {
    const root = this.db.collection("workspaces").doc(workspaceId.parse(context.workspace));
    const account = root.collection("socialAccounts").doc(internalAccountId.parse(context.account));
    return { root, account, secret: account.collection("credentials").doc(context.purpose) };
  }
  async rotate(context: CredentialContext, value: string, expectedRevision: number, expiresAt: number | null) {
    const { root, account, secret } = this.refs(context);
    const key = this.keys.get(this.currentVersion);
    if (!key || !value || value.length > 16384) throw Error("Credential unavailable.");
    const envelope = sealCredential(value, context, this.currentVersion, key);
    await this.db.runTransaction(async tx => {
      const [workspace, current, previous] = await tx.getAll(root, account, secret);
      const parsed = accountRecord.safeParse(current.data());
      if (!workspace.exists || workspace.get("status") === "archived" || !parsed.success ||
        parsed.data.platform !== context.platform || parsed.data.workspaceId !== context.workspace ||
        parsed.data.accountId !== context.account || (previous.get("revision") ?? 0) !== expectedRevision) throw Error("Credential update conflict.");
      tx.set(secret, { envelope, revision: expectedRevision + 1, expiresAt, connectionRevision: parsed.data.connectionRevision ?? 0 });
    });
  }
  async read(context: CredentialContext, connectionRevision?: number) {
    const { root, account, secret } = this.refs(context);
    const [workspace, current, saved] = await this.db.getAll(root, account, secret);
    if (!workspace.exists || workspace.get("status") === "archived" || current.get("revokedAt") || current.get("status") !== "connected" ||
      current.get("platform") !== context.platform || current.get("workspaceId") !== context.workspace ||
      current.get("accountId") !== context.account || !saved.exists || saved.get("connectionRevision") !== (current.get("connectionRevision") ?? 0) ||
      (connectionRevision !== undefined && current.get("connectionRevision") !== connectionRevision) ||
      (saved.get("expiresAt") !== null && saved.get("expiresAt") <= Date.now())) throw Error("Credential unavailable.");
    return openCredential(saved.get("envelope"), context, this.keys);
  }
  async revoke(context: CredentialContext) {
    const { account, secret } = this.refs(context);
    await this.db.runTransaction(async tx => {
      const [owner, current] = await tx.getAll(account, secret);
      if (owner.get("platform") !== context.platform || owner.get("workspaceId") !== context.workspace ||
        owner.get("accountId") !== context.account) throw Error("Credential unavailable.");
      if (current.exists) tx.set(secret, { revision: current.get("revision") + 1, expiresAt: 0 });
    });
  }
}
