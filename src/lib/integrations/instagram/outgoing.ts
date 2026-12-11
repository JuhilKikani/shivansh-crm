import "server-only";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { workspaceId } from "@/lib/crm/company";
import { shareableCatalogue } from "@/lib/crm/catalogue-links";
import { accountRecord, internalAccountId, normalizedEvent } from "../channels";
import { enqueueIntegrationEvent, processDueEvent } from "../event-engine";
import { evaluateSend, type Decision } from "../policy";
import { digest } from "../security";
import { instagramId } from "./client";
import type { InstagramConfig } from "./config";
import { instagramRuntime } from "./runtime";

const actionInput = z.object({ workspace: workspaceId, uid: z.string().min(1).max(128), resource: internalAccountId,
  type: z.enum(["sendPrivate", "replyPublic", "privateCommentReply"]), text: z.string().trim().max(1000),
  key: z.uuid(), catalogue: internalAccountId.optional() }).strict();
export type InstagramActionInput = z.input<typeof actionInput>;

export function instagramMessagingVerdict(type: InstagramActionInput["type"], time: unknown, trustedCreation: boolean, now: number): Decision {
  if (type === "replyPublic") return { code: "allowed", reason: "Public reply to owned Instagram media." };
  const elapsed = typeof time === "string" ? now - Date.parse(time) : NaN;
  if (!trustedCreation || !Number.isFinite(elapsed) || elapsed < 0 || elapsed >= (type === "sendPrivate" ? 24 : 168) * 3_600_000)
    return { code: "denied", reason: "The verified Instagram reply window is unavailable or expired." };
  return { code: "allowed", reason: "Within the verified Instagram reply window." };
}

export async function sendInstagram(db: Firestore, config: InstagramConfig, input: InstagramActionInput,
  approvedRecipients: ReadonlySet<string>, transport?: typeof fetch) {
  if (!config.outboundEnabled || !approvedRecipients.size) return "Sending is disabled.";
  const action = actionInput.parse(input);
  const root = db.collection("workspaces").doc(action.workspace);
  const outbox = root.collection("outgoingActions");
  const status = outbox.doc(digest(JSON.stringify([action.uid, action.key])));
  const fingerprint = digest(JSON.stringify(action));
  const drafted = await db.runTransaction(async tx => {
    const isMessage = action.type === "sendPrivate";
    const resource = root.collection(isMessage ? "conversations" : "socialComments").doc(action.resource);
    const [company, member, target, settings, existing] = await tx.getAll(root, root.collection("users").doc(action.uid), resource,
      root.collection("settings").doc("workspace"), status);
    const role = member.get("role");
    if (!company.exists || company.get("status") === "archived" || member.get("status") !== "active" ||
      !["admin", "sales_manager", "sales_executive"].includes(role) || (role === "sales_executive" && (!isMessage || target.get("assignedTo") !== action.uid)) ||
      !target.exists || target.get("archived") || target.get("deleted") || (isMessage ? target.get("channel") : target.get("platform")) !== "instagram")
      throw Error("Instagram reply unavailable.");
    if (existing.exists) {
      if (existing.get("fingerprint") !== fingerprint) throw Error("Action conflict.");
      if (existing.get("state") === "sending" && existing.get("resolveAfter") <= Date.now()) {
        tx.update(status, { state: "unknown", resolveAfter: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
        return { message: "Outcome unknown. Review Instagram before sending again." };
      }
      return { message: "Action already recorded: " + existing.get("state") };
    }
    const accountId = internalAccountId.parse(target.get("accountId"));
    const accountRef = root.collection("socialAccounts").doc(accountId);
    const [accountDoc, customer] = await tx.getAll(accountRef, root.collection("customers").doc(internalAccountId.parse(target.get("customerId"))));
    const account = accountRecord.parse(accountDoc.data());
    if (account.workspaceId !== root.id || account.platform !== "instagram" || account.accountId !== accountId ||
      account.providerConfigId !== config.unifiedConfigId || (!account.expiresAt && !account.providerConfigId) ||
      (account.expiresAt && !(Date.parse(account.expiresAt) > Date.now()))) throw Error("Instagram credentials unavailable.");
    const recipient = instagramId.parse(isMessage ? target.get("externalThreadId") : target.get("identityId"));
    const providerId = isMessage ? recipient : instagramId.parse(target.get("commentId"));
    if (!approvedRecipients.has(recipient)) throw Error("Recipient is outside the approved testing set.");
    if (action.type === "privateCommentReply" && !["post", "reel"].includes(target.get("mediaType"))) throw Error("Private reply unavailable for this media.");
    const guard = action.type === "privateCommentReply" ? outbox.doc(digest("private-reply:" + accountId + ":" + providerId)) : null;
    if (guard && (await tx.get(guard)).exists) return { message: "A private reply has already been attempted for this comment." };
    const creation = isMessage ? target.get("lastInboundAt") : target.get("providerCreatedAt");
    const trusted = isMessage || typeof target.get("providerCreatedAt") === "string";
    const required = (config.unifiedConfigId ? "instagram_" : "instagram_business_") + (isMessage ? "manage_messages" : "manage_comments");
    const providerDecision = account.permissions.includes(required)
      ? instagramMessagingVerdict(action.type, creation, trusted, Date.now())
      : { code: "permission_required", reason: "Instagram account permissions are missing." } as const;
    const decision = evaluateSend({ account, action: action.type, actor: "human", workspaceActive: true,
      emergencyStop: settings.get("emergencyStop") !== false, optedOut: !customer.exists || customer.get("optOut") === true,
      rateLimited: (account.rateLimitedUntil ?? 0) > Date.now(), humanTakeover: true, automationEnabled: false,
      platformAutomation: false, accountAutomation: false, providerDecision });
    if (decision.code !== "allowed") return { message: decision.reason };
    let catalogueUrl: string | null = null;
    if (action.catalogue) {
      if (!isMessage) throw Error("Catalogue sharing is available for private conversations.");
      const catalogue = await tx.get(root.collection("catalogues").doc(action.catalogue));
      const approved = shareableCatalogue({ ...catalogue.data(), id: catalogue.id });
      if (!approved) throw Error("Catalogue is no longer approved.");
      catalogueUrl = approved.url;
    }
    const text = [action.text, catalogueUrl].filter(Boolean).join("\n");
    if (!text || text.length > 1000) return { message: "Enter a message of up to 1,000 characters." };
    if (guard) tx.create(guard, { actionId: status.id, accountId, state: "private-reply-lock", createdAt: FieldValue.serverTimestamp() });
    tx.create(status, { state: "sending", fingerprint, accountId, connectionRevision: account.connectionRevision ?? 0,
      resourceId: target.id, action: action.type, actorId: action.uid, catalogueId: action.catalogue ?? null,
      catalogueUrl, resolveAfter: Date.now() + 30_000, updatedAt: FieldValue.serverTimestamp() });
    return { account, providerId, text, resource };
  });
  if ("message" in drafted) return drafted.message;
  const runtime = instagramRuntime(db, config, "messages", transport);
  const adapter = runtime.registry.resolve(drafted.account, action.type);
  const receipt = await (action.type === "sendPrivate"
    ? adapter.sendPrivate!(drafted.account, { recipient: drafted.providerId, text: drafted.text, actionId: status.id })
    : (action.type === "replyPublic" ? adapter.replyPublic! : adapter.privateCommentReply!)(drafted.account,
      { commentId: drafted.providerId, text: drafted.text, actionId: status.id }))
    .catch(() => ({ state: "unknown" as const }));
  const sentAt = new Date().toISOString();
  const queued = await db.runTransaction(async tx => {
    const current = await tx.get(status);
    let receiptEvent;
    if (!["sending", "unknown"].includes(current.get("state"))) return;
    if (receipt.state === "accepted" && "externalId" in receipt && action.type === "sendPrivate") {
      const { account, providerId, text } = drafted;
      const event = normalizedEvent.safeParse({
        kind: "message", platform: "instagram", workspaceId: account.workspaceId, accountId: account.accountId,
        externalEventId: digest("send-receipt:" + receipt.externalId), occurredAt: sentAt, visibility: "private",
        identityId: providerId, threadId: providerId, messageId: receipt.externalId, text,
        direction: "outgoing", messageType: "text", deliveryStatus: "sent", source: { ingestedVia: "sendReceipt" },
      });
      if (event.success) receiptEvent = await enqueueIntegrationEvent(tx, root, event.data, account.externalAccountId, account.connectionRevision ?? 0);
    }
    tx.update(status, { state: receipt.state, resolveAfter: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp(),
      ...("externalId" in receipt ? { providerMessageId: receipt.externalId } : {}) });
    if (receipt.state === "accepted" && action.type === "replyPublic") tx.update(drafted.resource, { replyStatus: "replied" });
    return receiptEvent;
  });
  if (queued) await processDueEvent(queued).catch(() => false);
  return receipt.state === "accepted" ? "Instagram accepted the reply."
    : receipt.state === "unknown" ? "Outcome unknown. Review Instagram before sending again." : "Instagram rejected the reply.";
}
