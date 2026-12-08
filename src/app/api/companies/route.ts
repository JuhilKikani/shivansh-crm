import { z } from "zod";
import { companyProfile } from "@/lib/crm/company";
import { editableCompany, manageCompany } from "@/lib/firebase/company-repository";
import { crmIdentity, readJson } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";
import { listMemberships } from "@/lib/firebase/workspaces";

const revision = z.number().int().nonnegative();
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), profile: companyProfile }).strict(),
  z.object({ action: z.literal("profile"), profile: companyProfile, revision }).strict(),
  z.object({ action: z.literal("status"), status: z.enum(["active", "archived"]), revision }).strict(),
]);

export function GET(request: Request) {
  return crmResponse(async () => {
    const { staff } = await crmIdentity(request, false, true);
    const memberships = await listMemberships(staff.uid);
    return crmJson(memberships.map(member => ({ ...member.summary, role: member.staff.role,
      revision: member.staff.owner ? Number(member.company.get("companyRevision") ?? 0) : undefined,
      profile: member.staff.role === "admin" && !member.summary.archived ? editableCompany(member) : undefined })));
  });
}

export function POST(request: Request) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, true, true);
    const input = command.parse(await readJson(request, 32_000));
    return crmJson(await manageCompany(context, input), input.action === "create" ? 201 : 200);
  });
}
