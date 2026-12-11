import "server-only";
import { z } from "zod";
import { externalId, normalizedEvent, type ConnectedAccount, type NormalizedEvent } from "../channels";
import { digest } from "../security";
import { instagramClient, instagramId, InstagramRequestError } from "./client";

export type InstagramSyncKind = "messages" | "comments";
const person = z.object({ id: instagramId, username: z.string().max(240).optional() });
const page = <T extends z.ZodType>(row: T) => z.object({
  data: z.array(row).max(25),
  paging: z.object({ next: z.string().optional(), cursors: z.object({ after: z.string().max(512).optional() }).optional() }).optional(),
});
const resourcePage = page(z.object({ id: externalId, media_product_type: z.string().optional() }));
const checkpoint = z.object({ outer: z.string().max(512).nullable(), inner: z.string().max(512).nullable(), index: z.number().int().min(0).max(25) });
const historyMessage = z.object({ id: externalId, created_time: z.string(), message: z.string().max(16000).optional(),
  from: person.optional(), to: z.object({ data: z.array(person).max(8) }).optional(),
  attachments: z.object({ data: z.array(z.object({ mime_type: z.string().max(100).optional() })).max(20) }).optional() });
const historyComment = z.object({ id: instagramId, timestamp: z.string(), text: z.string().max(16000), from: person.optional(),
  parent_id: instagramId.optional(), replies: z.object({ data: z.array(z.unknown()).max(1) }).optional() });
function after(paging?: z.infer<typeof resourcePage>["paging"]) {
  if (!paging?.next) return null;
  if (!paging.cursors?.after) throw Error("Instagram pagination is unavailable.");
  return paging.cursors.after;
}

export async function instagramHistory(client: ReturnType<typeof instagramClient>, account: ConnectedAccount, token: string, kind: InstagramSyncKind, cursor: string | null) {
  const current = cursor ? checkpoint.parse(JSON.parse(cursor)) : { outer: null, inner: null, index: 0 };
  const remoteId = instagramId.parse(account.externalAccountId);
  const events: NormalizedEvent[] = [];
  const scope = { platform: "instagram", workspaceId: account.workspaceId, accountId: account.accountId } as const;
  try {
    const outer = await client.api(kind === "messages" ? (client.unified ? remoteId : "me") + "/conversations" : remoteId + "/media", token, resourcePage, {
      limit: "5", ...(kind === "messages" ? { platform: "instagram", fields: "id" } : { fields: "id,media_product_type" }),
      ...(current.outer ? { after: current.outer } : {}),
    });
    const target = outer.data[current.index];
    let inner: string | null = null;
    if (target && kind === "messages") {
      const result = await client.api(target.id + "/messages", token, page(historyMessage), {
        fields: "id,created_time,message,from,to,attachments", limit: "10", ...(current.inner ? { after: current.inner } : {}),
      });
      for (const item of result.data) {
        if (!item.from || !item.to || item.to.data.length !== 1 || !Number.isFinite(Date.parse(item.created_time))) continue;
        const outgoing = item.from.id === remoteId;
        if (!outgoing && item.to.data[0].id !== remoteId) continue;
        const peer = outgoing ? item.to.data[0] : item.from;
        if (peer.id === remoteId) continue;
        events.push(normalizedEvent.parse({ ...scope, kind: "message", visibility: "private", externalEventId: digest("history:message:" + item.id),
          identityId: peer.id, ...(peer.username ? { username: peer.username } : {}), threadId: peer.id, messageId: item.id,
          messageType: item.attachments?.data.length ? "attachment" : "text", direction: outgoing ? "outgoing" : "incoming",
          text: item.message ?? "", occurredAt: new Date(item.created_time).toISOString(), source: { providerThread: target.id, ingestedVia: "history" } }));
      }
      inner = after(result.paging);
    }
    if (target && kind === "comments") {
      const result = await client.api(instagramId.parse(target.id) + "/comments", token, page(historyComment), {
        fields: "id,timestamp,text,from,parent_id,replies.limit(1){id}", limit: "10", ...(current.inner ? { after: current.inner } : {}),
      });
      for (const item of result.data) {
        if (!item.from || item.from.id === remoteId || !Number.isFinite(Date.parse(item.timestamp))) continue;
        events.push(normalizedEvent.parse({ ...scope, kind: "comment", visibility: "public", externalEventId: digest("history:comment:" + item.id),
          identityId: item.from.id, ...(item.from.username ? { username: item.from.username } : {}), mediaId: target.id, commentId: item.id,
          ...(item.parent_id ? { parentCommentId: item.parent_id } : {}), occurredAt: new Date(item.timestamp).toISOString(),
          mediaType: target.media_product_type === "REELS" ? "reel" : target.media_product_type === "FEED" ? "post" : "other",
          replyStatus: "unreplied", text: item.text, source: { timestampKind: "creation" } }));
      }
      inner = after(result.paging);
    }
    if (inner) return { events, next: JSON.stringify({ ...current, inner }) };
    if (current.index + 1 < outer.data.length) return { events, next: JSON.stringify({ ...current, inner: null, index: current.index + 1 }) };
    const next = after(outer.paging);
    return { events, next: next ? JSON.stringify({ outer: next, inner: null, index: 0 }) : null };
  } catch (error) {
    if (error instanceof InstagramRequestError && error.code === "rate_limited") throw error;
    throw Error("Instagram history page could not be imported.");
  }
}
