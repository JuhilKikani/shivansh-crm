import { timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminContext } from "@/lib/firebase/admin";
import { workspaceId } from "@/lib/crm/company";
import { digest } from "@/lib/integrations/security";
import { processDueEvent } from "@/lib/integrations/event-engine";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { z } from "zod";

export async function POST(request: Request) {
  const secret = process.env.INSTAGRAM_WORKER_KEY ?? "";
  const provided = request.headers.get("Authorization") ?? "";
  if (!/^[0-9a-f]{64}$/i.test(secret) || provided.length > 128 ||
    !timingSafeEqual(Buffer.from(digest("Bearer " + secret)), Buffer.from(digest(provided)))) return new Response(null, { status: 404 });
  try {
    if (!instagramConfig() || process.env.CRM_INSTAGRAM_WEBHOOKS_ENABLED !== "true") return new Response(null, { status: 404 });
    const configured = z.array(workspaceId).min(1).max(4).parse(process.env.INSTAGRAM_WORKER_WORKSPACES?.split(",").map(value => value.trim()));
    const { db } = adminContext();
    const now = Date.now();
    const heartbeat = db.collection("integrationRuntime").doc("instagram");
    const claimed = await db.runTransaction(async tx => {
      const saved = await tx.get(heartbeat);
      if (saved.get("claimedUntil") > now) return false;
      tx.set(heartbeat, { claimedUntil: now + 25_000, seenAt: FieldValue.serverTimestamp(), workspaces: configured });
      return true;
    });
    if (!claimed) return Response.json({ processed: 0 });
    let processed = 0;
    for (const workspace of new Set(configured)) {
      const jobs = await db.doc("workspaces/" + workspace).collection("integrationEvents")
        .where("dueAt", "<=", now).orderBy("dueAt").limit(8).get();
      for (const job of jobs.docs) {
        if (job.get("platform") !== "instagram") continue;
        if (await processDueEvent(job.ref).catch(() => false)) processed++;
      }
      const expired = await db.doc("workspaces/" + workspace).collection("outgoingActions")
        .where("resolveAfter", "<=", now).orderBy("resolveAfter").limit(8).get();
      for (const action of expired.docs) {
        await db.runTransaction(async tx => {
          const current = await tx.get(action.ref);
          if (current.get("state") === "sending" && current.get("resolveAfter") <= now) {
            tx.update(action.ref, { state: "unknown", resolveAfter: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
          }
        });
      }
    }
    return Response.json({ processed });
  } catch { return new Response(null, { status: 503 }); }
}
