import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { accountRecord, internalAccountId } from "./channels";
import { workspaceId } from "@/lib/crm/company";
import { evaluateSend, type Decision } from "./policy";
import { digest } from "./security";
import { shareableCatalogue } from "@/lib/crm/catalogue-links";

const requestSchema = z.object({
  workspace: workspaceId, uid: internalAccountId, accountId: internalAccountId, conversationId: internalAccountId,
  action: z.enum(["sendPrivate", "privateCommentReply", "replyPublic", "templates"]), actor: z.enum(["human", "automatic"]),
  key: z.string().min(1).max(200), text: z.string().max(4096), catalogueId: internalAccountId.optional(),
  productId: internalAccountId.optional(), language: z.string().max(50).optional(),
}).strict();
type Request = z.infer<typeof requestSchema>;
type Outcome = "accepted" | "unknown" | "failed";

// Synthetic sink models transport results locally. There is no provider network client.
export async function syntheticOutgoing(db: Firestore, request: Request, phase: "draft" | "queue" | "execute" | "cancel", outcome: Outcome = "accepted") {
  if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080" || !getApps().some(app => app.options.projectId === "demo-shivansh" && getFirestore(app) === db)) throw Error("Synthetic execution requires the local emulator.");
  const input = requestSchema.parse(request);
  const root = db.collection("workspaces").doc(input.workspace);
  const action = root.collection("outgoingActions").doc(digest(JSON.stringify([input.accountId, input.uid, input.key])));
  return db.runTransaction(async tx => {
    const [company, member, accountDoc, thread, controls, existing] = await tx.getAll(root,
      root.collection("users").doc(input.uid), root.collection("socialAccounts").doc(input.accountId),
      root.collection("conversations").doc(input.conversationId), root.collection("settings").doc("workspace"), action);
    const account = accountRecord.parse(accountDoc.data());
    if (!company.exists || company.get("status") === "archived" || member.get("status") !== "active" ||
      !["admin", "sales_manager", "sales_executive"].includes(member.get("role")) ||
      (member.get("role") === "sales_executive" && thread.get("assignedTo") !== input.uid) ||
      thread.get("archived") === true || thread.get("accountId") !== input.accountId || thread.get("channel") !== account.platform ||
      account.workspaceId !== root.id || account.accountId !== input.accountId) throw Error("Action unavailable.");
    const fingerprint = digest(JSON.stringify(input));
    if (existing.exists && existing.get("fingerprint") !== fingerprint) throw Error("Action conflict.");
    const previous = existing.get("state") as string | undefined;
    if (phase === "cancel") {
      if (previous !== "draft" && previous !== "queued") return previous ?? "cancelled";
      tx.update(action, { state: "cancelled", updatedAt: FieldValue.serverTimestamp() });
      return "cancelled";
    }
    if (phase === "execute" && !existing.exists) throw Error("Unknown action.");
    if (previous && !(phase === "queue" && previous === "draft") && !(phase === "execute" && previous === "queued")) return previous;
    if (phase === "draft") {
      tx.create(action, { fingerprint, accountId: input.accountId, conversationId: input.conversationId, actorId: input.uid,
        state: "draft", simulated: true, updatedAt: FieldValue.serverTimestamp() });
      return "draft";
    }
    const customer = await tx.get(root.collection("customers").doc(internalAccountId.parse(thread.get("customerId"))));
    const publicAction = input.action === "replyPublic";
    const visibilityValid = publicAction ? thread.get("visibility") === "public" : thread.get("visibility") === "private";
    const syntheticVerdict: Decision | undefined = !account.permissions.includes("fixture.send")
      ? { code: "permission_required", reason: "The synthetic send grant is required." }
      : visibilityValid && thread.get("syntheticPolicyAllowed") === true &&
      customer.get("optIn") === true && thread.get("syntheticWindowExpiresAt") > Date.now()
      ? { code: "allowed", reason: "Synthetic policy approved." } : undefined;
    const decision = evaluateSend({
      account, action: input.action, actor: input.actor, workspaceActive: true,
      optedOut: !customer.exists || customer.get("optOut") !== false, emergencyStop: controls.get("emergencyStop") !== false,
      automationEnabled: controls.get("automationPreference"), platformAutomation: controls.get("channelAutomationDrafts")?.[account.platform],
      accountAutomation: accountDoc.get("automationEnabled"), humanTakeover: thread.get("mode") !== "AI Automatic",
      rateLimited: typeof account.rateLimitedUntil !== "number" || account.rateLimitedUntil > Date.now(), providerDecision: syntheticVerdict,
    });
    let catalogueUrl: string | null = null;
    if (input.catalogueId) {
      const catalogue = await tx.get(root.collection("catalogues").doc(input.catalogueId));
      const parsed = shareableCatalogue({ ...catalogue.data(), id: catalogue.id });
      if (!parsed || !input.productId || !catalogue.get("productIds")?.includes(input.productId) ||
        (parsed.language && parsed.language !== input.language)) throw Error("Catalogue unavailable.");
      catalogueUrl = parsed.url;
    }
    if (!input.text.trim() && !catalogueUrl) throw Error("Action content required.");
    const state = decision.code !== "allowed" ? "denied" : phase === "queue" ? "queued" : outcome;
    tx.set(action, { fingerprint, accountId: input.accountId, conversationId: input.conversationId, actorId: input.uid,
      state, policy: decision.code, catalogueUrl, simulated: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return state;
  });
}
