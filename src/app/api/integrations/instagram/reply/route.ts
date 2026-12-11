import { z } from "zod";
import { crmIdentity, readJson } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";
import { internalAccountId } from "@/lib/integrations/channels";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { instagramId } from "@/lib/integrations/instagram/client";
import { sendInstagram } from "@/lib/integrations/instagram/outgoing";

const input = z.object({ resource: internalAccountId, type: z.enum(["sendPrivate", "replyPublic", "privateCommentReply"]),
  key: z.uuid(), catalogue: internalAccountId.optional(), text: z.string().max(1000) }).strict();

export async function POST(request: Request) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, true);
    const config = instagramConfig();
    if (!config?.outboundEnabled || context.emulator) return crmJson({ message: "Instagram sending is disabled." }, 403);
    const setting = process.env.INSTAGRAM_APPROVED_TEST_RECIPIENTS;
    if (!setting) return crmJson({ message: "Instagram sending requires approved test recipients." }, 403);
    const recipients = z.array(instagramId).min(1).max(10).parse(setting.split(",").map(value => value.trim()));
    const payload = input.parse(await readJson(request, 8192));
    const message = await sendInstagram(context.db, config, { ...payload, workspace: context.workspace, uid: context.staff.uid }, new Set(recipients));
    return crmJson({ message });
  });
}
