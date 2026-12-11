"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountRecord } from "@/lib/integrations/channels";
import { synchronizePage } from "@/lib/integrations/synchronization";
import { instagramInboundPilot } from "@/lib/integrations/instagram/webhooks";
import { instagramRuntime } from "@/lib/integrations/instagram/runtime";
import { instagramId } from "@/lib/integrations/instagram/client";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireStaff, sessionName } from "@/lib/firebase/session";
import { adminContext } from "@/lib/firebase/admin";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { instagramClient } from "@/lib/integrations/instagram/client";
import { oauthState, sealCredential } from "@/lib/integrations/security";
import { confirmInstagramConnection, disconnectInstagram, instagramKeyVersion, instagramCallbackSession, instagramCallbackCookieOptions } from "@/lib/integrations/instagram/connection";

export async function startInstagram(workspace: string) {
  const staff = await requireStaff("admin", workspace);
  const config = instagramConfig();
  const { db, origin, emulator } = adminContext();
  if (emulator || !config || new URL(config.callback).origin !== origin) throw Error("Instagram authorization is unavailable.");
  const state = await oauthState(db, { workspace, uid: staff.uid, platform: "instagram", callback: config.callback,
    providerBinding: config.appId + "/" + (config.unifiedConfigId ?? "instagram") });
  const jar = await cookies();
  const session = jar.get(sessionName)?.value;
  if (!session) throw Error("Instagram authorization requires an active session.");
  jar.set(instagramCallbackSession, session, { ...instagramCallbackCookieOptions, maxAge: 300 });
  redirect(instagramClient(config).authorizationUrl(state).toString());
}

export async function confirmInstagram(workspace: string, draft: string) {
  const staff = await requireStaff("admin", workspace);
  const config = instagramConfig();
  if (!config) throw Error("Instagram authorization is unavailable.");
  await confirmInstagramConnection(adminContext().db, workspace, staff.uid, draft, config.unifiedConfigId);
  redirect("/w/" + workspace + "/integrations");
}

async function accountForAdmin(workspace: string, accountId: string) {
  await requireStaff("admin", workspace);
  if (!/^ig-\d{1,40}$/.test(accountId)) throw Error("Account unavailable.");
  const config = instagramConfig();
  if (!config) throw Error("Instagram authorization is unavailable.");
  const { db, emulator } = adminContext();
  if (emulator) throw Error("Live Instagram calls are disabled in the emulator.");
  const ref = db.doc("workspaces/" + workspace).collection("socialAccounts").doc(accountId);
  const account = accountRecord.parse((await ref.get()).data());
  if (account.workspaceId !== workspace || account.accountId !== accountId || account.platform !== "instagram" ||
    account.status !== "connected" || account.revokedAt) throw Error("Account unavailable.");
  return { db, config, ref, account };
}

export async function syncInstagram(workspace: string, accountId: string, kind: "messages" | "comments") {
  if (process.env.CRM_INSTAGRAM_INBOUND_PILOT === "true") throw Error("History import is disabled during the inbound pilot.");
  const { db, config, account } = await accountForAdmin(workspace, accountId);
  if ((kind !== "messages" && kind !== "comments") ||
    !account.enabledCapabilities.includes(kind === "messages" ? "receivePrivate" : "receiveComments")) throw Error("Synchronization unavailable.");
  const { registry } = instagramRuntime(db, config, kind);
  await synchronizePage(db, registry, workspace, accountId, kind);
  revalidatePath("/w/" + workspace + "/integrations");
}

export async function testInstagram(workspace: string, accountId: string) {
  const { db, config, ref, account } = await accountForAdmin(workspace, accountId);
  const runtime = instagramRuntime(db, config);
  const profile = await runtime.client.inspect(await runtime.token(account), account.externalAccountId);
  if (profile.user_id !== account.externalAccountId) throw Error("Instagram account no longer matches.");
  await db.runTransaction(async tx => {
    if ((await tx.get(ref)).get("connectionRevision") !== account.connectionRevision) throw Error("Account changed.");
    tx.update(ref, { lastSuccessAt: new Date().toISOString(), name: profile.name || profile.username, username: profile.username });
  });
  revalidatePath("/w/" + workspace + "/integrations");
}

export async function refreshInstagram(workspace: string, accountId: string) {
  const { db, config, ref, account } = await accountForAdmin(workspace, accountId);
  const runtime = instagramRuntime(db, config);
  if (config.unifiedConfigId) throw Error("Reconnect this account to renew its Unified Login credential.");
  const credential = ref.collection("credentials").doc("access");
  const saved = await credential.get();
  if (!saved.exists || !(saved.get("expiresAt") > Date.now()) ||
    !(saved.get("issuedAt") <= Date.now() - 86_400_000) || !account.permissions.includes("instagram_business_basic")) throw Error("Token is unavailable or too new to refresh.");
  const next = await runtime.client.refresh(await runtime.token(account));
  const envelope = sealCredential(next.token, runtime.context(account), instagramKeyVersion, config.key);
  await db.runTransaction(async tx => {
    const [current, owner] = await tx.getAll(credential, ref);
    if (!current.updateTime?.isEqual(saved.updateTime!) || owner.get("connectionRevision") !== account.connectionRevision) throw Error("Account changed during refresh.");
    tx.update(credential, { envelope, issuedAt: Date.now(), expiresAt: next.expiresAt, revision: saved.get("revision") + 1 });
    tx.update(ref, { expiresAt: new Date(next.expiresAt).toISOString(), lastRefreshAt: new Date().toISOString(), lastSuccessAt: new Date().toISOString() });
  });
  revalidatePath("/w/" + workspace + "/integrations");
}

export async function subscribeInstagram(workspace: string, accountId: string) {
  const { db, config, ref, account } = await accountForAdmin(workspace, accountId);
  if (process.env.CRM_INSTAGRAM_WEBHOOKS_ENABLED !== "true") throw Error("Webhook delivery is disabled.");
  const runtime = instagramRuntime(db, config);
  const pilot = instagramInboundPilot();
  if (pilot && (workspace !== "shivansh-development" || account.externalAccountId !== pilot.accountId)) throw Error("Account is outside the inbound pilot.");
  const fields = [];
  if (account.enabledCapabilities.includes("receivePrivate")) fields.push("messages");
  if (!pilot && account.enabledCapabilities.includes("receivePrivate")) fields.push("messaging_seen");
  if ((!pilot || pilot.comment) && account.enabledCapabilities.includes("receiveComments")) fields.push("comments");
  if (!fields.length) throw Error("Webhook permissions are unavailable.");
  await runtime.client.api(instagramId.parse(account.externalAccountId) + "/subscribed_apps", await runtime.token(account),
    z.object({ success: z.literal(true) }), { subscribed_fields: fields.join(",") }, "POST");
  await db.runTransaction(async tx => {
    if ((await tx.get(ref)).get("connectionRevision") !== account.connectionRevision) return;
    tx.update(ref, { lastSuccessAt: new Date().toISOString(), webhookSubscribedAt: new Date().toISOString() });
  });
  revalidatePath("/w/" + workspace + "/integrations");
}

export async function removeInstagram(workspace: string, account: string) {
  const staff = await requireStaff("admin", workspace);
  await disconnectInstagram(adminContext().db, workspace, staff.uid, account);
  revalidatePath("/w/" + workspace + "/integrations");
}
