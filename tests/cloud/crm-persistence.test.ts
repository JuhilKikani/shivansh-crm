import { randomUUID } from "node:crypto";
import { applicationDefault, deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { expect, it, vi } from "vitest";
import type { CrmContext } from "@/lib/firebase/crm-auth";
import { FirebaseCrmRepository } from "@/lib/firebase/crm-repository";
import type { Resource } from "@/lib/crm/resources";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/crm-auth", () => ({
  CrmError: class extends Error {
    constructor(public readonly status: number, message: string) { super(message); }
  },
}));

it("persists synthetic CRM records to a separate shivanshcrm workspace", async () => {
  expect(process.env.CRM_CLOUD_VERIFY).toBe("shivanshcrm");
  expect(Object.entries(process.env).some(([key, value]) => key.endsWith("_EMULATOR_HOST") && value)).toBe(false);
  const projectId = "shivanshcrm";
  const workspace = "phase22-synthetic-" + randomUUID();
  const app = initializeApp({ projectId, credential: applicationDefault() }, workspace);
  try {
    const db = getFirestore(app);
    const auth = getAuth(app);
    const main = db.doc("workspaces/shivansh-development");
    const admins = await main.collection("users").where("role", "==", "admin").where("status", "==", "active").limit(1).get();
    const source = admins.docs[0];
    expect(source).toBeDefined();
    const identity = await auth.getUser(source.id);
    expect(identity.disabled).toBe(false);
    expect(identity.emailVerified).toBe(true);
    const root = db.doc("workspaces/" + workspace);
    const actor = root.collection("users").doc(identity.uid);
    const batch = db.batch();
    batch.create(root, { name: "Synthetic Phase 2.2 verification workspace", synthetic: true });
    batch.create(actor, { displayName: "Synthetic verification administrator", searchName: "synthetic verification administrator", status: "active", role: "admin" });
    await batch.commit();
    const staff = { uid: identity.uid, workspace, name: "Synthetic verification administrator", role: "admin", demo: false, owner: false } as const;
    const dbContext: CrmContext = { auth, db, root, actor, staff, workspace, bootstrapWorkspace: "shivansh-development", company: await root.get(), summary: { id: workspace, name: workspace, owner: false, accent: "#0f766e", logoUrl: "", archived: false }, projectId, emulator: false, origin: "http://localhost:3000" };
    const repository = new FirebaseCrmRepository(dbContext);
    const resources: Resource[] = ["conversations", "leads", "followUps", "products", "productCategories", "catalogues", "customers", "trainingExamples", "knowledgeBase", "users", "notifications", "settings", "auditLogs"];
    await Promise.all(resources.map(resource => repository.list(resource, { state: "active" })));
    expect((await repository.dashboard(30)).totals).toMatchObject({ customers: 0, leads: 0, periodLeads: 0, orders: 0 });
    const customer = await repository.save("customers", { data: { name: "Synthetic Phase 2.2 customer" } });
    const product = await repository.save("products", { data: { name: "Synthetic Phase 2.2 product", category: "Hoodies" } });
    const leadData = { name: "Synthetic Phase 2.2 lead", customerId: customer.id, product: "Hoodies", assignedTo: actor.id };
    const lead = await repository.save("leads", { data: leadData });
    await repository.save("leads", { id: lead.id, revision: lead.revision, data: { ...leadData, stage: "Qualified" } });
    const catalogue = await repository.save("catalogues", { data: { name: "Synthetic Phase 2.2 catalogue", externalUrl: "https://example.test/catalogue", productIds: [product.id] } });
    const followUp = await repository.save("followUps", { data: { name: "Synthetic Phase 2.2 follow-up", customerId: customer.id, leadId: lead.id, dueAt: "2099-12-06T11:00:00.000Z" } });
    const knowledge = await repository.save("knowledgeBase", { data: { name: "Synthetic Phase 2.2 knowledge", content: "Synthetic draft only.", category: "Product knowledge" } });
    const training = await repository.save("trainingExamples", { data: { name: "Synthetic Phase 2.2 example", customerMessage: "Do you have hoodies?", response: "Which size interests you?", language: "English" } });
    const secondApp = initializeApp({ projectId, credential: applicationDefault() }, workspace + "-readback");
    try {
      const secondDb = getFirestore(secondApp);
      const secondRoot = secondDb.doc(root.path);
      const second = new FirebaseCrmRepository({ ...dbContext, db: secondDb, root: secondRoot, actor: secondRoot.collection("users").doc(actor.id) });
      expect((await second.get("leads", lead.id)).stage).toBe("Qualified");
      expect(await second.get("catalogues", catalogue.id)).toMatchObject({ externalUrl: "https://example.test/catalogue", productIds: [product.id] });
      for (const [resource, record] of [["customers", customer], ["products", product], ["catalogues", catalogue], ["followUps", followUp], ["knowledgeBase", knowledge], ["trainingExamples", training]] as const) {
        expect((await second.get(resource, record.id)).name).toBe(record.name);
      }
      expect((await second.dashboard(30)).totals).toMatchObject({ customers: 1, leads: 1, qualified: 1, pending: 1 });
    } finally { await deleteApp(secondApp); }
    console.log("Cloud persistence verified; synthetic records retained in " + workspace);
  } finally { await deleteApp(app); }
});
