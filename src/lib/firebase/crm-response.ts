import "server-only";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { classifyBackendError } from "@/lib/crm/backend-error";
import { CrmError } from "./crm-auth";

export function crmJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
export async function crmResponse(action: () => Promise<Response>) {
  const requestId = randomUUID();
  try {
    const response = await action();
    response.headers.set("X-Request-Id", requestId);
    return response;
  } catch (error) {
    const reply = (body: object, status: number) => {
      const response = crmJson({ ...body, requestId }, status);
      response.headers.set("X-Request-Id", requestId);
      return response;
    };
    if (error instanceof CrmError) {
      const code = ({ 401: "SIGN_IN_REQUIRED", 403: "ACCESS_DENIED", 404: "NOT_FOUND", 409: "CONFLICT", 429: "RATE_LIMIT" } as Record<number, string>)[error.status] ?? "CRM_REQUEST_REJECTED";
      return reply({ code, message: error.message }, error.status);
    }
    if (error instanceof ZodError) return reply({ code: "VALIDATION_ERROR", message: "Check the submitted fields.", issues: error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })) }, 400);
    const { status, code, message } = classifyBackendError(error);
    console.error("CRM backend failure", { requestId, code, status });
    return reply({ code, message }, status);
  }
}
