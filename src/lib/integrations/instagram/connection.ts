import "server-only";
import { randomBytes } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { workspaceId } from "@/lib/crm/company";
import { registerVerifiedAccount } from "@/lib/firebase/social-routing";
import { accountRecord, type Capability } from "../channels";
import { digest, sealCredential } from "../security";
import type { InstagramConfig } from "./config";
import { instagramScopes, unifiedInstagramScopes, type InstagramGrant } from "./client";

export const instagramCallbackSession = "__Secure-shivansh-instagram-session";
export const instagramCallbackCookieOptions = {
  secure: true, httpOnly: true, sameSite: "lax" as const, path: "/api/integrations/instagram/callback",
};
export const instagramKeyVersion = "instagram-v1";
export async function saveInstagramDraft(db: Firestore, config: InstagramConfig, workspace: string, uid: string,
  grant: InstagramGrant) {
  const id = randomBytes(24).toString("base64url");
  const root = db.collection("workspaces").doc(workspaceId.parse(workspace));
  const accountId = "ig-" + grant.profile.user_id;
  const account = { accountId, externalAccountId: grant.profile.user_id, name: grant.profile.name || grant.profile.username,
    username: grant.profile.username,
    ...(grant.providerConfigId ? { providerConfigId: grant.providerConfigId, providerBusinessId: grant.providerBusinessId } : {}),
    permissions: grant.permissions.filter(scope => (grant.providerConfigId ? unifiedInstagramScopes : instagramScopes).some(item => item === scope)) };
  const context = { workspace, account: accountId, platform: "instagram", purpose: "access" } as const;
  const envelope = sealCredential(grant.token, context, instagramKeyVersion, config.key);
  await root.collection("instagramConnectionDrafts").doc(id).create({ uid, account, envelope, tokenExpiresAt: grant.expiresAt, expiresAt: Date.now() + 900_000 });
  return id;
}

export async function confirmInstagramConnection(db: Firestore, workspace: string, uid: string, id: string, providerConfigId?: string) {
  const root = db.collection("workspaces").doc(workspaceId.parse(workspace));
  if (!/^[A-Za-z0-9_-]{32}$/.test(id)) throw Error("Authorization expired.");
  const draft = root.collection("instagramConnectionDrafts").doc(id);
  const pending = await draft.get();
  if (!pending.exists || pending.get("uid") !== uid || pending.get("expiresAt") <= Date.now()) throw Error("Authorization expired.");
  if (pending.get("account.providerConfigId") !== providerConfigId) throw Error("Authorization configuration changed.");
  const permissions: string[] = pending.get("account.permissions");
  const enabledCapabilities: Capability[] = providerConfigId ? ["sync"] : ["tokenRefresh", "sync"];
  const prefix = providerConfigId ? "instagram_" : "instagram_business_";
  if (permissions.includes(prefix + "manage_messages")) enabledCapabilities.push("receivePrivate", "sendPrivate", "attachments", "readReceipts", "webhooks");
  if (permissions.includes(prefix + "manage_comments")) enabledCapabilities.push("receiveComments", "replyPublic", "privateCommentReply", "webhooks");
  const tokenExpiresAt = pending.get("tokenExpiresAt");
  if (tokenExpiresAt !== null && !(tokenExpiresAt > Date.now())) throw Error("Authorization expired.");
  const account = accountRecord.parse({ ...pending.get("account"), workspaceId: workspace, platform: "instagram", status: "connected",
    connectedAt: new Date().toISOString(), automationEnabled: false, credentialRef: "access", ...(tokenExpiresAt !== null ? { expiresAt: new Date(tokenExpiresAt).toISOString() } : {}),
    enabledCapabilities: [...new Set(enabledCapabilities)], lastSuccessAt: new Date().toISOString(),
  });
  await registerVerifiedAccount(db, account, async (tx, accountRef, connectionRevision) => {
    const secret = accountRef.collection("credentials").doc("access");
    const [current, member, saved] = await tx.getAll(draft, root.collection("users").doc(uid), secret);
    if (!current.updateTime?.isEqual(pending.updateTime!) || current.get("expiresAt") <= Date.now() ||
      member.get("role") !== "admin" || member.get("status") !== "active") throw Error("Authorization expired.");
    tx.set(secret, { envelope: current.get("envelope"), revision: (saved.get("revision") ?? 0) + 1,
      connectionRevision, expiresAt: current.get("tokenExpiresAt"), issuedAt: Date.now() });
    tx.delete(draft);
  });
}

export async function instagramDraft(db: Firestore, workspace: string, uid: string, id: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(id)) return null;
  const doc = await db.collection("workspaces").doc(workspaceId.parse(workspace)).collection("instagramConnectionDrafts").doc(id).get();
  if (doc.get("uid") !== uid || !(doc.get("expiresAt") > Date.now())) return null;
  const record = accountRecord.pick({ accountId: true, externalAccountId: true, username: true, permissions: true, name: true, providerBusinessId: true, providerConfigId: true }).safeParse(doc.get("account"));
  return record.success ? record.data : null;
}

export async function disconnectInstagram(db: Firestore, workspace: string, uid: string, accountId: string) {
  if (!/^ig-\d{1,40}$/.test(accountId)) throw Error("Account unavailable.");
  const root = db.collection("workspaces").doc(workspaceId.parse(workspace));
  const ref = root.collection("socialAccounts").doc(accountId);
  const credential = ref.collection("credentials").doc("access");
  await db.runTransaction(async tx => {
    const [company, member, account, saved] = await tx.getAll(root, root.collection("users").doc(uid), ref, credential);
    if (!company.exists || company.get("status") === "archived" || member.get("role") !== "admin" || member.get("status") !== "active" ||
      account.get("workspaceId") !== workspace || account.get("platform") !== "instagram" || account.get("accountId") !== accountId) throw Error("Account unavailable.");
    const connectionRevision = (account.get("connectionRevision") ?? 0) + 1;
    tx.update(ref, { status: "disconnected", revokedAt: new Date().toISOString(), credentialRef: "", connectionRevision });
    tx.set(credential, { revision: (saved.get("revision") ?? 0) + 1, expiresAt: 0, connectionRevision });
  });
}

export function instagramStateReference(db: Firestore, state: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(state)) throw Error("Invalid authorization.");
  return db.collection("integrationAuthorizationStates").doc(digest(state));
}
