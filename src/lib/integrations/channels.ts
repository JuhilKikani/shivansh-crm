import { z } from "zod";
import { workspaceId } from "@/lib/crm/company";

export const platforms = ["instagram", "facebook", "whatsapp", "youtube"] as const;
export const channels = [...platforms, "internal"] as const;
export type Platform = (typeof platforms)[number];
export type Channel = (typeof channels)[number];
export const channelNames: Record<Channel, string> = { instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp Business", youtube: "YouTube", internal: "Internal" };
export const capabilities = ["receivePrivate", "sendPrivate", "history", "receiveComments", "replyPublic", "privateCommentReply",
  "templates", "attachments", "delivery", "readReceipts", "webhooks", "polling", "sync", "tokenRefresh"] as const;
export type Capability = (typeof capabilities)[number];
export const plannedCapabilities: Record<Channel, readonly Capability[]> = {
  instagram: ["receivePrivate", "sendPrivate", "history", "receiveComments", "replyPublic", "privateCommentReply", "attachments", "readReceipts", "webhooks", "sync", "tokenRefresh"],
  facebook: ["receivePrivate", "sendPrivate", "history", "receiveComments", "replyPublic", "privateCommentReply", "attachments", "delivery", "readReceipts", "webhooks", "sync", "tokenRefresh"],
  whatsapp: ["receivePrivate", "sendPrivate", "templates", "attachments", "delivery", "readReceipts", "webhooks"],
  youtube: ["receiveComments", "replyPublic", "polling", "sync", "tokenRefresh"],
  internal: [],
};
export function channelAvailability(channel: Channel, capability: Capability) {
  return plannedCapabilities[channel].includes(capability)
    ? "Available after the channel integration is verified and enabled."
    : "This operation is outside the channel's supported scope.";
}

export const externalId = z.string().trim().regex(/^[A-Za-z0-9_.:@+-]{1,240}$/);
export const internalAccountId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).refine(value => !/^__.*__$/.test(value));
const route = { workspaceId, platform: z.enum(platforms), accountId: internalAccountId };
const instant = z.iso.datetime({ offset: true });
export const accountRecord = z.object({
  ...route, externalAccountId: externalId, name: z.string().trim().min(1).max(240), username: z.string().max(240).optional(),
  accountType: z.string().max(80).optional(), permissions: z.array(z.string().max(180)).max(100).default([]),
  status: z.enum(["disconnected", "connected", "expired", "error"]).default("disconnected"),
  providerBusinessId: externalId.optional(), providerConfigId: externalId.optional(),
  providerNamespace: externalId.optional(), connectionRevision: z.number().int().positive().optional(),
  connectedBy: internalAccountId.optional(), connectedAt: instant.optional(), revokedAt: instant.optional(),
  profileUrl: z.url({ protocol: /^https$/ }).optional(), automationEnabled: z.boolean().optional(), rateLimitedUntil: z.number().nonnegative().optional(),
  credentialRef: z.string().max(500).optional(), expiresAt: instant.optional(), lastSyncAt: instant.optional(),
  lastEventAt: instant.optional(), lastSuccessAt: instant.optional(), lastRefreshAt: instant.optional(), webhookSubscribedAt: instant.optional(), errorCode: z.string().max(100).optional(),
  enabledCapabilities: z.array(z.enum(capabilities)).max(capabilities.length).default([]),
}).strict();
export type ConnectedAccount = z.output<typeof accountRecord>;

export const channelIdentity = z.object({
  ...route, externalCustomerId: externalId, customerId: externalId.optional(), username: z.string().max(240).optional(),
  phone: z.string().max(50).optional(), profile: z.object({ displayName: z.string().max(240).optional() }).optional(),
  firstSeenAt: instant, lastSeenAt: instant,
}).strict();
export const sourceReferences = z.object({
  channel: z.enum(channels), accountId: externalId.optional(), conversationId: externalId.optional(),
  mediaId: externalId.optional(), commentId: externalId.optional(), externalIdentityId: externalId.optional(), interactionAt: instant.optional(), campaign: z.string().max(240).optional(),
}).strict();
export const leadSources = ["Manual", "Instagram DM", "Instagram Reel comment", "Instagram post comment", "Facebook Messenger",
  "Facebook Page comment", "WhatsApp", "YouTube video comment", "YouTube Shorts comment", "Other"] as const;

const eventBase = z.object({
  ...route, externalEventId: externalId, identityId: externalId, occurredAt: instant,
  username: z.string().max(240).optional(), displayName: z.string().max(240).optional(),
  text: z.string().max(16000), source: z.record(z.string().max(80), z.string().max(500)).optional(),
});
export const normalizedMessage = eventBase.extend({
  kind: z.literal("message"), platform: z.enum(["instagram", "facebook", "whatsapp"]),
  threadId: externalId, messageId: externalId, direction: z.enum(["incoming", "outgoing"]),
  messageType: z.enum(["text", "attachment", "template", "other"]),
  visibility: z.literal("private"), deliveryStatus: z.enum(["received", "sent", "delivered", "read", "failed"]).optional(),
}).strict();
export const normalizedComment = eventBase.extend({
  kind: z.literal("comment"), platform: z.enum(["instagram", "facebook", "youtube"]), visibility: z.literal("public"),
  mediaId: externalId, commentId: externalId, parentCommentId: externalId.optional(),
  mediaType: z.enum(["post", "reel", "short", "video", "other"]), replyStatus: z.enum(["unreplied", "replied"]),
  customerId: externalId.optional(), leadId: externalId.optional(),
}).strict();
export const normalizedSignal = z.object({
  ...route, kind: z.literal("signal"), externalEventId: externalId, occurredAt: instant,
  signal: z.enum(["echo", "delivered", "read", "messageDeleted", "commentDeleted", "interaction", "connectionChanged", "revoked", "unsupported"]),
  threadId: externalId.optional(), resourceId: externalId.optional(),
}).strict();
export const normalizedEvent = z.discriminatedUnion("kind", [normalizedMessage, normalizedComment, normalizedSignal]);
export type NormalizedEvent = z.output<typeof normalizedEvent>;

export interface ChannelAdapter {
  readonly platform: Platform;
  readonly namespace?: string;
  readonly syntheticOnly?: true;
  verify(rawBody: Uint8Array, headers: Headers): Promise<boolean>;
  identifyAccounts(rawBody: Uint8Array): readonly string[];
  normalize(rawBody: Uint8Array, account: Pick<ConnectedAccount, "workspaceId" | "platform" | "accountId" | "externalAccountId">): readonly NormalizedEvent[];
}
