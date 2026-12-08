import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const projectId = "demo-shivansh";
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:19099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:18080");
const app = initializeApp({ projectId });
try {
  const auth = getAuth(app);
  const db = getFirestore(app);
  const user = await auth.createUser({ email: "phase24-owner@example.test", emailVerified: true });
  const root = db.doc("workspaces/shivansh-development");
  const blanks = db.doc("workspaces/shivansh-blanks");
  await root.set({ name: "Legacy name", legacyMetadata: "preserved" });
  await root.collection("users").doc(user.uid).set({ displayName: "Synthetic owner", role: "admin", status: "active" });
  await root.collection("products").doc("synthetic-product").set({ name: "Existing record" });
  function run(mode) {
    const args = ["scripts/provision-companies.mjs", mode, projectId, user.uid];
    if (mode === "--apply") args.push("--approve-project=" + projectId);
    return JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8" }));
  }
  const plan = run("--dry-run");
  assert.equal(plan.changes.length, 7);
  assert.equal((await blanks.get()).exists, false);
  assert.equal(run("--apply").changes.length, 7);
  assert.deepEqual(run("--dry-run").changes, []);
  assert.deepEqual(run("--apply").changes, []);
  assert.equal((await root.get()).get("legacyMetadata"), "preserved");
  assert.equal((await root.get()).get("profile.name"), "Shivansh Embro");
  assert.equal((await blanks.get()).get("profile.name"), "Shivansh Blanks");
  assert.equal((await root.collection("products").doc("synthetic-product").get()).exists, true);
  assert.equal((await blanks.collection("products").limit(1).get()).empty, true);
  assert.equal((await blanks.collection("users").doc(user.uid).get()).get("owner"), true);
  assert.equal((await auth.listUsers()).users.filter(item => item.email === user.email).length, 1);
  console.log("Provisioning emulator passed: seven planned writes, dry-run no writes, apply, empty new company, preserved legacy record and idempotent rerun.");
} finally { await deleteApp(app); }
