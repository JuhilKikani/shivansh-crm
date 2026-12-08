import { applicationDefault, initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const projectId = "shivanshcrm";
const workspace = "shivansh-development";
async function run() {
  const [mode, uid] = process.argv.slice(2);
  if (Object.keys(process.env).some(name => name.endsWith("_EMULATOR_HOST") && process.env[name]) || process.env.FIREBASE_USE_EMULATORS === "true") {
    throw new Error("Disable all emulator variables before running this cloud command.");
  }
  if (!["--check", "--status", "--bootstrap"].includes(mode) || (mode !== "--check" && !/^[A-Za-z0-9_-]{1,128}$/.test(uid ?? ""))) {
    throw new Error("Use --check, --status <uid>, or --bootstrap <uid>.");
  }
  const app = initializeApp({ projectId, credential: applicationDefault() });
  try {
    const auth = getAuth(app);
    const db = getFirestore(app);
    const root = db.collection("workspaces").doc(workspace);
    if (mode === "--check") {
      await auth.listUsers(1);
      await root.get();
      console.log("Firebase Auth and Firestore are reachable in " + projectId + ".");
      return;
    }
    const identity = await auth.getUser(uid);
    if (mode === "--status") {
      const [workspaceDoc, membership, settings] = await db.getAll(root, root.collection("users").doc(uid), root.collection("settings").doc("workspace"));
      console.log(JSON.stringify({
        projectId, workspace, uid, disabled: identity.disabled, emailVerified: identity.emailVerified, hasEmail: Boolean(identity.email),
        workspaceExists: workspaceDoc.exists, settingsExist: settings.exists,
        membershipExists: membership.exists, membershipRole: membership.get("role") ?? null, membershipStatus: membership.get("status") ?? null,
      }));
      return;
    }
    if (identity.disabled) throw new Error("This Firebase account is disabled. Review its status in Firebase Authentication.");
    if (!identity.email) throw new Error("This Firebase account has no email address.");
    if (!identity.emailVerified) throw new Error("This account's email is unverified. Sign in on the CRM login page to request a verification email.");
    await db.runTransaction(async tx => {
      const member = root.collection("users").doc(uid);
      const settings = root.collection("settings").doc("workspace");
      const [workspaceDoc, membership, config] = await tx.getAll(root, member, settings);
      if (membership.exists && (membership.get("status") !== "active" || membership.get("role") !== "admin")) throw new Error("Existing membership differs. No records were changed.");
      if (!membership.exists) {
        const admins = await tx.get(root.collection("users").where("status", "==", "active").where("role", "==", "admin").limit(1));
        if (!admins.empty) throw new Error("An active administrator already exists. Use Sales Team to provision staff.");
      }
      const timestamp = FieldValue.serverTimestamp();
      if (!workspaceDoc.exists) tx.create(root, { name: "Shivansh CRM", createdAt: timestamp, createdBy: uid });
      if (!membership.exists) {
        const displayName = (identity.displayName || identity.email).slice(0, 120);
        tx.create(member, { displayName, searchName: displayName.normalize("NFKC").toLowerCase(), role: "admin", status: "active", revision: 1, createdAt: timestamp, updatedAt: timestamp, createdBy: uid, updatedBy: uid });
      }
      if (!config.exists) tx.create(settings, { timezone: "Asia/Kolkata", provider: "Unconfigured", fallback: "Unconfigured", fallbackEnabled: false, automationPreference: false, taskPreferences: [], quantityPoints: 20, budgetPoints: 20, timelinePoints: 20, searchName: "workspace settings", archived: false, revision: 1, createdAt: timestamp, updatedAt: timestamp, createdBy: uid, updatedBy: uid });
    });
    const [workspaceDoc, membership, settings] = await db.getAll(root, root.collection("users").doc(uid), root.collection("settings").doc("workspace"));
    if (!workspaceDoc.exists || !settings.exists || membership.get("role") !== "admin" || membership.get("status") !== "active") {
      throw new Error("Could not confirm the workspace, settings and active administrator membership.");
    }
    console.log("Workspace and verified administrator membership are ready.");
  } catch (error) {
    if (error.code) throw new Error("Firebase check failed (" + error.code + "). Verify ADC, IAM and enabled Firebase services.");
    if (/credentials|metadata server|private key/i.test(error.message)) throw new Error("Application Default Credentials could not be loaded.");
    throw error;
  } finally { await deleteApp(app); }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
