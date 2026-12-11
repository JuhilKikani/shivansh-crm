import { z } from "zod";
import { crmIdentity, readJson, CrmError } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";
import { id } from "@/lib/crm/resources";
import { FirebaseCrmRepository } from "@/lib/firebase/crm-repository";

const schema = z.object({ sourceId: id, kind: z.enum(["conversation", "comment"]) }).strict();

export async function POST(request: Request) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, true);
    const input = schema.parse(await readJson(request, 4096));
    const conversation = input.kind === "conversation";
    const doc = await context.root.collection(conversation ? "conversations" : "socialComments").doc(input.sourceId).get();
    if (!doc.exists || (conversation ? doc.get("channel") : doc.get("platform")) !== "instagram" || doc.get("deleted") ||
      doc.get("archived") || (context.staff.role === "sales_executive" && (!conversation || doc.get("assignedTo") !== context.staff.uid))) throw new CrmError(404, "Instagram source unavailable.");
    const attribution = conversation ? "Instagram DM" : doc.get("mediaType") === "reel" ? "Instagram Reel comment" : "Instagram post comment";
    const name = String(doc.get("displayName") || doc.get("username") || doc.get("name") || "Instagram enquiry").slice(0, 120);
    const conversationId = conversation ? doc.id : undefined;
    const lead = await new FirebaseCrmRepository(context).save("leads", { data: {
      name, customerId: doc.get("customerId"), ...(conversationId ? { conversationId } : {}),
      ...(doc.get("assignedTo") ? { assignedTo: doc.get("assignedTo") } : {}), source: attribution,
      sourceReferences: { channel: "instagram", accountId: doc.get("accountId"),
        ...(conversation ? { conversationId } : { commentId: doc.id, mediaId: doc.get("mediaId") }),
        externalIdentityId: doc.get("identityId"), interactionAt: doc.get("occurredAt") ?? doc.get("lastInboundAt") },
    } });
    return crmJson(lead, 201);
  });
}
