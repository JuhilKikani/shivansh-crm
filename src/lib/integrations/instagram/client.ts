import "server-only";
import { z } from "zod";
import type { InstagramConfig } from "./config";

export const instagramScopes = ["instagram_business_basic", "instagram_business_manage_messages", "instagram_business_manage_comments"] as const;
export const unifiedInstagramScopes = ["instagram_basic", "instagram_manage_messages", "instagram_manage_comments"] as const;
export const instagramId = z.string().regex(/^\d{1,40}$/);
const shortToken = z.object({ access_token: z.string().min(1).max(16000), user_id: instagramId, permissions: z.string().max(2000) });
const longToken = z.object({ access_token: z.string().min(1).max(16000), expires_in: z.number().int().positive().max(60 * 86400 + 60) });
const identity = z.object({ user_id: instagramId, username: z.string().min(1).max(100), name: z.string().max(240).nullish() });

export type InstagramGrant = {
  profile: z.infer<typeof identity>;
  permissions: string[];
  token: string;
  expiresAt: number | null;
  providerBusinessId?: string;
  providerConfigId?: string;
};

export class InstagramRequestError extends Error {
  constructor(readonly code: "unauthorized" | "rate_limited" | "invalid" | "transient" | "ambiguous", readonly retryAt?: number) { super(code); }
}

export function instagramClient(config: InstagramConfig, transport: typeof fetch = fetch) {
  const graph = config.unifiedConfigId ? "https://graph.facebook.com" : "https://graph.instagram.com";
  async function request<T>(url: URL, responseSchema: z.ZodType<T>, init: RequestInit = {}) {
    const write = init.method === "POST" || init.method === "DELETE";
    let response: Response;
    try {
      response = await transport(url, { ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new InstagramRequestError(write ? "ambiguous" : "transient");
    }
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const provider = z.object({ error: z.object({ code: z.number().optional(), is_transient: z.boolean().optional() }) }).safeParse(json);
      const code = provider.success ? provider.data.error.code : undefined;
      if (response.status === 429 || [4, 17, 32, 613].includes(code ?? 0)) {
        const retrySeconds = Number(response.headers.get("retry-after") ?? "60");
        throw new InstagramRequestError("rate_limited", Date.now() + 1000 * (Number.isFinite(retrySeconds) ? Math.max(1, retrySeconds) : 60));
      }
      if (response.status === 401 || response.status === 403 || code === 190) throw new InstagramRequestError("unauthorized");
      if (response.status >= 500 || (provider.success && provider.data.error.is_transient))
        throw new InstagramRequestError(write ? "ambiguous" : "transient");
      throw new InstagramRequestError("invalid");
    }
    const parsed = responseSchema.safeParse(json);
    if (!parsed.success) throw new InstagramRequestError(write ? "ambiguous" : "invalid");
    return parsed.data;
  }

  function api<T>(path: string, token: string, responseSchema: z.ZodType<T>, query: Record<string, string> = {}, method = "GET", body?: object) {
    if (!/^(me|[A-Za-z0-9][A-Za-z0-9_.:@+-]{0,239})(\/[a-z_]+)?$/.test(path)) throw new InstagramRequestError("invalid");
    const url = new URL(graph + "/" + config.version + "/" + path);
    url.search = new URLSearchParams(query).toString();
    return request(url, responseSchema, { method, headers: { Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  }

  return {
    api,
    unified: Boolean(config.unifiedConfigId),
    authorizationUrl(state: string) {
      if (config.unifiedConfigId) {
        const url = new URL("https://www.facebook.com/dialog/oauth");
        url.search = new URLSearchParams({ client_id: config.appId, config_id: config.unifiedConfigId,
          redirect_uri: config.callback, response_type: "code", prompt: "login", state }).toString();
        return url;
      }
      const url = new URL("https://www.instagram.com/oauth/authorize");
      url.search = new URLSearchParams({ client_id: config.appId, redirect_uri: config.callback,
        response_type: "code", scope: instagramScopes.join(","), state, enable_fb_login: "0" }).toString();
      return url;
    },
    async exchange(code: string): Promise<InstagramGrant> {
      if (config.unifiedConfigId) {
        const endpoint = new URL(graph + "/" + config.version + "/oauth/access_token");
        endpoint.search = new URLSearchParams({ client_id: config.appId, client_secret: config.appSecret, redirect_uri: config.callback, code }).toString();
        const { access_token: token } = await request(endpoint, z.object({ access_token: z.string().min(1).max(16000) }));
        const debug = new URL(graph + "/" + config.version + "/debug_token");
        debug.searchParams.set("input_token", token);
        const { data: grant } = await request(debug, z.object({ data: z.object({ app_id: instagramId, is_valid: z.literal(true),
          scopes: z.array(z.string().max(100)).max(100), expires_at: z.number().int().nonnegative(),
          data_access_expires_at: z.number().int().nonnegative().optional(),
        }) }), { headers: { Authorization: "Bearer " + config.appId + "|" + config.appSecret } });
        const permissions = unifiedInstagramScopes.filter(scope => grant.scopes.includes(scope));
        const expiry = [grant.expires_at, grant.data_access_expires_at ?? 0].filter(value => value > 0);
        const expiresAt = expiry.length ? Math.min(...expiry) * 1000 : null;
        if (grant.app_id !== config.appId || !permissions.includes("instagram_basic") ||
          (expiresAt !== null && expiresAt <= Date.now())) throw new InstagramRequestError("unauthorized");
        const business = await api("me", token, z.object({ client_business_id: instagramId }), { fields: "client_business_id" });
        const assigned = await api("me/assigned_instagram_accounts", token, z.object({
          data: z.array(z.object({ id: instagramId, username: z.string().min(1).max(100) })).length(1),
          paging: z.object({ next: z.string().optional() }).optional(),
        }), { fields: "id,username", limit: "2" });
        if (assigned.paging?.next) throw new InstagramRequestError("invalid");
        const selected = assigned.data[0];
        return { profile: { user_id: selected.id, username: selected.username }, permissions, token, expiresAt,
          providerBusinessId: business.client_business_id, providerConfigId: config.unifiedConfigId };
      }
      const body = new FormData();
      for (const [key, value] of Object.entries({ client_id: config.appId, client_secret: config.appSecret,
        grant_type: "authorization_code", redirect_uri: config.callback, code })) body.set(key, value);
      const short = (await request(new URL("https://api.instagram.com/oauth/access_token"),
        z.object({ data: z.array(shortToken).length(1) }).or(shortToken), { method: "POST", body }));
      const grant = "data" in short ? short.data[0] : short;
      const permissions = grant.permissions.split(",").map(value => value.trim()).filter(Boolean);
      if (!permissions.includes("instagram_business_basic")) throw new InstagramRequestError("unauthorized");
      const url = new URL(graph + "/access_token");
      url.search = new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: config.appSecret, access_token: grant.access_token }).toString();
      const credential = await request(url, longToken);
      const profile = await api("me", credential.access_token, identity, { fields: "user_id,username,name" });
      return { profile, permissions, token: credential.access_token, expiresAt: Date.now() + credential.expires_in * 1000 };
    },
    async refresh(token: string) {
      if (config.unifiedConfigId) throw new InstagramRequestError("invalid");
      const url = new URL(graph + "/refresh_access_token");
      url.search = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token }).toString();
      const next = await request(url, longToken);
      return { token: next.access_token, expiresAt: Date.now() + next.expires_in * 1000 };
    },
    async inspect(token: string, accountId?: string) {
      if (config.unifiedConfigId) {
        const profile = await api(instagramId.parse(accountId), token, z.object({ id: instagramId,
          username: z.string().min(1).max(100), name: z.string().max(240).nullish() }),
        { fields: "id,username,name" });
        return { ...profile, user_id: profile.id };
      }
      return api("me", token, identity, { fields: "user_id,username,name" });
    },
  };
}
