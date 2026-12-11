import { instagramConfig } from "@/lib/integrations/instagram/config";
import { findApprovedCatalogues } from "@/lib/firebase/catalogue-retrieval";
import { z } from "zod";
import { changeInput, id, listInput, nestedKinds, noteParents, resourceKey, schemas } from "@/lib/crm/resources";
import { CrmError, crmIdentity, readJson } from "@/lib/firebase/crm-auth";
import { FirebaseCrmRepository } from "@/lib/firebase/crm-repository";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";

type Route = { params: Promise<{ resource: string }> };
const target = z.object({ id: id.optional(), kind: z.enum(nestedKinds).optional(), days: z.coerce.number().int().min(1).max(365).default(30) });
const mutation = z.discriminatedUnion("action", [
  changeInput.extend({ action: z.literal("save") }),
  z.object({ action: z.literal("archive"), id, revision: z.number().int().nonnegative(), archived: z.boolean() }).strict(),
  z.object({ action: z.enum(["notes", "messages"]), id, key: id, text: z.string().trim().min(1).max(6000) }).strict(),
  z.object({ action: z.literal("read"), id: id.optional() }).strict(),
  z.object({ action: z.literal("provision"), email: z.email().max(254) }).strict(),
]);

export async function GET(request: Request, route: Route) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, false);
    const repository = new FirebaseCrmRepository(context);
    const { resource } = await route.params;
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const { id: recordId, kind, days } = target.parse(query);
    if (resource === "connected-accounts") {
      const accounts = await context.root.collection("socialAccounts").where("status", "==", "connected").limit(50).get();
      return crmJson(accounts.docs.filter(doc => !doc.get("revokedAt") && doc.get("workspaceId") === context.workspace)
        .map(doc => ({ id: doc.id, name: String(doc.get("name") ?? doc.id), manualReply: doc.get("platform") === "instagram" &&
          Boolean(instagramConfig()?.outboundEnabled) && doc.get("enabledCapabilities")?.includes("sendPrivate") === true })));
    }
    if (resource === "catalogue-sharing") return crmJson(await findApprovedCatalogues(context, { productId: query.productId, category: query.category, language: query.language }));
    if (resource === "team-workload") return crmJson(await repository.teamWorkload(id.parse(recordId)));
    if (resource === "training-summary") return crmJson(await repository.trainingSummary());
    if (resource === "follow-up-summary") return crmJson(await repository.followUpSummary());
    if (resource === "dashboard-operations") return crmJson(await repository.dashboardOperations(Math.min(days, 90)));
    if (resource === "dashboard") return crmJson(await repository.dashboard(days));
    if (!resourceKey(resource)) throw new CrmError(404, "Resource not found.");
    if (kind && recordId && resource !== "auditLogs" && resource !== "notifications") {
      return crmJson(await repository.nested(resource, recordId, kind, listInput.parse(query).cursor));
    }
    if (recordId) return crmJson(await repository.get(resource, recordId));
    return crmJson(await repository.list(resource, listInput.parse(resource === "users" ? { ...query, state: "all" } : query)));
  });
}

export async function POST(request: Request, route: Route) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, true);
    const repository = new FirebaseCrmRepository(context);
    const { resource } = await route.params;
    if (!resourceKey(resource)) throw new CrmError(404, "Resource not found.");
    const command = mutation.parse(await readJson(request));
    if (command.action === "read" && resource === "notifications") {
      return crmJson({ ok: true, ...await repository.markRead(command.id) });
    }
    if (command.action === "provision" && resource === "users") {
      await repository.provision(command.email);
      return crmJson({ ok: true }, 201);
    }
    if (resource === "auditLogs" || resource === "notifications" || !Object.hasOwn(schemas, resource)) throw new CrmError(405, "This resource cannot be edited.");
    if (command.action === "save") {
      const { id, revision, data } = command;
      return crmJson(await repository.save(resource, { id, revision, data }), id ? 200 : 201);
    }
    if (command.action === "archive") {
      await repository.archive(resource, command.id, command.revision, command.archived);
      return crmJson({ ok: true });
    }
    if ((command.action === "notes" && noteParents.some(parent => parent === resource)) || (command.action === "messages" && resource === "conversations")) {
      await repository.append(resource, command.id, command.action, command);
      return crmJson({ ok: true }, 201);
    }
    throw new CrmError(405, "This action is unavailable for the resource.");
  });
}
