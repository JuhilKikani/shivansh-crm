import { storageEnabled } from "@/lib/firebase/storage-config";
import { getApp } from "firebase-admin/app";
import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";
import { id } from "@/lib/crm/resources";
import { matchesFileType } from "@/lib/crm/file-types";
import { membershipSchema } from "@/lib/auth-policy";
import { CrmError, crmIdentity, type CrmContext } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";
import { FirebaseCrmRepository } from "@/lib/firebase/crm-repository";

const scope = z.object({ resource: z.enum(["products", "catalogues", "knowledgeBase", "trainingExamples"]), entityId: id });
const metadata = scope.extend({ name: z.string().trim().min(1).max(160).regex(/^[^/\\\x00-\x1f\x7f]+$/) });
const config = z.coerce.number().int().min(1024).max(4_000_000).default(3_000_000);

function bucket() {
  const host = process.env.STORAGE_EMULATOR_HOST;
  if (process.env.FIREBASE_USE_EMULATORS === "true" ? host !== "http://127.0.0.1:19199" : host || process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    throw new CrmError(503, "Storage configuration is unavailable.");
  }
  const name = z.string().regex(/^[a-z0-9][a-z0-9.-]+$/).parse(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);
  return getStorage(getApp()).bucket(name);
}
async function rateLimit(context: CrmContext) {
  const minute = Math.floor(Date.now() / 60_000);
  const ref = context.root.collection("requestLimits").doc("assets-" + context.staff.uid);
  await context.db.runTransaction(async tx => {
    const [company, actor] = await tx.getAll(context.root, context.actor);
    if (company.get("status") === "archived") throw new CrmError(403, "This company is archived.");
    const member = membershipSchema.safeParse(actor.data());
    if (!member.success || member.data.role !== "admin") throw new CrmError(403, "Administrator access is required.");
    const previous = (await tx.get(ref)).data();
    const count = previous?.minute === minute ? Number(previous.count) : 0;
    if (count >= 12) throw new CrmError(429, "Too many file operations. Try again in a minute.");
    tx.set(ref, { minute, count: count + 1 });
  });
}
async function bytes(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new CrmError(400, "Choose a file to upload.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > limit) {
      await reader.cancel();
      throw new CrmError(413, "The file exceeds the upload limit.");
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}

export function POST(request: Request) {
  return crmResponse(async () => {
    if (!storageEnabled()) throw new CrmError(404, "Firebase Storage is disabled.");
    const context = await crmIdentity(request, true);
    await rateLimit(context);
    const { resource, entityId, name } = metadata.parse(Object.fromEntries(new URL(request.url).searchParams));
    const record = await new FirebaseCrmRepository(context).get(resource, entityId);
    if (record.archived) throw new CrmError(409, "Restore the record before attaching a file.");
    const mime = request.headers.get("content-type") || "";
    if (resource === "products" && !mime.startsWith("image/")) throw new CrmError(415, "Product attachments must be images.");
    const data = await bytes(request, config.parse(process.env.CRM_UPLOAD_MAX_BYTES));
    if (!matchesFileType(data, mime)) throw new CrmError(415, "Choose a valid JPG, PNG, WebP or PDF.");
    const asset = context.root.collection("assets").doc();
    const path = "workspaces/" + context.workspace + "/private/" + asset.id;
    const file = bucket().file(path);
    await file.save(data, { resumable: false, metadata: { contentType: mime, cacheControl: "private, no-store" } });
    try {
      await context.db.runTransaction(async tx => {
        const parent = context.root.collection(resource).doc(entityId);
        const [company, actor] = await tx.getAll(context.root, context.actor);
        if (company.get("status") === "archived") throw new CrmError(403, "This company is archived.");
        const member = membershipSchema.safeParse(actor.data());
        const latest = (await tx.get(parent)).data();
        if (!member.success || member.data.role !== "admin") throw new CrmError(403, "Administrator access is required.");
        if (!latest || latest.archived || (latest.files?.length ?? 0) >= 12) throw new CrmError(409, "This record cannot accept another attachment.");
        tx.create(asset, { resource, entityId, name, mime, size: data.length, state: "ready", createdAt: FieldValue.serverTimestamp(), createdBy: context.staff.uid });
        tx.update(parent, { files: FieldValue.arrayUnion(asset.id), revision: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp(), updatedBy: context.staff.uid });
      });
    } catch (error) {
      await file.delete({ ignoreNotFound: true }).catch(() => undefined);
      throw error;
    }
    return crmJson({ id: asset.id, name, mime, size: data.length }, 201);
  });
}

export function GET(request: Request) {
  return crmResponse(async () => {
    if (!storageEnabled()) throw new CrmError(404, "Firebase Storage is disabled.");
    const context = await crmIdentity(request, false);
    const assetId = id.parse(new URL(request.url).searchParams.get("id"));
    const record = (await context.root.collection("assets").doc(assetId).get()).data();
    if (!record || record.state !== "ready") throw new CrmError(404, "File not found.");
    const { resource, entityId } = scope.parse(record);
    const parent = await new FirebaseCrmRepository(context).get(resource, entityId);
    if (!Array.isArray(parent.files) || !parent.files.includes(assetId)) throw new CrmError(404, "File not found.");
    const [data] = await bucket().file("workspaces/" + context.workspace + "/private/" + assetId).download();
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": record.mime,
        "Content-Disposition": (record.mime === "application/pdf" ? "attachment" : "inline") + "; filename*=UTF-8''" + encodeURIComponent(record.name).replace(/'/g, "%27"),
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
      },
    });
  });
}

export function DELETE(request: Request) {
  return crmResponse(async () => {
    if (!storageEnabled()) throw new CrmError(404, "Firebase Storage is disabled.");
    const context = await crmIdentity(request, true);
    await rateLimit(context);
    const assetId = id.parse(new URL(request.url).searchParams.get("id"));
    const ref = context.root.collection("assets").doc(assetId);
    await context.db.runTransaction(async tx => {
      const [company, actor] = await tx.getAll(context.root, context.actor);
    if (company.get("status") === "archived") throw new CrmError(403, "This company is archived.");
    const member = membershipSchema.safeParse(actor.data());
      const asset = (await tx.get(ref)).data();
      if (!member.success || member.data.role !== "admin") throw new CrmError(403, "Administrator access is required.");
      if (!asset) throw new CrmError(404, "File not found.");
      if (asset.state === "deleting") return;
      const { resource, entityId } = scope.parse(asset);
      const parent = context.root.collection(resource).doc(entityId);
      tx.update(parent, { files: FieldValue.arrayRemove(assetId), revision: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp(), updatedBy: context.staff.uid });
      tx.update(ref, { state: "deleting" });
    });
    await bucket().file("workspaces/" + context.workspace + "/private/" + assetId).delete({ ignoreNotFound: true });
    await ref.delete();
    return crmJson({ ok: true });
  });
}
