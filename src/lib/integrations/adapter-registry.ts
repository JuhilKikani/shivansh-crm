import "server-only";
import { plannedCapabilities, type ChannelAdapter, type Platform, type Capability, type ConnectedAccount, type NormalizedEvent } from "./channels";

export class IntegrationError extends Error {
  constructor(readonly code: "unsupported" | "not_configured" | "permission_required" | "unavailable") {
    super(code);
  }
}
export type SendReceipt = { state: "accepted"; externalId: string } | { state: "unknown" | "failed" };
export interface IntegrationAdapter extends ChannelAdapter {
  enabled: readonly Capability[];
  sendPrivate?(account: ConnectedAccount, input: { recipient: string; text: string; actionId: string }): Promise<SendReceipt>;
  replyPublic?(account: ConnectedAccount, input: { commentId: string; text: string; actionId: string }): Promise<SendReceipt>;
  privateCommentReply?(account: ConnectedAccount, input: { commentId: string; text: string; actionId: string }): Promise<SendReceipt>;
  sendTemplate?(account: ConnectedAccount, input: { recipient: string; template: string; language: string; actionId: string }): Promise<SendReceipt>;
  normalizeError?(error: unknown): { code: "unauthorized" | "rate_limited" | "invalid" | "transient" | "ambiguous"; retryAt?: number };
  inspect?(): Promise<{ healthy: boolean; retryAt?: number }>;
  authorize?(state: string, challenge?: string): Promise<URL>;
  complete?(code: string, verifier?: string): Promise<{ externalId: string; permissions: string[] }>;
  refresh?(account: ConnectedAccount): Promise<void>;
  disconnect?(account: ConnectedAccount): Promise<void>;
  syncPage?(account: ConnectedAccount, cursor: string | null): Promise<({ body: Uint8Array; headers: Headers } | { events: NormalizedEvent[] }) & { next: string | null; retryAt?: number }>;
}
export class AdapterRegistry {
  private readonly adapters = new Map<Platform, IntegrationAdapter>();
  constructor(adapters: readonly IntegrationAdapter[] = []) {
    for (const adapter of adapters) {
      if (this.adapters.has(adapter.platform) || adapter.enabled.some(cap => !plannedCapabilities[adapter.platform].includes(cap))) throw new IntegrationError("unsupported");
      this.adapters.set(adapter.platform, adapter);
    }
  }
  resolve(account: ConnectedAccount, capability: Capability) {
    if (!plannedCapabilities[account.platform].includes(capability)) throw new IntegrationError("unsupported");
    const adapter = this.adapters.get(account.platform);
    if (!adapter?.enabled.includes(capability)) throw new IntegrationError("not_configured");
    if (account.revokedAt || account.status !== "connected") throw new IntegrationError("unavailable");
    if (!account.enabledCapabilities.includes(capability)) throw new IntegrationError("permission_required");
    return adapter;
  }
}
export const liveAdapters = new AdapterRegistry();
