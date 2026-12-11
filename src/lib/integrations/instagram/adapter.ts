import "server-only";
import { z } from "zod";
import type { IntegrationAdapter, SendReceipt } from "../adapter-registry";
import type { ConnectedAccount } from "../channels";
import type { InstagramConfig } from "./config";
import { instagramClient, instagramId, InstagramRequestError } from "./client";
import { instagramWebhooks } from "./webhooks";

export function instagramAdapter(config: InstagramConfig, credentials: (account: ConnectedAccount) => Promise<string>, transport?: typeof fetch) {
  const client = instagramClient(config, transport);
  async function send(account: ConnectedAccount, recipient: { id: string } | { comment_id: string }, text: string): Promise<SendReceipt> {
    if (!config.outboundEnabled) return { state: "failed" };
    const token = await credentials(account);
    try {
      const response = await client.api(instagramId.parse(account.externalAccountId) + "/messages", token,
        z.object({ message_id: z.string().min(1) }), {}, "POST", { recipient, message: { text } });
      return { state: "accepted", externalId: response.message_id };
    } catch (error) {
      return { state: error instanceof InstagramRequestError && error.code !== "ambiguous" ? "failed" : "unknown" };
    }
  }
  const adapter = {
    ...instagramWebhooks(config.appSecret),
    enabled: ["receivePrivate", "sendPrivate", "receiveComments", "replyPublic", "privateCommentReply", "attachments", "readReceipts", "webhooks", "tokenRefresh"],
    authorize: async state => client.authorizationUrl(state),
    sendPrivate: (account, input) => send(account, { id: instagramId.parse(input.recipient) }, input.text),
    privateCommentReply: (account, input) => send(account, { comment_id: instagramId.parse(input.commentId) }, input.text),
    async replyPublic(account, input): Promise<SendReceipt> {
      if (!config.outboundEnabled) return { state: "failed" };
      const token = await credentials(account);
      try {
        const response = await client.api(instagramId.parse(input.commentId) + "/replies", token,
          z.object({ id: instagramId }), {}, "POST", { message: input.text });
        return { state: "accepted", externalId: response.id };
      } catch (error) {
        return { state: error instanceof InstagramRequestError && error.code !== "ambiguous" ? "failed" : "unknown" };
      }
    },
    normalizeError(error) {
      return error instanceof InstagramRequestError ? { code: error.code, ...(error.retryAt ? { retryAt: error.retryAt } : {}) }
        : { code: "transient" };
    },
  } satisfies IntegrationAdapter;
  return { adapter, client };
}
