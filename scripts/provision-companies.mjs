import { applicationDefault, deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const [mode, projectId, uid, approval, ...extra] = process.argv.slice(2);
const emulator = projectId === "demo-shivansh";
const cloud = projectId === "shivanshcrm";
const emulatorVars = Object.keys(process.env).filter(key => key.endsWith("_EMULATOR_HOST") && process.env[key]);
if (!["--dry-run", "--apply"].includes(mode) || !(emulator || cloud) || !/^[A-Za-z0-9_-]{1,128}$/.test(uid ?? "") || extra.length
  || (mode === "--dry-run" && approval) || (mode === "--apply" && approval !== "--approve-project=" + projectId)) {
  throw new Error("Use --dry-run <project> <verified-owner-uid> or --apply <project> <verified-owner-uid> --approve-project=<project>.");
}
if ((process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID !== projectId)
  || (emulator && (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080" || process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:19099"))
  || (cloud && (emulatorVars.length || process.env.FIREBASE_USE_EMULATORS === "true"))) {
  throw new Error("Target project and environment do not match.");
}

const common = { country: "India", currency: "INR", timezone: "Asia/Kolkata", accent: "#0f766e",
  languages: ["Gujarati", "Roman Gujarati", "Hindi", "Hinglish", "English", "Mixed"] };
const defaults = {
  "shivansh-development": { ...common, slug: "shivansh-embro", name: "Shivansh Embro",
    businessType: "Garment customization services", serviceCategories: ["Embroidery", "DTF printing", "Screen printing", "Puff printing"] },
  "shivansh-blanks": { ...common, slug: "shivansh-blanks", name: "Shivansh Blanks", businessType: "Plain garments ready to dispatch" },
};

const app = initializeApp({ projectId, ...(cloud ? { credential: applicationDefault() } : {}) });
try {
  const owner = await getAuth(app).getUser(uid);
  if (owner.disabled || !owner.emailVerified || !owner.email) throw new Error("The selected identity must be active and email verified.");
  const db = getFirestore(app);
  const roots = Object.keys(defaults).map(key => db.collection("workspaces").doc(key));
  const members = roots.map(root => root.collection("users").doc(uid));
  const index = db.collection("workspaceMemberships").doc(uid);
  const hasExistingBlanksCollections = (await roots[1].listCollections()).length > 0;
  const changes = await db.runTransaction(async transaction => {
    const [embro, blanks, embroOwner, blanksOwner, discovery, legacySettings] = await transaction.getAll(
      ...roots, ...members, index, roots[0].collection("settings").doc("workspace"),
    );
    const activeAdmin = snapshot => snapshot.get("role") === "admin" && snapshot.get("status") === "active";
    if (!embro.exists || !activeAdmin(embroOwner) || !embroOwner.get("displayName")) throw new Error("The existing Embro workspace and active administrator must be confirmed.");
    if (blanks.exists && (blanks.get("profile.slug") !== "shivansh-blanks" || !activeAdmin(blanksOwner) || blanksOwner.get("owner") !== true)) {
      throw new Error("The Blanks ID is already in use. Verify ownership and workspace identity before proceeding.");
    }
    if (!blanks.exists && blanksOwner.exists) throw new Error("Unexpected membership exists at the new workspace ID.");
    if (!blanks.exists && (hasExistingBlanksCollections || (await transaction.get(roots[1].collection("users").limit(1))).size)) throw new Error("Unexpected business collections exist at the new workspace ID.");
    const timestamp = FieldValue.serverTimestamp();
    const plan = [];
    const add = (ref, operation, data) => {
      plan.push({ document: ref === index ? "workspaceMemberships/<owner>" : ref.path.replace("/users/" + uid, "/users/<owner>"),
        operation, fields: Object.keys(data) });
      if (mode === "--apply") {
        if (operation === "create") transaction.create(ref, data);
        else transaction.set(ref, data, { merge: true });
      }
    };
    for (const [i, root] of roots.entries()) {
      const snapshot = [embro, blanks][i];
      const profile = { ...defaults[root.id] };
      const legacyZone = legacySettings.get("timezone");
      if (i === 0 && typeof legacyZone === "string") profile.timezone = legacyZone;
      const current = snapshot.get("profile");
      if (current !== undefined && (!current || typeof current !== "object" || Array.isArray(current))) throw new Error("Existing profile has an unexpected format.");
      const missing = Object.fromEntries(Object.entries(profile).filter(([key]) => current?.[key] === undefined));
      if (!snapshot.exists) add(root, "create", { profile, status: "active", companyRevision: 1, createdAt: timestamp, createdBy: uid });
      else if (Object.keys(missing).length || snapshot.get("status") === undefined) add(root, "add missing profile fields", {
        ...(Object.keys(missing).length ? { profile: missing } : {}), ...(snapshot.get("status") === undefined ? { status: "active" } : {}),
        companyRevision: Number(snapshot.get("companyRevision") ?? 0) + 1,
      });
      const member = [embroOwner, blanksOwner][i];
      if (!member.exists) add(members[i], "create", { displayName: embroOwner.get("displayName"), searchName: String(embroOwner.get("displayName")).normalize("NFKC").toLowerCase(),
        role: "admin", status: "active", owner: true, revision: 1, createdAt: timestamp, updatedAt: timestamp, createdBy: uid, updatedBy: uid });
      else if (member.get("owner") !== true) add(members[i], "grant owner", { owner: true });
      if (plan.some(change => change.document === root.path || change.document.startsWith(root.path + "/users/"))) {
        add(root.collection("auditLogs").doc(), "create", { action: snapshot.exists ? "updated" : "created", actorId: uid,
          workspaceId: root.id, resource: "companies", entityId: root.id, details: { provisioning: true }, createdAt: timestamp });
      }
    }
    const listed = discovery.get("workspaces");
    if (listed !== undefined && !Array.isArray(listed)) throw new Error("Existing membership discovery has an unexpected format.");
    if (roots.some(root => !listed?.includes(root.id))) add(index, "add workspace IDs", { workspaces: FieldValue.arrayUnion(...roots.map(root => root.id)) });
    return plan;
  }, mode === "--dry-run" ? { readOnly: true } : undefined);
  console.log(JSON.stringify({ projectId, mode, emulator, changes }, null, 2));
} catch (error) {
  console.error(error.code ? "Firebase provisioning failed (" + error.code + "). Check project access and environment." : error.message);
  process.exitCode = 1;
} finally { await deleteApp(app); }
