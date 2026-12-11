import { workspaceId } from "@/lib/crm/company";
import { adminContext } from "@/lib/firebase/admin";
import { cookies } from "next/headers";
import { oauthState } from "@/lib/integrations/security";
import { instagramClient } from "@/lib/integrations/instagram/client";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { instagramStateReference, saveInstagramDraft, instagramCallbackSession, instagramCallbackCookieOptions } from "@/lib/integrations/instagram/connection";

export async function GET(request: Request) {
  try {
    const config = instagramConfig();
    if (!config) return new Response(null, { status: 404 });
    const { origin, db, auth, emulator } = adminContext();
    if (emulator) return new Response(null, { status: 404 });
    const callback = new URL(config.callback);
    const requestOrigin = new URL(request.url).origin;
    const forwardedHttps = request.headers.get("host") === callback.host &&
      request.headers.get("x-forwarded-host") === callback.host && request.headers.get("x-forwarded-proto") === "https";
    if (callback.origin !== origin || (requestOrigin !== origin && !forwardedHttps)) return new Response(null, { status: 400 });
    const jar = await cookies();
    const token = jar.get(instagramCallbackSession)?.value;
    jar.set(instagramCallbackSession, "", { ...instagramCallbackCookieOptions, maxAge: 0 });
    const claims = token ? await auth.verifySessionCookie(token, true).catch(() => null) : null;
    if (!claims?.email_verified) return new Response(null, { status: 401 });
    const uid = claims.uid;
    const query = new URL(request.url).searchParams;
    const state = query.get("state") ?? "";
    const code = query.get("code");
    const binding = await instagramStateReference(db, state).get();
    const workspace = workspaceId.parse(binding.get("workspace"));
    if (binding.get("uid") !== uid) return new Response(null, { status: 403 });
    await oauthState(db, { workspace, uid, platform: "instagram", callback: config.callback,
      providerBinding: config.appId + "/" + (config.unifiedConfigId ?? "instagram") }, state);
    if (!code || code.length > 4096 || query.has("error")) throw Error("Authorization incomplete.");
    const grant = await instagramClient(config).exchange(code);
    const id = await saveInstagramDraft(db, config, workspace, uid, grant);
    // A fresh same-site click restores the primary SameSite=Strict CRM session.
    const review = "/w/" + encodeURIComponent(workspace) + "/integrations?instagramDraft=" + encodeURIComponent(id) + "#instagram-authorization";
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Review Instagram account</title><h1>Instagram authorization returned</h1><p><a href="${review}">Review the account and company in Shivansh CRM</a></p></html>`, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'" },
    });
  } catch {
    return new Response("Instagram authorization could not be completed. Return to Integrations and try again.", {
      status: 400, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }
}
