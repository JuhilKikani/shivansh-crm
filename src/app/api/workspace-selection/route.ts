import { cookies } from "next/headers";
import { workspacePreference } from "@/lib/crm/company";
import { crmIdentity } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";

export function POST(request: Request) {
  return crmResponse(async () => {
    const { workspace } = await crmIdentity(request, true);
    (await cookies()).set(workspacePreference, workspace, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 90,
    });
    return crmJson({ ok: true });
  });
}
