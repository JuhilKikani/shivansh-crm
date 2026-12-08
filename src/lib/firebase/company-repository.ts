import "server-only";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { companyProfile, type CompanyProfile } from "@/lib/crm/company";
import { membershipSchema } from "@/lib/auth-policy";
import { CrmError, type CrmContext } from "./crm-auth";
import { membershipIndex } from "./workspaces";

function audit(tx: Transaction, context: CrmContext, root: CrmContext["root"], action: string) {
  tx.create(root.collection("auditLogs").doc(), {
    actorId: context.staff.uid, workspaceId: root.id, resource: "companies", searchName: "companies",
    entityId: root.id, action, createdAt: FieldValue.serverTimestamp(), archived: false,
  });
}

export function editableCompany(context: Pick<CrmContext, "company" | "summary">, legacyZone?: unknown) {
  const saved = companyProfile.safeParse(context.company.get("profile"));
  const zone = companyProfile.shape.timezone.safeParse(legacyZone);
  if (saved.success) return legacyZone !== undefined && zone.success ? { ...saved.data, timezone: zone.data } : saved.data;
  return companyProfile.parse({ name: context.summary.name, slug: context.summary.id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "company",
    ...(zone.success && zone.data ? { timezone: zone.data } : {}) });
}

export async function manageCompany(context: CrmContext, command:
  | { action: "create"; profile: CompanyProfile }
  | { action: "profile"; profile: CompanyProfile; revision: number }
  | { action: "status"; status: "active" | "archived"; revision: number }) {
  const { db, staff } = context;
  const destination = command.action === "create" ? db.collection("workspaces").doc() : context.root;
  await db.runTransaction(async tx => {
    const settingsRef = destination.collection("settings").doc("workspace");
    const [company, actor, settings] = await tx.getAll(context.root, context.actor, settingsRef);
    const membership = membershipSchema.safeParse(actor.data());
    if (!membership.success || membership.data.role !== "admin") throw new CrmError(403, "Company administration is restricted.");
    if (command.action !== "profile" && actor.get("owner") !== true) throw new CrmError(403, "Company owner access is required.");
    if (company.get("status") === "archived" && command.action !== "status") throw new CrmError(403, "Activate the company before making changes.");
    const revision = Number(company.get("companyRevision") ?? 0);
    if (command.action !== "create" && command.revision !== revision) throw new CrmError(409, "The company changed. Refresh and retry.");
    const timestamp = FieldValue.serverTimestamp();
    if (command.action === "create") {
      tx.create(destination, { profile: command.profile, status: "active", companyRevision: 1, createdAt: timestamp, createdBy: staff.uid });
      if (command.profile.timezone !== "Asia/Kolkata") tx.create(settingsRef, { timezone: command.profile.timezone, revision: 1 });
      tx.create(destination.collection("users").doc(staff.uid), {
        ...membership.data, owner: true, searchName: membership.data.displayName.normalize("NFKC").toLowerCase(),
        revision: 1, createdAt: timestamp, createdBy: staff.uid, updatedAt: timestamp, updatedBy: staff.uid,
      });
      tx.set(membershipIndex(db, staff.uid), { workspaces: FieldValue.arrayUnion(destination.id) }, { merge: true });
      audit(tx, context, destination, "created");
      return;
    }
    if (command.action === "status") {
      if (company.get("status") === command.status) return;
      tx.set(destination, { status: command.status, companyRevision: revision + 1, updatedAt: timestamp, updatedBy: staff.uid }, { merge: true });
      audit(tx, context, destination, command.status === "archived" ? "archived" : "restored");
      return;
    }
    tx.set(destination, { profile: command.profile, companyRevision: revision + 1, updatedAt: timestamp, updatedBy: staff.uid }, { merge: true });
    if (settings.get("timezone") !== command.profile.timezone) {
      tx.set(settingsRef, { timezone: command.profile.timezone, revision: Number(settings.get("revision") ?? 0) + 1, updatedAt: timestamp, updatedBy: staff.uid }, { merge: true });
    }
    tx.create(destination.collection("companyProfileVersions").doc(String(revision + 1)), { profile: command.profile, createdAt: timestamp, createdBy: staff.uid });
    audit(tx, context, destination, "updated");
  });
  return { id: destination.id };
}
