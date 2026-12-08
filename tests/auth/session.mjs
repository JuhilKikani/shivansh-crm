import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { verifyCompanies } from "./phase24-companies.mjs";
import { verifyCrm } from "./crm-cases.mjs";

const projectId = "demo-shivansh";
const workspace = "session-verification";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
assert.equal(authHost, "127.0.0.1:19099");
assert.equal(firestoreHost, "127.0.0.1:18080");
const app = initializeApp({ projectId });
const origin = "http://127.0.0.1:3310";
const require = createRequire(import.meta.url);
const startServer = () => spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "3310"], {
  env: {
    ...process.env,
    APP_ORIGIN: origin,
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_WORKSPACE_ID: workspace,
    FIREBASE_USE_EMULATORS: "true",
    NEXT_PUBLIC_FIREBASE_USE_EMULATORS: "true",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "localhost",
    CRM_STORAGE_ENABLED: process.env.STORAGE_EMULATOR_HOST ? "true" : "false",
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.STORAGE_EMULATOR_HOST ? projectId + ".appspot.com" : "",
    NEXT_PUBLIC_FIREBASE_APP_ID: "demo-app",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: "inherit",
});

let server = startServer();
const password = "Synthetic-password-239!";
const adminAuth = getAuth(app);
const db = getFirestore(app);
const users = [];
async function makeIdentity(label, invited, role = "sales_executive") {
  const email = label + "-" + Date.now() + "@example.test";
  const created = await adminAuth.createUser({ email, password, emailVerified: true });
  users.push(created.uid);
  if (invited) await db.doc("workspaces/" + workspace + "/users/" + created.uid).set({ displayName: label, status: "active", role, searchName: label });
  return { uid: created.uid, email, idToken: await signIn(email) };
}
async function signIn(email) {
  const response = await fetch("http://" + authHost + "/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert.equal(response.status, 200);
  return (await response.json()).idToken;
}
function session(body, requestOrigin = origin) {
  return fetch(origin + "/api/session", {
    method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}
async function page(path, cookie) {
  const headers = cookie ? { Cookie: cookie } : {};
  const response = await fetch(origin + path, { redirect: "manual", headers });
  const location = response.headers.get("location");
  return cookie && location && new URL(location, origin).pathname.startsWith("/w/") && !path.startsWith("/w/")
    ? fetch(new URL(location, origin), { redirect: "manual", headers }) : response;
}

async function assertRedirect(response, target) {
  const location = response.headers.get("location");
  if (location) assert.equal(new URL(location, origin).pathname, target);
  else assert.ok((await response.text()).includes("NEXT_REDIRECT;replace;" + target + ";"), "Expected streamed redirect to " + target);
}

async function waitForServer() {
  const deadline = Date.now() + 90_000;
  while (!(await page("/login").catch(() => null))?.ok) {
    if (Date.now() > deadline || server.exitCode !== null) throw Error("Auth test server did not start");
    await delay(500);
  }
}

async function stopServer() {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const closed = once(server, "exit");
  server.kill();
  await Promise.race([closed, delay(3000)]);
}

try {
  await waitForServer();
  await assertRedirect(await page("/dashboard"), "/login");
  assert.equal((await session({ demo: true })).status, 403);
  const uninvited = await makeIdentity("uninvited", false);
  assert.equal((await session({ idToken: uninvited.idToken })).status, 403);
  const invited = await makeIdentity("invited", true);
  assert.equal((await session({ idToken: invited.idToken }, "https://different.example")).status, 403);
  assert.equal((await session({ idToken: invited.idToken })).status, 403);
  await db.doc("workspaces/" + workspace).set({ name: "Synthetic workspace" });
  const issued = await session({ idToken: invited.idToken });
  assert.equal(issued.status, 200);
  const rawCookie = issued.headers.get("set-cookie");
  assert.match(rawCookie, /HttpOnly/i);
  assert.match(rawCookie, /SameSite=strict/i);
  const cookie = rawCookie.split(";")[0];
  await assertRedirect(await fetch(origin + "/dashboard", { headers: { Cookie: cookie }, redirect: "manual" }), "/w/" + workspace + "/dashboard");
  assert.match(await (await page("/w/" + workspace + "/dashboard", cookie)).text(), /Sales overview/);
  await assertRedirect(await page("/w/" + workspace + "/ai-providers", cookie), "/unauthorized");
  if (process.argv.includes("--companies-only")) {
    await verifyCompanies({ origin, session, makeIdentity, db, workspace, executive: invited, executiveCookie: cookie });
  } else if (process.env.STORAGE_EMULATOR_HOST || process.argv.includes("--no-storage")) {
    const leadId = await verifyCrm({ origin, session, makeIdentity, db, workspace, executive: invited, executiveCookie: cookie });
    await stopServer();
    for (let attempts = 0; attempts < 20; attempts++) {
      if (!(await page("/login").catch(() => null))) break;
      await delay(500);
    }
    server = startServer();
    await waitForServer();
    const saved = await page("/api/crm/leads?id=" + leadId + "&workspace=" + workspace, cookie);
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).stage, process.env.CRM_FIREBASE_BROWSER === "1" ? "Negotiation" : "Qualified");
    console.log("Application restart preserved the lead in the running Firestore emulator.");
    const signedOut = await fetch(origin + "/api/session", { method: "DELETE", headers: { Origin: origin, Cookie: cookie } });
    assert.equal(signedOut.status, 200);
    assert.match(signedOut.headers.get("set-cookie"), /Max-Age=0/i);
    assert.equal((await page("/api/crm/leads?id=" + leadId + "&workspace=" + workspace)).status, 401);
    const signedBackIn = await session({ idToken: await signIn(invited.email) });
    assert.equal(signedBackIn.status, 200);
    const restoredCookie = signedBackIn.headers.get("set-cookie").split(";")[0];
    const restored = await page("/api/crm/leads?id=" + leadId + "&workspace=" + workspace, restoredCookie);
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).stage, process.env.CRM_FIREBASE_BROWSER === "1" ? "Negotiation" : "Qualified");
    console.log("Signing out and signing back in preserved the lead in the running Firestore emulator.");
    await verifyCompanies({ origin, session, makeIdentity, db, workspace, executive: invited, executiveCookie: cookie });
  }
  await db.doc("workspaces/" + workspace + "/users/" + invited.uid).update({ status: "inactive" });
  await assertRedirect(await page("/dashboard", cookie), "/unauthorized");
  console.log("Auth emulator passed: anonymous, foreign-origin, uninvited, invited, wrong-role and inactive membership cases.");
} finally {
  await stopServer();
  await Promise.allSettled(users.flatMap(uid => [adminAuth.deleteUser(uid), db.doc("workspaces/" + workspace + "/users/" + uid).delete()]));
  await deleteApp(app);
}
