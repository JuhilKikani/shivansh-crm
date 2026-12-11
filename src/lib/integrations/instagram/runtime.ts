import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { AdapterRegistry } from "../adapter-registry";
import { CredentialVault } from "../credential-vault";
import { instagramAdapter } from "./adapter";
import type { InstagramConfig } from "./config";
import { instagramKeyVersion } from "./connection";
import { instagramHistory, type InstagramSyncKind } from "./history";
import type { ConnectedAccount } from "../channels";

export function instagramRuntime(db: Firestore, config: InstagramConfig, kind: InstagramSyncKind = "messages", transport?: typeof fetch) {
  const vault = new CredentialVault(db, new Map([[instagramKeyVersion, config.key]]), instagramKeyVersion);
  const context = (account: ConnectedAccount) => ({ workspace: account.workspaceId, platform: "instagram", account: account.accountId, purpose: "access" } as const);
  const token = (account: ConnectedAccount) => {
    if (account.providerConfigId !== config.unifiedConfigId) throw Error("Reconnect Instagram using the configured login flow.");
    return vault.read(context(account), account.connectionRevision);
  };
  const integration = instagramAdapter(config, token, transport);
  const adapter = { ...integration.adapter, enabled: [...integration.adapter.enabled, "sync" as const],
    syncPage: async (account: ConnectedAccount, cursor: string | null) => instagramHistory(integration.client, account, await token(account), kind, cursor),
  };
  return { ...integration, adapter, registry: new AdapterRegistry([adapter]), token, vault, context };
}
