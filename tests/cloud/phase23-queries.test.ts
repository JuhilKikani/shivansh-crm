import { applicationDefault, deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { expect, it, vi } from "vitest";
import { FirebaseCrmRepository } from "@/lib/firebase/crm-repository";
import type { CrmContext } from "@/lib/firebase/crm-auth";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/crm-auth", () => ({ CrmError: class extends Error {} }));

it("reads Phase 2.3 queries from the existing isolated Cloud Firestore fixture", async () => {
  expect(process.env.CRM_CLOUD_VERIFY_EXISTING).toBe("shivanshcrm");
  expect(Object.entries(process.env).some(([key, value]) => key.endsWith("_EMULATOR_HOST") && value)).toBe(false);
  const app = initializeApp({ projectId: "shivanshcrm", credential: applicationDefault() }, "phase23-readonly");
  try {
    const db = getFirestore(app);
    const fixtures = await db.collection("workspaces").where("synthetic", "==", true).limit(20).get();
    const root = fixtures.docs.find(item => item.id.startsWith("phase22-synthetic-"))?.ref;
    if (!root) throw Error("The isolated Phase 2.2 workspace could not be located.");
    const actor = (await root.collection("users").where("role", "==", "admin").limit(1).get()).docs[0].ref;
    const workspace = root.id;
    const staff = { uid: actor.id, workspace, name: "Synthetic verification administrator", role: "admin", demo: false, owner: false } as const;
    const context: CrmContext = { workspace, root, actor, staff, db, bootstrapWorkspace: "shivansh-development", company: await root.get(), summary: { id: workspace, name: workspace, owner: false, accent: "#0f766e", logoUrl: "", archived: false }, auth: getAuth(app), projectId: "shivanshcrm", emulator: false, origin: "http://localhost:3000" };
    const repository = new FirebaseCrmRepository(context);
    const executive = new FirebaseCrmRepository({ ...context, staff: { ...staff, role: "sales_executive" } });
    const [admin, sales, studio, notices, source, recent, instructions, workload, audits, products] = await Promise.all([
      Promise.all([repository.dashboard(30), repository.dashboardOperations(7), repository.followUpSummary(), repository.list("followUps", { state: "active", due: "Upcoming" })]),
      Promise.all([executive.dashboardOperations(7), executive.followUpSummary(), executive.list("followUps", { state: "active", due: "Overdue" })]),
      repository.trainingSummary(),
      repository.list("notifications", { state: "active", notificationState: "unread" }),
      repository.list("leads", { state: "active", source: "Instagram" }),
      repository.list("leads", { state: "active", leadDays: 90 }),
      repository.list("knowledgeBase", { state: "active", q: "AI instructions · Approved", filter: "category", value: "Sales handling instructions" }),
      repository.teamWorkload(actor.id),
      repository.list("auditLogs", { state: "active", auditAction: "created" }),
      repository.list("products", { state: "active", filter: "availability", value: "Unconfigured" }),
    ]);
    expect(admin[0].totals.leads).toBeGreaterThan(0);
    expect(admin[1].queues["Upcoming follow-ups"].some(item => String(item.name).includes("Synthetic Phase 2.2"))).toBe(true);
    expect(admin[2].Upcoming).toBe(admin[3].items.length);
    expect(sales[0].queues).toHaveProperty("Recent conversations");
    expect(sales[1].Overdue).toBe(sales[2].items.length);
    expect(studio.languages.English).toBeGreaterThan(0);
    expect(notices.items.every(item => !item.read)).toBe(true);
    expect(source.items.every(item => item.source === "Instagram")).toBe(true);
    expect(recent.items).toBeDefined();
    expect(instructions.items).toBeDefined();
    expect(workload.assigned).toBeGreaterThan(0);
    expect(audits.items.length).toBeGreaterThan(0);
    expect(products.items.length).toBeGreaterThan(0);
  } finally { await deleteApp(app); }
});
