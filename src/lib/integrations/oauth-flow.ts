import "server-only";
import { createHash, createHmac } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import type { Platform } from "./channels";
import { oauthState } from "./security";

type Flow = { workspace: string; uid: string; platform: Platform; callback: string };
export function authorizationFlow(db: Firestore, callbacks: ReadonlyMap<Platform, string>, signingKey: Buffer) {
  function validate(flow: Flow) {
    if (signingKey.length !== 32 || callbacks.get(flow.platform) !== flow.callback) throw Error("Invalid callback.");
    const url = new URL(flow.callback);
    if (url.username || url.password || url.hash || url.search || (url.protocol !== "https:" &&
      !(process.env.FIRESTORE_EMULATOR_HOST === "127.0.0.1:18080" && url.hostname === "localhost" && url.protocol === "http:"))) throw Error("Invalid callback.");
  }
  const verifier = (flow: Flow, state: string) => createHmac("sha256", signingKey)
    .update(JSON.stringify(["pkce-v1", flow.workspace, flow.uid, flow.platform, flow.callback, state])).digest("base64url");
  return {
    async start(flow: Flow) {
      validate(flow);
      const state = await oauthState(db, flow);
      return { state, codeChallenge: createHash("sha256").update(verifier(flow, state)).digest("base64url"), codeChallengeMethod: "S256" as const };
    },
    async callback(flow: Flow, state: string) {
      validate(flow);
      await oauthState(db, flow, state);
      return { codeVerifier: verifier(flow, state), redirectUri: flow.callback };
    },
  };
}
