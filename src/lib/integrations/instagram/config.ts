import "server-only";
import { z } from "zod";

const httpsUrl = z.url({ protocol: /^https$/ }).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password && !url.search && !url.hash && !url.port &&
    url.pathname === "/api/integrations/instagram/callback";
});
const schema = z.object({
  appId: z.string().regex(/^\d{5,30}$/),
  appSecret: z.string().min(16).max(256),
  verifyToken: z.string().min(24).max(256),
  version: z.enum(["v26.0", "v27.0"]),
  callback: httpsUrl,
  key: z.string().regex(/^[0-9a-f]{64}$/i).transform(value => Buffer.from(value, "hex")),
  outboundEnabled: z.boolean(),
  unifiedConfigId: z.string().regex(/^\d{5,30}$/).optional(),
});
export type InstagramConfig = z.output<typeof schema>;
export function instagramConfig(env: NodeJS.ProcessEnv = process.env): InstagramConfig | null {
  if (env.CRM_INSTAGRAM_ENABLED !== "true") return null;
  const unifiedConfigId = env.META_INSTAGRAM_CONFIG_ID || undefined;
  const result = schema.safeParse({
    unifiedConfigId,
    appId: unifiedConfigId ? env.META_APP_ID : env.INSTAGRAM_APP_ID,
    appSecret: unifiedConfigId ? env.META_APP_SECRET : env.INSTAGRAM_APP_SECRET,
    verifyToken: env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN, version: env.INSTAGRAM_GRAPH_VERSION,
    callback: env.INSTAGRAM_OAUTH_REDIRECT_URI, key: env.INSTAGRAM_CREDENTIAL_KEY,
    outboundEnabled: env.CRM_INSTAGRAM_OUTBOUND_ENABLED === "true",
  });
  if (!result.success || (unifiedConfigId && result.data.version !== "v27.0")) throw Error("Instagram configuration is incomplete or invalid.");
  return result.data;
}
