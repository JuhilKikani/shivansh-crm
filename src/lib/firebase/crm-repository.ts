import "server-only";
import { membershipIndex } from "./workspaces";
import { createHash } from "node:crypto";
import { FieldPath, FieldValue, Timestamp, type DocumentData, type DocumentReference, type DocumentSnapshot, type Query, type Transaction } from "firebase-admin/firestore";
import { z } from "zod";
import { membershipSchema } from "@/lib/auth-policy";
import { identityKeys, id, listInput, normalizeName, ownedResources, schemas, type CrmRow, type NestedKind, type Resource, type WritableResource } from "@/lib/crm/resources";
import { stages } from "@/lib/crm/domain";
import { nextBusinessDay } from "@/lib/crm/business-time";
import { dueFilters, languages, type DueFilter } from "@/lib/crm/resources";
import { initialCategories } from "@/lib/crm/resources";
import { catalogueHasLink } from "./catalogue-retrieval";
import { storageEnabled } from "./storage-config";
import type { Page } from "./repositories";
import { CrmError, type CrmContext } from "./crm-auth";

const versioned = new Set(["knowledgeBase", "trainingExamples"]);
const adminWrites = new Set(["users", "settings", "products", "catalogues", "productCategories", "knowledgeBase", "trainingExamples"]);
const terminal = new Set(["Lost", "Order Confirmed"]);
const stamp = () => FieldValue.serverTimestamp();
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

export function manager(context: CrmContext) { return context.staff.role !== "sales_executive"; }
function collection(context: CrmContext, resource: Resource) { return context.root.collection(resource); }
function assertAdmin(context: CrmContext) {
  if (context.staff.role !== "admin") throw new CrmError(403, "Administrator access is required.");
}
function assertRead(context: CrmContext, resource: Resource) {
  if (resource === "auditLogs" || resource === "settings" || resource === "trainingExamples") assertAdmin(context);
  if (resource === "users" && !manager(context)) throw new CrmError(403, "Team access is restricted.");
}
export function assertRecord(context: CrmContext, resource: Resource, data?: DocumentData) {
  assertRead(context, resource);
  if (!data || (resource === "notifications" && data.recipientId !== context.staff.uid)
    || (ownedResources.has(resource) && !manager(context) && data.assignedTo !== context.staff.uid)
    || (resource === "knowledgeBase" && context.staff.role !== "admin" && (data.approval !== "Approved" || !data.active || data.archived))) {
    throw new CrmError(404, "Record not found.");
  }
}
function output(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(output);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, output(child)]));
  return value;
}
export function row(snapshot: DocumentSnapshot): CrmRow {
  const data = snapshot.data() ?? {};
  const fields = Object.fromEntries(Object.entries(data).filter(([key]) => !["identityKeys", "searchName"].includes(key)));
  return { ...output(fields) as object, id: snapshot.id, revision: Number(data.revision ?? 0) };
}
function version(data: DocumentData | undefined, revision: number | undefined) {
  if (data && Number(data.revision ?? 0) !== revision) throw new CrmError(409, "This record changed. Reload before saving.");
}
async function currentActor(context: CrmContext, transaction: Transaction) {
  const [company, actor] = await transaction.getAll(context.root, context.actor);
  if (company.get("status") === "archived") throw new CrmError(403, "This company is archived.");
  const fresh = membershipSchema.safeParse(actor.data());
  if (!fresh.success || fresh.data.role !== context.staff.role) throw new CrmError(403, "Your access changed. Reload the workspace.");
}
function audit(context: CrmContext, tx: Transaction, resource: Resource, entityId: string, action: string, details: DocumentData = {}) {
  tx.create(collection(context, "auditLogs").doc(), {
    actorId: context.staff.uid, workspaceId: context.workspace, resource, entityId, action,
    searchName: normalizeName(resource), details, createdAt: stamp(),
  });
}
function notify(context: CrmContext, tx: Transaction, recipientId: string, resource: Resource, entityId: string, name: string) {
  tx.create(collection(context, "notifications").doc(), {
    recipientId, name, resource, entityId, read: false, searchName: normalizeName(name), createdAt: stamp(),
  });
}
function scoped(context: CrmContext, resource: Resource, query: Query = collection(context, resource)) {
  assertRead(context, resource);
  if (resource === "notifications") return query.where("recipientId", "==", context.staff.uid);
  if (ownedResources.has(resource) && !manager(context)) return query.where("assignedTo", "==", context.staff.uid);
  if (resource === "knowledgeBase" && context.staff.role !== "admin") return query.where("approval", "==", "Approved").where("active", "==", true);
  return query;
}
const cursorSchema = z.object({ scope: z.string(), key: z.string(), id });

async function page<T>(query: Query, key: string, ascending: boolean, token: string | undefined, scope: string, map: (snapshot: DocumentSnapshot) => T): Promise<Page<T>> {
  const direction = ascending ? "asc" : "desc";
  let request = key === "__name__" ? query.orderBy(FieldPath.documentId(), direction) : query.orderBy(key, direction).orderBy(FieldPath.documentId(), direction);
  if (token) {
    try {
      const cursor = cursorSchema.parse(JSON.parse(Buffer.from(token, "base64url").toString("utf8")));
      if (cursor.scope !== scope) throw Error();
      const boundary = ascending ? cursor.key : Timestamp.fromDate(new Date(cursor.key));
      request = key === "__name__" ? request.startAfter(cursor.id) : request.startAfter(boundary, cursor.id);
    } catch { throw new CrmError(400, "Invalid page cursor."); }
  }
  const result = await request.limit(26).get();
  const docs = result.docs.slice(0, 25);
  const last = docs.at(-1);
  const nextCursor = result.size > 25 && last
    ? Buffer.from(JSON.stringify({ scope, key: key === "__name__" ? last.id : output(last.get(key)), id: last.id })).toString("base64url")
    : undefined;
  return { items: docs.map(map), nextCursor };
}

export class FirebaseCrmRepository {
  constructor(private readonly context: CrmContext) {}
  async list(resource: Resource, input: z.infer<typeof listInput>) {
    const context = this.context;
    if (input.due) {
      if (resource !== "followUps" || input.state !== "active" || input.customerId || input.assignedTo || input.filter || input.q) throw new CrmError(400, "Select All follow-ups to combine search and assignment filters.");
      const scope = hash(JSON.stringify([context.workspace, context.staff.uid, context.staff.role, resource, input.due]));
      return page(await this.followUpQuery(input.due), "dueAt", true, input.cursor, scope, row);
    }
    let query = scoped(context, resource);
    if (input.channel || input.accountId) {
      if (resource !== "conversations") throw new CrmError(400, "Channel filtering is unavailable for this resource.");
      // Filter a bounded authorized page below so legacy threads without channel stay visible.
    }
    if (resource === "auditLogs" && input.auditAction) query = query.where("action", "==", input.auditAction);
    if (resource === "notifications" && input.notificationState) query = query.where("read", "==", input.notificationState === "read");
    if (input.leadDays || input.source) {
      if (resource !== "leads" || input.q || input.leadDays && input.source) throw new CrmError(400, "Select date, source or name search separately.");
      if (input.leadDays) query = query.where("createdAt", ">=", Timestamp.fromMillis(Date.now() - input.leadDays * 86400000));
      if (input.source) query = query.where("source", "==", input.source);
    }
    if (resource in schemas) {
      if (resource !== "users") {
        if (input.state !== "all") query = query.where("archived", "==", input.state === "archived");
        if (resource === "knowledgeBase" && context.staff.role !== "admin" && input.state !== "active") throw new CrmError(403, "Only approved active knowledge is available.");
      }
    }
    if (input.customerId) {
      if (!["conversations", "leads", "followUps"].includes(resource)) throw new CrmError(400, "Customer filtering is unavailable here.");
      await this.get("customers", input.customerId);
      query = query.where("customerId", "==", input.customerId);
    }
    if (input.assignedTo) {
      if (!ownedResources.has(resource) || !manager(context)) throw new CrmError(403, "Assignment filtering is restricted.");
      query = query.where("assignedTo", "==", input.assignedTo);
    }
    if (input.filter || input.value) {
      const filterable: Partial<Record<Resource, string[]>> = {
        leads: ["stage", "priority", "product"], customers: ["status", "language"], conversations: ["mode"],
        products: ["category", "availability"], knowledgeBase: ["category", "language", "approval"], trainingExamples: ["category", "language", "approval"],
      };
      if (!input.filter || !input.value || !filterable[resource]?.includes(input.filter)) throw new CrmError(400, "Unsupported CRM filter.");
      if (resource === "knowledgeBase" && context.staff.role !== "admin" && input.filter === "approval") throw new CrmError(403, "Approval filtering is restricted.");
      query = query.where(input.filter, "==", input.value);
    }
    const q = normalizeName(input.q ?? "");
    if (q && (input.auditAction || resource === "products" && input.filter === "availability")) throw new CrmError(400, "Use name search or this filter separately.");
    if (q) query = query.where("searchName", ">=", q).where("searchName", "<=", q + "\uf8ff");
    const scope = hash(JSON.stringify([context.workspace, context.staff.uid, context.staff.role, resource, q, input.state, input.customerId, input.assignedTo, input.filter, input.value, input.notificationState, input.leadDays, input.source, input.auditAction, input.channel, input.accountId]));
    const byId = Boolean(input.source || input.auditAction) || resource === "products" && input.filter === "availability" && !q || resource === "notifications" && Boolean(input.notificationState) && !q;
    const byName = Boolean(q) || resource === "users";
    const result = await page(query, byId ? "__name__" : byName ? "searchName" : "createdAt", byId || byName, input.cursor, scope, row);
    if (!input.channel && !input.accountId) return result;
    return { ...result, items: result.items.filter(item => (!input.channel || (item.channel ?? "internal") === input.channel) &&
      (!input.accountId || item.accountId === input.accountId)) };
  }

  private async businessTime(now = new Date()) {
    const configured = schemas.settings.shape.timezone.safeParse((await this.context.root.collection("settings").doc("workspace").get()).get("timezone"));
    return { now: now.toISOString(), end: nextBusinessDay(now, configured.success ? configured.data : "Asia/Kolkata") };
  }

  private async followUpQuery(filter: DueFilter, time?: { now: string; end: string }) {
    const active = scoped(this.context, "followUps").where("archived", "==", false);
    if (filter === "Completed" || filter === "Cancelled") return active.where("status", "==", filter);
    const { now, end } = time ?? await this.businessTime();
    const pending = active.where("status", "==", "Pending");
    if (filter === "Overdue") return pending.where("dueAt", "<", now);
    if (filter === "Upcoming") return pending.where("dueAt", ">=", end);
    return pending.where("dueAt", ">=", now).where("dueAt", "<", end);
  }

  async teamWorkload(staffId: string) {
    const context = this.context;
    if (!manager(context)) throw new CrmError(403, "Team access is restricted.");
    await this.get("users", staffId);
    const leads = collection(context, "leads").where("archived", "==", false).where("assignedTo", "==", staffId);
    const followUps = collection(context, "followUps").where("archived", "==", false).where("assignedTo", "==", staffId).where("status", "==", "Pending").orderBy("dueAt", "asc");
    const [assigned, confirmed, pending] = await Promise.all([leads.count().get(), leads.where("stage", "==", "Order Confirmed").count().get(), followUps.count().get()]);
    return { assigned: assigned.data().count, confirmed: confirmed.data().count, pending: pending.data().count };
  }

  async trainingSummary() {
    assertAdmin(this.context);
    const examples = collection(this.context, "trainingExamples").where("archived", "==", false);
    const count = async (query: Query) => (await query.count().get()).data().count;
    const summary = await Promise.all([
      count(examples),
      ...["Approved", "Draft", "Rejected"].map(approval => count(examples.where("approval", "==", approval))),
    ]);
    const [distribution, knowledge, instructions] = await Promise.all([
      Promise.all(languages.map(async language => [language, await count(examples.where("language", "==", language))] as const)),
      count(collection(this.context, "knowledgeBase").where("archived", "==", false).where("approval", "==", "Approved").where("active", "==", true)),
      this.list("knowledgeBase", { state: "active", q: "AI instructions · Approved", filter: "category", value: "Sales handling instructions" }),
    ]);
    return { counts: Object.fromEntries(["Total training examples", "Approved examples", "Draft examples", "Rejected examples"].map((label, index) => [label, summary[index]])), languages: Object.fromEntries(distribution), knowledge, instructions: instructions.items.find(item => item.name === "AI instructions · Approved") };
  }

  async followUpSummary() {
    const time = await this.businessTime();
    const counts = await Promise.all(dueFilters.map(async filter => {
      const query = await this.followUpQuery(filter, time);
      return [filter, (await query.orderBy("dueAt", "asc").count().get()).data().count] as const;
    }));
    return Object.fromEntries(counts);
  }

  async get(resource: Resource, recordId: string) {
    const snapshot = await collection(this.context, resource).doc(id.parse(recordId)).get();
    assertRecord(this.context, resource, snapshot.data());
    return row(snapshot);
  }

  async save(resource: WritableResource, input: { id?: string; revision?: number; data: unknown }) {
    const context = this.context;
    if (adminWrites.has(resource)) assertAdmin(context);
    const value: DocumentData = schemas[resource].parse(input.data);
    if (resource === "catalogues" && value.approvedForSharing && !catalogueHasLink(value)) throw new CrmError(400, "Add a valid catalogue link before approving it.");
    if (resource === "customers" && Boolean(value.instagramAccountId) !== Boolean(value.instagramScopedId)) {
      throw new CrmError(400, "Enter both Instagram account and scoped customer IDs, or leave both blank.");
    }
    const ref = resource === "settings" ? collection(context, resource).doc("workspace")
      : input.id ? collection(context, resource).doc(id.parse(input.id)) : collection(context, resource).doc();
    if (resource === "users" && !input.id) throw new CrmError(400, "Use staff provisioning to add members.");
    await context.db.runTransaction(async tx => {
      await currentActor(context, tx);
      const old = (await tx.get(ref)).data();
      if (input.id && !old && resource !== "settings") throw new CrmError(404, "Record not found.");
      if (old) {
        assertRecord(context, resource, old);
        if (old.archived) throw new CrmError(409, "This record is archived.");
        version(old, input.revision);
      }
      const data = Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));
      if (ownedResources.has(resource)) {
        const assignment = data.assignedTo || "";
        if (!manager(context) && assignment && assignment !== context.staff.uid) throw new CrmError(403, "You can only assign records to yourself.");
        data.assignedTo = manager(context) ? assignment : context.staff.uid;
        if (data.assignedTo && (await tx.get(collection(context, "users").doc(data.assignedTo))).data()?.status !== "active") {
          throw new CrmError(400, "Choose an active salesperson.");
        }
      }
      const related = async (kind: WritableResource, key: unknown) => {
        if (!key) return undefined;
        const snapshot = await tx.get(collection(context, kind).doc(id.parse(key)));
        const record = snapshot.data();
        assertRecord(context, kind, record);
        if (record?.archived) throw new CrmError(400, "An associated record is archived.");
        return record;
      };
      if (data.customerId) {
        if (old?.customerId && data.customerId !== old.customerId) throw new CrmError(409, "A record’s customer cannot be changed.");
        await related("customers", data.customerId);
      }
      if (resource === "leads" && data.sourceReferences) {
        const source = data.sourceReferences;
        if (source.conversationId && source.conversationId !== data.conversationId) throw new CrmError(400, "Source and lead conversation must match.");
        if (source.accountId) {
          const account = await tx.get(context.root.collection("socialAccounts").doc(id.parse(source.accountId)));
          if (account.get("platform") !== source.channel) throw new CrmError(400, "The source account is unavailable.");
        }
        if (source.commentId) {
          const comment = await tx.get(context.root.collection("socialComments").doc(id.parse(source.commentId)));
          if (!comment.exists || comment.get("accountId") !== source.accountId || comment.get("customerId") !== data.customerId) throw new CrmError(400, "The source comment is unavailable.");
        }
      }
      const thread = await related("conversations", data.conversationId);
      const lead = await related("leads", data.leadId);
      if ((thread && thread.customerId !== data.customerId) || (lead && lead.customerId !== data.customerId)) {
        throw new CrmError(400, "The related record belongs to a different customer.");
      }
      for (const productId of new Set<string>(data.productIds ?? [])) await related("products", productId);
      if (!storageEnabled() && Object.hasOwn(data, "files")) data.files = old?.files ?? [];
      for (const fileId of new Set<string>(storageEnabled() ? data.files ?? [] : [])) {
        const asset = (await tx.get(context.root.collection("assets").doc(fileId))).data();
        if (!asset || asset.resource !== resource || asset.entityId !== ref.id || asset.state !== "ready") throw new CrmError(400, "An attachment is unavailable.");
      }
      const guards: { ref: DocumentReference; keep: boolean }[] = [];
      if (resource === "customers") {
        const keys = identityKeys(schemas.customers.parse(value)).map(hash);
        data.identityKeys = keys;
        guards.push(...Array.from(new Set<string>([...(old?.identityKeys ?? []), ...keys]), key => ({
          ref: context.root.collection("customerIdentities").doc(key), keep: keys.includes(key),
        })));
      }
      if (resource === "leads") {
        const score = schemas.settings.parse({});
        const settings = (await tx.get(collection(context, "settings").doc("workspace"))).data();
        data.score = Math.min(100, (data.quantity ? (settings?.quantityPoints ?? score.quantityPoints) : 0)
          + (data.budget !== undefined ? (settings?.budgetPoints ?? score.budgetPoints) : 0)
          + (data.expectedDelivery ? (settings?.timelinePoints ?? score.timelinePoints) : 0));
        guards.push({ ref: context.root.collection("activeOpportunities").doc(data.customerId), keep: !terminal.has(data.stage) });
      }
      const guardSnapshots = await Promise.all(guards.map(entry => tx.get(entry.ref)));
      if (guards.some((entry, i) => entry.keep && guardSnapshots[i].exists && guardSnapshots[i].get("entityId") !== ref.id)) {
        throw new CrmError(409, resource === "customers" ? "Another customer uses this identity." : "This customer already has an active lead.");
      }
      if (resource === "users" && old?.owner === true && (data.role !== "admin" || data.status !== "active")) {
        throw new CrmError(403, "Company owner access can only be changed through an approved administrative migration.");
      }
      if (resource === "users" && old?.role === "admin" && old.status === "active" && (data.role !== "admin" || data.status !== "active")) {
        const admins = await tx.get(collection(context, "users").where("role", "==", "admin").where("status", "==", "active").limit(2));
        if (admins.size < 2) throw new CrmError(409, "Keep at least one active administrator.");
      }
      guards.forEach((entry, i) => {
        if (entry.keep) tx.set(entry.ref, { entityId: ref.id });
        else if (guardSnapshots[i].get("entityId") === ref.id) tx.delete(entry.ref);
      });
      const revision = Number(old?.revision ?? 0) + 1;
      if (resource === "knowledgeBase" && data.approval !== "Approved") data.active = false;
      if (resource === "followUps") data.dueAt = new Date(data.dueAt).toISOString();
      if (resource === "users" && old?.owner === true) data.owner = true;
      if (resource === "leads" && old?.sourceReferences && !data.sourceReferences) data.sourceReferences = old.sourceReferences;
      if (resource === "conversations") {
        for (const key of ["accountId", "accountName", "externalThreadId", "identityId", "visibility", "lastMessagePreview"]) {
          if (old?.[key] !== undefined) data[key] = old[key];
        }
        data.channel = old?.channel ?? "internal";
        data.lastActivityAt = old?.lastActivityAt ?? stamp();
      }
      const saved = {
        ...data, revision, archived: false, searchName: normalizeName(data.name ?? data.displayName ?? "Workspace settings"),
        createdAt: old?.createdAt ?? stamp(), createdBy: old?.createdBy ?? context.staff.uid,
        updatedAt: stamp(), updatedBy: context.staff.uid,
      };
      tx.set(ref, saved);
      if (versioned.has(resource)) tx.create(ref.collection("versions").doc(String(revision)), saved);
      const details: DocumentData = { fields: Object.keys(value).filter(key => JSON.stringify(old?.[key]) !== JSON.stringify(value[key])) };
      if (resource === "users") {
        tx.set(membershipIndex(context.db, ref.id), { workspaces: FieldValue.arrayUnion(context.workspace) }, { merge: true });
        details.role = { from: old?.role ?? null, to: data.role };
        details.status = { from: old?.status ?? null, to: data.status };
      }
      if (ownedResources.has(resource) && old?.assignedTo !== data.assignedTo) details.assignedTo = data.assignedTo;
      if (resource === "leads" && old?.stage !== data.stage) {
        tx.create(ref.collection("stageEvents").doc(), { from: old?.stage ?? null, to: data.stage, actorId: context.staff.uid, createdAt: stamp() });
        details.stage = data.stage;
      }
      if (ownedResources.has(resource)) {
        tx.create(ref.collection("activity").doc(), { action: old ? "updated" : "created", actorId: context.staff.uid, details, createdAt: stamp() });
      }
      audit(context, tx, resource, ref.id, old ? "updated" : "created", details);
      if (data.assignedTo && (old?.assignedTo !== data.assignedTo || resource === "leads" && old?.stage !== data.stage || resource === "followUps" && old?.dueAt !== data.dueAt)) {
        notify(context, tx, data.assignedTo, resource, ref.id, resource === "leads" ? "Lead assignment or stage updated" : resource === "followUps" ? data.dueAt <= new Date().toISOString() ? "Follow-up is due" : "Follow-up scheduled or reassigned" : "Record assigned");
      }
    });
    const saved = await ref.get();
    return row(saved);
  }

  async archive(resource: WritableResource, recordId: string, revision: number, archived: boolean) {
    const context = this.context;
    if (adminWrites.has(resource)) assertAdmin(context);
    if (resource === "settings" || resource === "users") throw new CrmError(400, "This record cannot be archived.");
    const ref = collection(context, resource).doc(recordId);
    await context.db.runTransaction(async tx => {
      await currentActor(context, tx);
      const data = (await tx.get(ref)).data();
      assertRecord(context, resource, data);
      version(data, revision);
      if (resource === "leads" && data?.customerId && !terminal.has(data.stage)) {
        const guard = context.root.collection("activeOpportunities").doc(data.customerId);
        const existing = (await tx.get(guard)).data();
        if (archived && existing?.entityId === ref.id) tx.delete(guard);
        if (!archived) {
          if (existing && existing.entityId !== ref.id) throw new CrmError(409, "This customer already has an active lead.");
          tx.set(guard, { entityId: ref.id });
        }
      }
      tx.update(ref, { archived, archivedAt: archived ? stamp() : null, archivedBy: archived ? context.staff.uid : null,
        updatedAt: stamp(), updatedBy: context.staff.uid, revision: revision + 1 });
      audit(context, tx, resource, ref.id, archived ? "archived" : "restored");
    });
  }

  async nested(resource: WritableResource, recordId: string, kind: NestedKind, cursor?: string) {
    await this.get(resource, recordId);
    if (kind === "versions") assertAdmin(this.context);
    if ((kind === "messages" && resource !== "conversations") || (kind === "stageEvents" && resource !== "leads") || (kind === "versions" && !versioned.has(resource)) || (["notes", "activity"].includes(kind) && !["customers", "leads", "conversations", "followUps"].includes(resource))) throw new CrmError(404, "History is unavailable.");
    const ref = collection(this.context, resource).doc(recordId).collection(kind);
    return page(ref, "createdAt", false, cursor, hash(JSON.stringify([this.context.workspace, this.context.staff.uid, resource, recordId, kind])), row);
  }

  async append(resource: WritableResource, recordId: string, kind: "notes" | "messages", payload: { text: string; key: string }) {
    const context = this.context;
    const ref = collection(context, resource).doc(recordId);
    const entry = ref.collection(kind).doc(hash(context.staff.uid + ":" + payload.key));
    await context.db.runTransaction(async tx => {
      await currentActor(context, tx);
      const parent = (await tx.get(ref)).data();
      assertRecord(context, resource, parent);
      if (kind === "messages" && (parent?.channel ?? "internal") !== "internal") throw new CrmError(403, "External messaging is unavailable.");
      if (parent?.archived) throw new CrmError(409, "This record is archived.");
      const previous = (await tx.get(entry)).data();
      if (previous) {
        if (previous.text !== payload.text) throw new CrmError(409, "This request ID was used for different content.");
        return;
      }
      tx.create(entry, { text: payload.text, senderType: "staff", actorId: context.staff.uid, createdAt: stamp(),
        ...(kind === "messages" ? { internalMessageId: entry.id, workspaceId: context.workspace, channel: "internal", visibility: "internal", direction: "outgoing", type: "text", deliveryStatus: "local", idempotencyKey: payload.key, timestamp: stamp() } : {}) });
      tx.update(ref, { updatedAt: stamp(), updatedBy: context.staff.uid, ...(resource === "conversations" ? { lastActivityAt: stamp() } : {}), ...(kind === "messages" ? { lastMessagePreview: payload.text.slice(0, 160) } : {}) });
      tx.create(ref.collection("activity").doc(), { action: kind === "notes" ? "note added" : "internal message stored", actorId: context.staff.uid, createdAt: stamp() });
      audit(context, tx, resource, recordId, kind === "notes" ? "note added" : "internal message stored");
    });
  }

  async markRead(recordId?: string) {
    const context = this.context;
    return context.db.runTransaction(async tx => {
      await currentActor(context, tx);
      const ref = collection(context, "notifications");
      if (recordId) {
        const snapshot = await tx.get(ref.doc(recordId));
        assertRecord(context, "notifications", snapshot.data());
        tx.update(snapshot.ref, { read: true, readAt: stamp() });
        return { hasMore: false };
      }
      const batch = await tx.get(ref.where("recipientId", "==", context.staff.uid).where("read", "==", false).limit(200));
      batch.docs.forEach(snapshot => tx.update(snapshot.ref, { read: true, readAt: stamp() }));
      return { hasMore: batch.size === 200 };
    });
  }

  async provision(email: string) {
    const context = this.context;
    assertAdmin(context);
    const user = await context.auth.getUserByEmail(email).catch(() => null);
    if (!user?.emailVerified || user.disabled) throw new CrmError(404, "Create and verify the Firebase Authentication account before granting access.");
    const ref = collection(context, "users").doc(user.uid);
    await context.db.runTransaction(async tx => {
      await currentActor(context, tx);
      if ((await tx.get(ref)).exists) throw new CrmError(409, "This account already has a workspace membership.");
      const name = user.displayName?.slice(0, 120) || email.slice(0, 120);
      tx.create(ref, { displayName: name, searchName: normalizeName(name), role: "sales_executive", status: "active", revision: 1, createdAt: stamp(), createdBy: context.staff.uid, updatedAt: stamp(), updatedBy: context.staff.uid });
      tx.set(membershipIndex(context.db, user.uid), { workspaces: FieldValue.arrayUnion(context.workspace) }, { merge: true });
      audit(context, tx, "users", user.uid, "provisioned");
    });
  }

  async dashboardOperations(days: number) {
    const context = this.context;
    const end = Date.now();
    const dayMs = 86400000;
    const from = Timestamp.fromMillis(end - days * dayMs);
    const leads = scoped(context, "leads").where("archived", "==", false);
    const conversations = scoped(context, "conversations").where("archived", "==", false);
    const cohort = leads.where("createdAt", ">=", from).orderBy("createdAt", "desc");
    const latest = async (query: Query) => (await query.limit(5).get()).docs.map(row);
    const time = await this.businessTime(new Date(end));
    const tasks = scoped(context, "followUps").where("archived", "==", false).where("status", "==", "Pending").orderBy("dueAt", "asc");
    const [threads, qualified, upcoming, overdue, activity, notices, sources, daily, weekly] = await Promise.all([
      latest(conversations.orderBy("createdAt", "desc")),
      latest(leads.where("stage", "==", "Qualified").orderBy("createdAt", "desc")),
      latest(tasks.where("dueAt", ">=", time.now)),
      latest(await this.followUpQuery("Overdue", time).then(query => query.orderBy("dueAt", "asc"))),
      latest(leads.orderBy("createdAt", "desc")),
      latest(scoped(context, "notifications").orderBy("createdAt", "desc")),
      cohort.select("source").limit(501).get(),
      trend(1, Math.min(days, 7)),
      trend(7, days),
    ]);
    async function trend(step: number, span: number) {
      const buckets = Array.from({ length: Math.ceil(span / step) }, (_, index) => Math.max(end - span * dayMs, end - (index + 1) * step * dayMs)).reverse();
      return Promise.all(buckets.map(async (start, index) => {
        const stop = buckets[index + 1] ?? end;
        const result = await leads.where("createdAt", ">=", Timestamp.fromMillis(start)).where("createdAt", "<", Timestamp.fromMillis(stop)).orderBy("createdAt", "desc").count().get();
        return { name: new Date(start).toISOString().slice(0, 10), value: result.data().count };
      }));
    }
    const bySource = new Map<string, number>();
    if (sources.size <= 500) for (const entry of sources.docs) {
      const key = String(entry.get("source") || "Unspecified");
      bySource.set(key, (bySource.get(key) ?? 0) + 1);
    }
    return {
      queues: { "Recent conversations": threads, "Recent qualified leads": qualified, "Upcoming follow-ups": upcoming, "Overdue follow-ups": overdue, "Sales team activity": activity, "Recent notifications": notices },
      trends: { "Daily lead enquiries": daily, "Weekly lead enquiries": weekly, "Lead sources": [...bySource].map(([name, value]) => ({ name, value })) },
      sourceLimitExceeded: sources.size > 500,
    };
  }

  async dashboard(days: number) {
    const context = this.context;
    const from = Timestamp.fromMillis(Date.now() - days * 86400000);
    const visible = (kind: Resource) => scoped(context, kind).where("archived", "==", false);
    const totals = visible("leads");
    const cohort = totals.where("createdAt", ">=", from);
    const tasks = visible("followUps").where("status", "==", "Pending");
    const now = new Date().toISOString();
    const counts = {
      customers: visible("customers"), leads: totals, periodLeads: cohort.orderBy("createdAt", "desc"), newLeads: cohort.where("stage", "==", "New Enquiry"),
      qualified: cohort.where("stage", "==", "Qualified"), hot: cohort.where("priority", "==", "Hot"), orders: cohort.where("stage", "==", "Order Confirmed"),
      pending: tasks, overdue: tasks.where("dueAt", "<", now),
      unread: collection(context, "notifications").where("recipientId", "==", context.staff.uid).where("read", "==", false),
    };
    const entries = await Promise.all(Object.entries(counts).map(async ([key, query]) => [key, (await query.count().get()).data().count] as const));
    const [categories, staff] = await Promise.all([
      collection(context, "productCategories").where("archived", "==", false).limit(20).get(),
      manager(context) ? collection(context, "users").where("status", "==", "active").limit(20).get() : Promise.resolve(null),
    ]);
    const productNames = [...new Set([...initialCategories, ...categories.docs.map(item => String(item.get("name")))])];
    const countGroup = (field: string, values: { key: string; name: string }[]) => Promise.all(values.map(async ({ key, name }) => ({
      name, value: (await cohort.where(field, "==", key).count().get()).data().count,
    })));
    const [stageCounts, productCounts, assignmentCounts] = await Promise.all([
      countGroup("stage", stages.map(key => ({ key, name: key }))),
      countGroup("product", productNames.map(key => ({ key, name: key }))),
      countGroup("assignedTo", staff ? staff.docs.map(item => ({ key: item.id, name: String(item.get("displayName")) })) : [{ key: context.staff.uid, name: context.staff.name }]),
    ]);
    return { totals: Object.fromEntries(entries), breakdowns: { "Sales stages": stageCounts, "Product interest": productCounts, "Team assignments": assignmentCounts } };
  }
}
