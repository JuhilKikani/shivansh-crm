"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { requireStaff, requireWorkspace } from "@/lib/firebase/session";
import { adminContext } from "@/lib/firebase/admin";
import { processDueEvent } from "@/lib/integrations/event-engine";

export async function recoverIntegrationEvents(workspace: string, eventId?: string) {
  await requireStaff("admin", workspace);
  const { root, company } = await requireWorkspace(workspace);
  const { emulator, projectId } = adminContext();
  if (!emulator || projectId !== "demo-shivansh" || company.get("synthetic") !== true) throw Error("Synthetic emulator workspace required.");
  const events = root.collection("integrationEvents");
  if (eventId) {
    if (!/^[a-f0-9]{64}$/.test(eventId)) throw Error("Invalid event.");
    const ref = events.doc(eventId);
    await ref.firestore.runTransaction(async tx => {
      const job = await tx.get(ref);
      if (job.get("state") !== "failed" || !["processing_failed", "lease_exhausted"].includes(job.get("errorCode")) ||
        job.get("manuallyRetriedAt") || !job.get("event")) return;
      tx.update(ref, { state: "retry", attempts: 0, dueAt: Date.now(), manuallyRetriedAt: FieldValue.serverTimestamp() });
    });
    await processDueEvent(ref).catch(() => false);
  } else {
    const jobs = await events.where("dueAt", "<=", Date.now()).orderBy("dueAt").limit(30).get();
    for (const job of jobs.docs) await processDueEvent(job.ref).catch(() => false);
  }
  revalidatePath("/w/" + workspace + "/integrations");
}
