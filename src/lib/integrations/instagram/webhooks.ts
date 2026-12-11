import "server-only";
import { z } from "zod";
import { externalId, normalizedEvent, type ChannelAdapter, type NormalizedEvent } from "../channels";
import { digest, verifyMetaSignature } from "../security";
import { instagramId } from "./client";

const providerTime = z.union([z.number(), z.string().regex(/^\d{1,16}$/).transform(Number)]).pipe(z.number().positive());
const payload = z.object({ object: z.literal("instagram"), entry: z.array(z.object({
  id: instagramId, time: providerTime.optional(), messaging: z.array(z.unknown()).max(100).optional(),
  changes: z.array(z.unknown()).max(100).optional(),
})).min(1).max(32) });
const message = z.object({
  sender: z.object({ id: instagramId }), recipient: z.object({ id: instagramId }),
  timestamp: providerTime, read: z.object({ mid: externalId }).optional(),
  message: z.object({
    mid: externalId, text: z.string().max(16000).optional(), is_echo: z.boolean().optional(),
    is_self: z.boolean().optional(), is_deleted: z.boolean().optional(),
    attachments: z.array(z.object({ type: z.string().max(70) })).max(20).optional(),
  }).optional(),
});
const messageChange = z.object({ field: z.enum(["messages", "messaging_seen"]), value: z.unknown() });
const comment = z.object({ field: z.literal("comments"), value: z.object({
  id: instagramId, text: z.string().max(16000), parent_id: instagramId.optional(),
  from: z.object({ id: instagramId, username: z.string().max(240).optional(), self_ig_scoped_id: instagramId.optional() }),
  media: z.object({ id: instagramId, media_product_type: z.string().optional() }),
}) });
function timestamp(value?: number) {
  if (!value || !Number.isFinite(value)) return null;
  const epoch = value < 10_000_000_000 ? value * 1000 : value;
  if (epoch <= 0 || epoch > 8.64e15) return null;
  return new Date(epoch).toISOString();
}

const commentPilot = z.object({
  mediaId: instagramId,
  username: z.string().regex(/^[a-z0-9._]{1,30}$/),
  text: z.string().trim().min(1).max(500),
});
type InboundPilot = { accountId: string; message: string; comment?: z.infer<typeof commentPilot> };
export function instagramInboundPilot(env: NodeJS.ProcessEnv = process.env): InboundPilot | undefined {
  if (env.CRM_INSTAGRAM_INBOUND_PILOT !== "true") return undefined;
  const accountId = instagramId.parse(env.INSTAGRAM_INBOUND_TEST_ACCOUNT);
  const message = z.string().regex(/^Shivansh CRM inbound test [a-f0-9]{16}$/).parse(env.INSTAGRAM_INBOUND_TEST_TEXT);
  const fields = { mediaId: env.INSTAGRAM_INBOUND_TEST_COMMENT_MEDIA, username: env.INSTAGRAM_INBOUND_TEST_COMMENT_USERNAME,
    text: env.INSTAGRAM_INBOUND_TEST_COMMENT_TEXT };
  const comment = Object.values(fields).some(value => value !== undefined) ? commentPilot.parse(fields) : undefined;
  return { accountId, message, comment };
}

export function instagramWebhooks(secret: string, pilot?: InboundPilot): ChannelAdapter {
  const parse = (raw: Uint8Array) => payload.parse(JSON.parse(Buffer.from(raw).toString("utf8")));
  return {
    platform: "instagram",
    async verify(raw, headers) { return verifyMetaSignature(raw, headers.get("x-hub-signature-256"), Buffer.from(secret, "utf8")); },
    identifyAccounts(raw) { return parse(raw).entry.map(entry => entry.id); },
    normalize(raw, account) {
      const events: NormalizedEvent[] = [];
      const scope = { workspaceId: account.workspaceId, platform: "instagram", accountId: account.accountId } as const;
      for (const entry of parse(raw).entry.filter(item => item.id === account.externalAccountId)) {
        const wrappedMessages = (entry.changes ?? []).flatMap(change => {
          const parsed = messageChange.safeParse(change);
          return parsed.success ? [parsed.data.value] : [];
        });
        for (const candidate of [...(entry.messaging ?? []), ...wrappedMessages]) {
          const parsed = message.safeParse(candidate);
          if (!parsed.success) continue;
          const { sender, recipient, message: content, read } = parsed.data;
          const occurredAt = timestamp(parsed.data.timestamp);
          if (!occurredAt) continue;
          const isOutgoing = sender.id === entry.id || content?.is_echo === true || content?.is_self === true;
          if (!isOutgoing && recipient.id !== entry.id) continue;
          const identityId = isOutgoing ? recipient.id : sender.id;
          if (identityId === entry.id) continue;
          if (read || content?.is_deleted) {
            const resourceId = read?.mid ?? content?.mid;
            events.push(normalizedEvent.parse({ ...scope, kind: "signal", externalEventId: digest(JSON.stringify([read ? "read" : "deleted", resourceId, occurredAt])),
              occurredAt, signal: read ? "read" : "messageDeleted", threadId: identityId, resourceId }));
          } else if (content) {
            events.push(normalizedEvent.parse({ ...scope, kind: "message", visibility: "private", externalEventId: digest("message:" + content.mid),
              occurredAt, identityId, threadId: identityId, messageId: content.mid, text: content.text ?? "",
              direction: isOutgoing ? "outgoing" : "incoming", messageType: content.attachments?.length ? "attachment" : "text",
              deliveryStatus: isOutgoing ? "sent" : "received",
              ...(content.attachments?.length ? { source: { attachmentTypes: content.attachments.map(item => item.type).join(",").slice(0, 500) } } : {}),
            }));
          }
        }
        for (const candidate of entry.changes ?? []) {
          const parsed = comment.safeParse(candidate);
          const occurredAt = timestamp(entry.time);
          if (!parsed.success || !occurredAt) continue;
          const value = parsed.data.value;
          if (value.from.id === entry.id || value.from.id === value.from.self_ig_scoped_id) continue;
          events.push(normalizedEvent.parse({ ...scope, kind: "comment", visibility: "public", externalEventId: value.id,
            occurredAt, identityId: value.from.id, ...(value.from.username ? { username: value.from.username } : {}),
            mediaId: value.media.id, commentId: value.id, ...(value.parent_id ? { parentCommentId: value.parent_id } : {}),
            mediaType: value.media.media_product_type === "REELS" ? "reel" : value.media.media_product_type === "FEED" ? "post" : "other",
            replyStatus: "unreplied", text: value.text, source: { timestampKind: "notification" },
          }));
        }
      }
      if (!pilot) return events;
      if (account.externalAccountId !== pilot.accountId) return [];
      return events.filter(event => {
        if (event.kind === "message") return event.direction === "incoming" && event.text === pilot.message;
        return event.kind === "comment" && pilot.comment !== undefined && event.mediaId === pilot.comment.mediaId &&
          event.username?.toLowerCase() === pilot.comment.username && event.text === pilot.comment.text;
      });
    },
  };
}
