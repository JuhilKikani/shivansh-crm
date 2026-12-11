import { adminContext } from "@/lib/firebase/admin";
import { ingestVerifiedBatch } from "@/lib/integrations/event-engine";
import { metaChallenge, readWebhookBody } from "@/lib/integrations/security";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { instagramInboundPilot, instagramWebhooks } from "@/lib/integrations/instagram/webhooks";

export async function GET(request: Request) {
  try {
    const config = instagramConfig();
    if (!config || process.env.CRM_INSTAGRAM_WEBHOOKS_ENABLED !== "true") return new Response(null, { status: 404 });
    return new Response(metaChallenge(new URL(request.url).searchParams, config.verifyToken), {
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  } catch { return new Response(null, { status: 403 }); }
}

export async function POST(request: Request) {
  try {
    const config = instagramConfig();
    if (!config || process.env.CRM_INSTAGRAM_WEBHOOKS_ENABLED !== "true") return new Response(null, { status: 404 });
    const pilot = instagramInboundPilot();
    const adapter = instagramWebhooks(config.appSecret, pilot);
    const raw = await readWebhookBody(request);
    if (!await adapter.verify(raw, request.headers)) return new Response(null, { status: 403 });
    const { db } = adminContext();
    const heartbeat = await db.collection("integrationRuntime").doc("instagram").get();
    const seen = heartbeat.get("seenAt")?.toMillis();
    if (typeof seen !== "number" || Date.now() - seen > 90_000) return new Response(null, { status: 503 });
    const workspaces = heartbeat.get("workspaces");
    if (!Array.isArray(workspaces) || !workspaces.length) return new Response(null, { status: 503 });
    const matched = await ingestVerifiedBatch(db, adapter, raw, request.headers, undefined, new Set<string>(workspaces));
    if (pilot) console.info(JSON.stringify({ message: "Instagram inbound pilot delivery", matched,
      containsPilotAccount: adapter.identifyAccounts(raw).includes(pilot.accountId) }));
    return new Response(null, { status: 200 });
  } catch { return new Response(null, { status: 503 }); }
}
