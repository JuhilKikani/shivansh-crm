import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, it } from "vitest";

const storage = Boolean(process.env.FIREBASE_STORAGE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST);
let environment: RulesTestEnvironment;
beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: "demo-shivansh",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
    ...(storage ? { storage: { rules: readFileSync("storage.rules", "utf8") } } : {}),
  });
  await environment.withSecurityRulesDisabled(async context => {
    const database = context.firestore();
    const base = "workspaces/shivansh/";
    await Promise.all([
      database.doc("workspaces/shivansh").set({ name: "Legacy workspace" }),
      database.doc("workspaces/other").set({ status: "active" }),
      database.doc(base + "users/executive").set({ role: "sales_executive", status: "active" }),
      database.doc(base + "users/manager").set({ role: "sales_manager", status: "active" }),
      database.doc(base + "users/revoked").set({ role: "admin", status: "inactive" }),
      database.doc(base + "conversations/own").set({ assignedTo: "executive" }),
      database.doc(base + "conversations/own/messages/msg").set({ text: "Synthetic" }),
      database.doc(base + "conversations/other").set({ assignedTo: "another" }),
      database.doc(base + "notifications/own").set({ recipientId: "executive" }),
      database.doc(base + "aiProviders/openai").set({ enabled: false }),
      database.doc("workspaces/other/conversations/own").set({ assignedTo: "executive" }),
    ]);
  });
});
afterAll(async () => { await environment?.cleanup(); });

it("restricts conversation reads and queries to the staff member's scope", async () => {
  const executive = environment.authenticatedContext("executive").firestore();
  const manager = environment.authenticatedContext("manager").firestore();
  const base = "workspaces/shivansh/";
  await assertSucceeds(executive.doc(base + "conversations/own/messages/msg").get());
  await assertFails(executive.doc(base + "conversations/other").get());
  await assertFails(executive.collection(base + "conversations").get());
  await assertSucceeds(executive.collection(base + "conversations").where("assignedTo", "==", "executive").get());
  await assertSucceeds(manager.doc(base + "conversations/other").get());
  await assertFails(executive.doc("workspaces/other/conversations/own").get());
});
it("denies anonymous, inactive, private, and mutation requests", async () => {
  const base = "workspaces/shivansh/";
  const executive = environment.authenticatedContext("executive").firestore();
  await assertFails(environment.unauthenticatedContext().firestore().doc(base + "conversations/own").get());
  await assertFails(environment.authenticatedContext("revoked").firestore().doc(base + "conversations/own").get());
  await assertSucceeds(executive.doc(base + "notifications/own").get());
  await assertFails(executive.doc(base + "aiProviders/openai").get());
  await assertFails(executive.doc(base + "conversations/own").update({ assignedTo: "another" }));
});
it("denies archived workspace reads and all direct access to routing and discovery", async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      db.doc("workspaces/archived").set({ status: "archived" }),
      db.doc("workspaces/archived/users/executive").set({ role: "admin", status: "active", owner: true }),
      db.doc("workspaces/archived/conversations/thread").set({ assignedTo: "executive" }),
      db.doc("workspaceMemberships/executive").set({ workspaces: ["shivansh"] }),
      db.doc("socialAccountRoutes/instagram").set({ workspaceId: "shivansh" }),
      db.doc("workspaces/other/users/manager").set({ role: "sales_executive", status: "active" }),
      db.doc("workspaces/other/conversations/assigned").set({ assignedTo: "manager" }),
    ]);
  });
  const executive = environment.authenticatedContext("executive").firestore();
  const manager = environment.authenticatedContext("manager").firestore();
  await assertFails(executive.doc("workspaces/archived/conversations/thread").get());
  await assertFails(executive.doc("workspaceMemberships/executive").get());
  await assertFails(executive.doc("socialAccountRoutes/instagram").get());
  await assertSucceeds(manager.doc("workspaces/other/conversations/assigned").get());
  await assertFails(manager.doc("workspaces/other/conversations/own").get());
});

it("denies direct reads if the workspace root is missing", async () => {
  const base = "workspaces/missing/";
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      db.doc(base + "users/executive").set({ role: "admin", status: "active" }),
      db.doc(base + "conversations/thread").set({ assignedTo: "executive" }),
      db.doc(base + "conversations/thread/messages/msg").set({ text: "Synthetic" }),
      db.doc(base + "notifications/own").set({ recipientId: "executive" }),
    ]);
  });
  const db = environment.authenticatedContext("executive").firestore();
  await assertFails(db.doc(base + "conversations/thread").get());
  await assertFails(db.doc(base + "conversations/thread/messages/msg").get());
  await assertFails(db.doc(base + "notifications/own").get());
});

it.runIf(storage)("blocks storage reads and writes in the foundation", async () => {
  const file = environment.authenticatedContext("manager").storage().ref("workspaces/shivansh/private.txt");
  await assertFails(file.getMetadata());
  await assertFails(Promise.resolve(file.putString("Synthetic")));
});
