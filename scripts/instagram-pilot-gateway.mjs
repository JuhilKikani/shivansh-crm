import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, request as forward } from "node:http";

const folder = new URL("../artifacts/private/instagram-pilot/", import.meta.url);
const staffKey = readFileSync(new URL("staff-key.txt", folder), "utf8").trim();
if (!/^[a-f0-9]{48}$/.test(staffKey)) throw Error("Invalid pilot access key.");
const digest = value => createHash("sha256").update(value).digest();
const ticket = digest("staff:" + staffKey).toString("hex");
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
const integrations = "/w/shivansh-development/integrations";
const callback = "/api/integrations/instagram/callback";
const webhook = "/api/integrations/instagram/webhook";
const authPath = "/__pilot/access";
const cookieName = "__Host-shivansh-pilot";
const form = '<!doctype html><meta charset="utf-8"><title>Shivansh CRM pilot</title><h1>Shivansh CRM pilot</h1><form method="post"><label>Temporary access key <input name="key" type="password" required maxlength="48" autocomplete="off"></label> <button>Continue</button></form>';

function status(res, code, body = "") {
  res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  res.end(body);
}
function location(res, pathname) {
  res.writeHead(303, { Location: pathname, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  res.end();
}
async function body(req, maximum) {
  const parts = [];
  let size = 0;
  if (Number(req.headers["content-length"]) > maximum) throw Error("size");
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maximum) throw Error("size");
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

const server = createServer(async (req, res) => {
  let origin;
  try {
    origin = new URL(readFileSync(new URL("origin.txt", folder), "utf8").trim());
    if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin.origin) || req.headers.host !== origin.host) return status(res, 404);
  } catch { return status(res, 404); }
  if (!req.url?.startsWith("/") || req.url.startsWith("//") || req.url.includes("\\") || req.url.length > 8192) return status(res, 404);
  const url = new URL(req.url, origin);
  const path = url.pathname;
  const method = req.method;
  if (path === authPath) {
    if (method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'", "Referrer-Policy": "same-origin" });
      return res.end(form);
    }
    if (method !== "POST" || req.headers.origin !== origin.origin) return status(res, 403);
    try {
      const submitted = (new URLSearchParams((await body(req, 512)).toString()).get("key") ?? "").trim();
      if (!same(submitted, staffKey)) return status(res, 403, "Access key did not match.");
      res.setHeader("Set-Cookie", cookieName + "=" + ticket + "; Max-Age=21600; Path=/; Secure; HttpOnly; SameSite=Lax");
      return location(res, "/login");
    } catch { return status(res, 413); }
  }
  const hook = path === webhook && ["GET", "POST"].includes(method);
  const redirect = method === "GET" && ["/", "/dashboard"].includes(path);
  const asset = method === "GET" && (/^\/_next\/static\/[A-Za-z0-9_./~%+-]+$/.test(path) ||
    ["/icon", "/favicon.ico"].includes(path));
  const allowed = redirect || asset || (method === "GET" && ["/login", callback, integrations].includes(path)) ||
    (method === "POST" && ["/api/session", integrations].includes(path)) ||
    (method === "DELETE" && path === "/api/session");
  if (!allowed && !hook) return status(res, 404);
  if (hook && method === "POST") {
    res.once("finish", () => console.info(JSON.stringify({ at: new Date().toISOString(), route: "instagram-webhook", status: res.statusCode,
      signaturePresent: typeof req.headers["x-hub-signature-256"] === "string" })));
  }
  if (!hook) {
    const cookie = req.headers.cookie?.split(";").map(value => value.trim()).find(value => value.startsWith(cookieName + "="))?.split("=")[1] ?? "";
    if (!same(cookie, ticket)) return method === "GET" ? location(res, authPath) : status(res, 403);
    if (redirect) return location(res, integrations);
    if (method !== "GET" && req.headers.origin !== origin.origin) return status(res, 403);
  }

  try {
    const data = method === "POST" ? await body(req, hook ? 262144 : 16000) : null;
    const headers = { host: origin.host, "x-forwarded-host": origin.host, "x-forwarded-proto": "https", "x-forwarded-port": "443" };
    for (const name of ["accept", "accept-language", "content-type", "origin", "next-action", "next-router-state-tree",
      "next-url", "rsc", "x-hub-signature-256", "if-none-match"]) {
      if (typeof req.headers[name] === "string") headers[name] = req.headers[name];
    }
    if (!hook && req.headers.cookie) headers.cookie = req.headers.cookie.split(";").filter(part => !part.trim().startsWith(cookieName + "=")).join(";");
    if (data) headers["content-length"] = String(data.length);
    const upstream = forward({ host: "127.0.0.1", port: 3398, method, path: path + url.search, headers, timeout: 12000 }, response => {
      const output = { ...response.headers, "cache-control": "no-store", "referrer-policy": "no-referrer", "x-shivansh-pilot": "scoped" };
      for (const name of ["connection", "keep-alive", "transfer-encoding", "server", "x-powered-by"]) delete output[name];
      res.writeHead(response.statusCode ?? 502, output);
      response.pipe(res);
    });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => { if (!res.headersSent) status(res, 503, "CRM pilot is starting."); else res.end(); });
    upstream.end(data ?? undefined);
  } catch { if (!res.headersSent) status(res, 413); }
});
server.maxConnections = 32;
server.requestTimeout = 15000;
server.listen(3397, "127.0.0.1");
