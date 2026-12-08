import "server-only";
import type { DocumentData } from "firebase-admin/firestore";
import { membershipSchema } from "@/lib/auth-policy";
import { companyProfile, workspaceId, type CompanySummary } from "@/lib/crm/company";
import { adminContext } from "./admin";

export function membershipIndex(db: ReturnType<typeof adminContext>["db"], uid: string) {
  return db.collection("workspaceMemberships").doc(uid);
}

export function companySummary(id: string, data: DocumentData | undefined, owner: boolean): CompanySummary {
  const legacyName = id === "shivansh-development" ? "Shivansh Embro" : id;
  const profile = companyProfile.safeParse(data?.profile);
  return { id, name: profile.data?.name ?? legacyName, logoUrl: profile.data?.logoUrl ?? "",
    accent: profile.data?.accent ?? "#0f766e", archived: data?.status === "archived", owner };
}

export async function readMembership(uid: string, workspace: string, context = adminContext()) {
  if (!workspaceId.safeParse(workspace).success) return null;
  const root = context.db.collection("workspaces").doc(workspace);
  const actor = root.collection("users").doc(uid);
  const [company, member] = await context.db.getAll(root, actor);
  const parsed = membershipSchema.safeParse(member.data());
  if (!parsed.success || !company.exists) return null;
  const owner = member.get("owner") === true && parsed.data.role === "admin";
  if (company.get("status") === "archived" && !owner) return null;
  return { root, actor, company, summary: companySummary(workspace, company.data(), owner),
    staff: { uid, workspace, name: parsed.data.displayName, role: parsed.data.role, demo: false, owner } };
}

export async function listMemberships(uid: string) {
  const context = adminContext();
  const ids: unknown = (await membershipIndex(context.db, uid).get()).get("workspaces");
  const candidates = new Set([context.bootstrapWorkspace, ...(Array.isArray(ids) ? ids.filter((value): value is string => workspaceId.safeParse(value).success) : [])]);
  const memberships = await Promise.all(Array.from(candidates, workspace => readMembership(uid, workspace, context)));
  return memberships.filter(member => member !== null).sort((a, b) => a.summary.name.localeCompare(b.summary.name));
}
