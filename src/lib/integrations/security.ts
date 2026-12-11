import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import type { Platform } from "./channels";
import { workspaceId } from "@/lib/crm/company";

export type CredentialContext = { workspace: string; account: string; platform: Platform; purpose: "access" | "refresh" };
type Envelope = { version: string; nonce: string; ciphertext: string; tag: string };
function binding(context: CredentialContext, version: string) {
  return Buffer.from(JSON.stringify(["crm-credential-v1", context.workspace, context.platform, context.account, context.purpose, version]));
}
export function sealCredential(value: string, context: CredentialContext, version: string, key: Buffer): Envelope {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(binding(context, version));
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return { version, nonce: nonce.toString("base64"), ciphertext: ciphertext.toString("base64"), tag: cipher.getAuthTag().toString("base64") };
}
export function openCredential(record: Envelope, context: CredentialContext, keys: ReadonlyMap<string, Buffer>) {
  try {
    const key = keys.get(record.version);
    if (!key) throw Error();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(record.nonce, "base64"), { authTagLength: 16 });
    decipher.setAAD(binding(context, record.version));
    decipher.setAuthTag(Buffer.from(record.tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(record.ciphertext, "base64")), decipher.final()]).toString("utf8");
  } catch { throw Error("Credential unavailable."); }
}
export function verifyMetaSignature(raw: Uint8Array, header: string | null, secret: Buffer) {
  if (!secret.length || !header || !/^sha256=[0-9a-f]{64}$/.test(header) || raw.length > 256 * 1024) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(raw).digest(), Buffer.from(header.slice(7), "hex"));
}
export async function readWebhookBody(request: Request, limit = 262144) {
  if (Number(request.headers.get("content-length")) > limit || !request.body) throw Error("Invalid delivery.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return Buffer.concat(chunks);
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw Error("Invalid delivery."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
}
export function metaChallenge(params: URLSearchParams, expected: string) {
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (!expected || !token || !challenge || challenge.length > 256 || token.length > 512 ||
    params.get("hub.mode") !== "subscribe" || !timingSafeEqual(createHash("sha256").update(expected).digest(), createHash("sha256").update(token).digest())) throw Error("Invalid challenge.");
  return challenge;
}
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
type OAuthBinding = { workspace: string; uid: string; platform: Platform; callback?: string; providerBinding?: string };
export async function oauthState(db: Firestore, actor: OAuthBinding, consume?: string) {
  const id = consume ?? randomBytes(32).toString("base64url");
  if (!/^[A-Za-z0-9_-]{43}$/.test(id)) throw Error("Invalid authorization state.");
  const root = db.collection("workspaces").doc(workspaceId.parse(actor.workspace));
  const state = db.collection("integrationAuthorizationStates").doc(digest(id));
  await db.runTransaction(async tx => {
    const [company, member, saved] = await tx.getAll(root, root.collection("users").doc(actor.uid), state);
    if (!company.exists || company.get("status") === "archived" || member.get("role") !== "admin" || member.get("status") !== "active") throw Error("Authorization unavailable.");
    if (consume !== undefined) {
      if (!saved.exists || saved.get("expiresAt") <= Date.now() || saved.get("workspace") !== actor.workspace ||
        saved.get("callback") !== actor.callback || saved.get("providerBinding") !== actor.providerBinding || saved.get("uid") !== actor.uid || saved.get("platform") !== actor.platform) throw Error("Invalid authorization state.");
      tx.delete(state);
    } else tx.create(state, { ...actor, expiresAt: Date.now() + 300_000 });
  });
  return id;
}
