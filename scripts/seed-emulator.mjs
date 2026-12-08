import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

assert.notEqual(process.env.NODE_ENV, "production");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:19099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:18080");
const projectId = "demo-shivansh";
assert.ok(!process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID === projectId);
const workspace = "shivansh-development";
const app = initializeApp({ projectId });
try {
  const db = getFirestore(app);
  const auth = getAuth(app);
  const root = db.collection("workspaces").doc(workspace);
  const people = [
    { email: "admin@example.test", role: "admin", displayName: "Demo Administrator" },
    { email: "manager@example.test", role: "sales_manager", displayName: "Demo Sales Manager" },
    { email: "executive@example.test", role: "sales_executive", displayName: "Demo Sales Executive" },
  ];
  const users = await Promise.all(people.map(async person => {
    try { return await auth.getUserByEmail(person.email); }
    catch (error) {
      if (error.code !== "auth/user-not-found") throw error;
      const password = randomBytes(18).toString("base64url");
      const user = await auth.createUser({ email: person.email, displayName: person.displayName, password, emailVerified: true });
      console.log("Emulator-only login:", person.email, password);
      return user;
    }
  }));
  const assignedTo = users[2].uid;
  const defaults = { synthetic: true, revision: 1, archived: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: users[0].uid, updatedBy: users[0].uid };
  const records = people.map((person, i) => ["users", users[i].uid, { displayName: person.displayName, searchName: person.displayName.toLowerCase(), role: person.role, status: "active" }]);
  records.push(
    ["customers", "sample-customer", { name: "Sample Apparel Studio", assignedTo, language: "Gujarati", status: "Active", tags: ["Synthetic"] }],
    ["leads", "sample-lead", { name: "Sample apparel enquiry", customerId: "sample-customer", assignedTo, stage: "New Enquiry", priority: "Warm", product: "Oversize T-shirts" }],
    ["conversations", "sample-thread", { name: "Sample Gujarati conversation", customerId: "sample-customer", assignedTo, channel: "internal", mode: "Human Manual", unread: 1, labels: ["Synthetic"] }],
    ["followUps", "sample-followup", { name: "Sample catalogue follow-up", customerId: "sample-customer", leadId: "sample-lead", assignedTo, priority: "Warm", status: "Pending", dueAt: new Date(Date.now() + 86400000).toISOString() }],
    ["products", "sample-product", { name: "Sample apparel entry", category: "Oversize T-shirts", active: false, availability: "Unconfigured", files: [] }],
    ["knowledgeBase", "sample-knowledge", { name: "Sample product guidance", category: "Product knowledge", content: "Synthetic draft for local verification.", approval: "Draft", active: false, files: [] }],
    ["trainingExamples", "sample-training-gu", { name: "Sample Gujarati enquiry", customerMessage: "કેટલા પીસ જોઈએ?", response: "કૃપા કરીને જરૂરી સંખ્યા જણાવો.", language: "Gujarati", approval: "Draft" }],
    ["trainingExamples", "sample-training-hi", { name: "Sample Hindi enquiry", customerMessage: "मुझे जानकारी चाहिए।", response: "कृपया उत्पाद का नाम बताएं।", language: "Hindi", approval: "Draft" }],
    ["trainingExamples", "sample-training-en", { name: "Sample English enquiry", customerMessage: "Can I see a catalogue?", response: "Which product category interests you?", language: "English", approval: "Draft" }],
  );
  for (const [i, name] of ["Oversize T-shirts", "Polo T-shirts", "Hoodies", "Custom Embroidery", "General business catalogue"].entries()) records.push(["productCategories", "sample-category-" + i, { name }]);
  await db.runTransaction(async tx => {
    const refs = records.map(([collection, id]) => root.collection(collection).doc(id));
    const guard = root.collection("activeOpportunities").doc("sample-customer");
    const [snapshots, existingGuard] = await Promise.all([tx.getAll(...refs), tx.get(guard)]);
    records.forEach(([, , value], i) => {
      if (!snapshots[i].exists) tx.create(refs[i], { ...defaults, searchName: String(value.name ?? value.displayName).toLowerCase(), ...value });
    });
    if (!existingGuard.exists && !snapshots[records.findIndex(([, id]) => id === "sample-lead")].exists) tx.create(guard, { entityId: "sample-lead" });
  });
  console.log("Seeded synthetic data in", workspace);
} finally { await deleteApp(app); }
