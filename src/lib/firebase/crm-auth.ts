import "server-only";
import { cookies } from "next/headers";
import { workspaceId } from "@/lib/crm/company";
import { readMembership } from "./workspaces";
import { adminContext } from "./admin";
import { sessionName } from "./session";

export class CrmError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export async function crmSession(request: Request, mutation: boolean) {
  const token = (await cookies()).get(sessionName)?.value;
  if (!token) throw new CrmError(401, "Sign in to access the CRM.");
  const context = adminContext();
  if (mutation && request.headers.get("origin") !== context.origin) throw new CrmError(403, "Request origin is not permitted.");
  const claims = await context.auth.verifySessionCookie(token, true).catch(() => null);
  if (!claims?.email_verified) throw new CrmError(401, "Your session has expired.");
  return { context, uid: claims.uid };
}

export async function crmIdentity(request: Request, mutation: boolean, allowArchived = false) {
  const { context, uid } = await crmSession(request, mutation);
  const values = new URL(request.url).searchParams.getAll("workspace");
  const workspace = workspaceId.safeParse(values[0]);
  if (values.length !== 1 || !workspace.success) throw new CrmError(400, "Specify one valid company workspace.");
  const member = await readMembership(uid, workspace.data, context);
  if (!member || (member.summary.archived && !allowArchived)) throw new CrmError(403, "An active workspace membership is required.");
  return { ...context, ...member, workspace: workspace.data };
}
export type CrmContext = Awaited<ReturnType<typeof crmIdentity>>;

export async function readJson(request: Request, max = 256_000) {
  const reader = request.body?.getReader();
  if (!reader) throw new CrmError(400, "A JSON body is required.");
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > max) {
      await reader.cancel();
      throw new CrmError(413, "Request exceeds the allowed size.");
    }
    body += decoder.decode(part.value, { stream: true });
  }
  try { return JSON.parse(body + decoder.decode()) as unknown; }
  catch { throw new CrmError(400, "Invalid JSON."); }
}
