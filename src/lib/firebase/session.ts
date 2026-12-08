import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { canAccess, isDemoMode, type Staff } from "@/lib/auth-policy";
import { workspacePreference } from "@/lib/crm/company";
import { adminContext } from "./admin";
import { emulatorClient, firebaseRequested } from "./config";
import { listMemberships, readMembership } from "./workspaces";

export const SESSION_AGE = 60 * 60 * 24 * 3;
export const sessionName = process.env.NODE_ENV === "production" ? "__Host-shivansh-session" : "shivansh-session";
export const demoMode = isDemoMode(process.env.NODE_ENV, firebaseRequested || emulatorClient
  || Boolean(process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_WORKSPACE_ID || process.env.FIREBASE_USE_EMULATORS === "true"));

export const findStaff = async (uid: string) => (await listMemberships(uid)).find(member => !member.summary.archived || member.staff.owner)?.staff ?? null;

export const sessionUid = cache(async () => {
  const token = (await cookies()).get(sessionName)?.value;
  if (!token) redirect("/login");
  const claims = await adminContext().auth.verifySessionCookie(token, true).catch(() => null);
  if (!claims?.email_verified) redirect("/login");
  return claims.uid;
});

const membershipsForSession = cache(async () => listMemberships(await sessionUid()));
export const sessionCompanies = async () => (await membershipsForSession()).map(member => member.summary);

export async function preferredWorkspace() {
  const memberships = await membershipsForSession();
  const preferred = (await cookies()).get(workspacePreference)?.value;
  const active = memberships.filter(member => !member.summary.archived);
  const selected = active.find(member => member.staff.workspace === preferred)
    ?? active.find(member => member.staff.workspace === adminContext().bootstrapWorkspace) ?? active[0] ?? memberships[0];
  if (!selected) redirect("/unauthorized");
  return selected.summary;
}

export const requireWorkspace = cache(async (workspace: string) => {
  if (demoMode) redirect("/dashboard");
  const member = await readMembership(await sessionUid(), workspace);
  if (!member) redirect("/unauthorized");
  return member;
});

export async function requireStaff(access: "staff" | "manager" | "admin" = "staff", workspace?: string, allowArchived = false): Promise<Staff> {
  if (!workspace && demoMode) {
    if ((await cookies()).get("shivansh-demo-closed")?.value === "1") redirect("/login");
    return { uid: "demo", workspace: "demo", name: "Demo Admin", role: "admin", demo: true };
  }
  const { staff, summary } = await requireWorkspace(workspace ?? (await preferredWorkspace()).id);
  if (summary.archived && !allowArchived) redirect("/w/" + staff.workspace + "/companies");
  if (!canAccess(staff.role, access)) redirect("/unauthorized");
  return staff;
}
