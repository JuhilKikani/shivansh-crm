import assert from "node:assert/strict";
import { verifyCrmRuntime } from "./crm-runtime.mjs";
import { verifySpecializedCrm } from "./phase23-workflows.mjs";

export async function verifyCrm({ origin, session, makeIdentity, db, workspace, executive, executiveCookie }) {
  const admin = await makeIdentity("workspace-admin", true, "admin");
  const secondExecutive = await makeIdentity("other-executive", true);
  async function cookieFor(actor) {
    const response = await session({ idToken: actor.idToken });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  }
  const adminCookie = await cookieFor(admin);
  const outsiderCookie = await cookieFor(secondExecutive);
  if (process.env.CRM_FIREBASE_BROWSER === "1") {
    await verifyCrmRuntime(origin, executiveCookie, workspace);
  }
  const root = db.collection("workspaces").doc(workspace);
  const foreign = db.doc("workspaces/foreign-project/customers/outside-customer");
  await foreign.set({ name: "Outside workspace" });

  async function call(resource, expected, { cookie = adminCookie, data, query, trusted = true } = {}) {
    const headers = { Cookie: cookie, ...(data ? { Origin: trusted ? origin : "https://foreign.example", "Content-Type": "application/json" } : {}) };
    const response = await fetch(origin + "/api/crm/" + resource + ("?" + new URLSearchParams({ ...query, workspace })), {
      method: data ? "POST" : "GET", headers, body: data ? JSON.stringify(data) : undefined,
    });
    const result = await response.json();
    assert.equal(response.status, expected, resource + " " + JSON.stringify(result));
    return result;
  }
  const create = (resource, data, cookie) => call(resource, 201, { cookie, data: { action: "save", data } });
  const get = (resource, id, cookie) => call(resource, 200, { cookie, query: { id } });
  await call("customers", 403, { data: { action: "save", data: { name: "Blocked" } }, trusted: false });
  await call("customers", 404, { query: { id: "outside-customer" } });
  await call("customers", 400, { data: { action: "save", data: { name: "Bad workspace", workspaceId: "foreign-project" } } });
  const customer = await create("customers", { name: "Synthetic Phase Two customer", phone: "98765 43210", assignedTo: executive.uid });
  await call("customers", 409, { data: { action: "save", data: { name: "Duplicate phone", whatsapp: "+91 9876543210" } } });
  await call("customers", 404, { cookie: outsiderCookie, query: { id: customer.id } });
  await call("customers", 403, { cookie: outsiderCookie, data: { action: "save", data: { name: "Wrong assignment", assignedTo: executive.uid } } });
  await call("users", 403, { cookie: executiveCookie, data: { action: "save", id: executive.uid, revision: 0, data: { displayName: "Escalation", status: "active", role: "admin" } } });
  await call("users", 409, { data: { action: "save", id: admin.uid, revision: 0, data: { displayName: "Last administrator", status: "inactive", role: "admin" } } });
  const results = await call("customers", 200, { query: { q: "synthetic phase" } });
  assert.ok(results.items.some(row => row.id === customer.id));
  const leadData = { name: "Synthetic Phase Two lead", customerId: customer.id, assignedTo: executive.uid, stage: "New Enquiry", product: "Hoodies", quantity: 40 };
  const lead = await create("leads", leadData, executiveCookie);
  assert.equal(lead.score, 20);
  await call("leads", 409, { data: { action: "save", data: leadData } });
  await call("leads", 200, { cookie: executiveCookie, data: { action: "save", id: lead.id, revision: lead.revision, data: { ...leadData, stage: "Qualified" } } });
  assert.equal((await get("leads", lead.id, executiveCookie)).stage, "Qualified");
  await call("leads", 409, { data: { action: "save", id: lead.id, revision: lead.revision, data: leadData } });
  const note = { action: "notes", id: lead.id, key: "retry-safe", text: "Synthetic internal note" };
  await call("leads", 201, { data: note });
  await call("leads", 201, { data: note });
  assert.equal((await call("leads", 200, { query: { id: lead.id, kind: "notes" } })).items.length, 1);
  const conversation = await create("conversations", { name: "Synthetic thread", customerId: customer.id, assignedTo: executive.uid, labels: ["demo"] });
  await call("conversations", 201, { cookie: executiveCookie, data: { action: "messages", id: conversation.id, key: "internal", text: "કેટલા પીસ જોઈએ?" } });
  const messages = await call("conversations", 200, { cookie: executiveCookie, query: { id: conversation.id, kind: "messages" } });
  assert.equal(messages.items[0].deliveryStatus, "local");
  assert.equal(messages.items[0].externalMessageId, undefined);
  const followUp = await create("followUps", { name: "Review test lead", customerId: customer.id, leadId: lead.id, assignedTo: executive.uid, dueAt: "2099-12-06T11:00:00.000Z" });
  assert.equal((await get("followUps", followUp.id, executiveCookie)).status, "Pending");
  const product = await create("products", { name: "Synthetic product", category: "Hoodies" });
  const updated = await call("products", 200, { data: { action: "save", id: product.id, revision: product.revision, data: { name: "Synthetic product updated", category: "Hoodies" } } });
  assert.equal(updated.basePrice, undefined);
  const driveUrl = "https://drive.google.com/file/d/synthetic-catalogue/view";
  const catalogueData = { name: "Synthetic catalogue", productIds: [product.id], categories: ["Hoodies"], driveUrl, active: true };
  const catalogue = await create("catalogues", catalogueData);
  assert.equal((await call("catalogue-sharing", 200, { query: { category: "Hoodies" } })).length, 0);
  await call("catalogues", 403, { cookie: executiveCookie, data: { action: "save", id: catalogue.id, revision: catalogue.revision, data: { ...catalogueData, approvedForSharing: true } } });
  await call("catalogues", 200, { data: { action: "save", id: catalogue.id, revision: catalogue.revision, data: { ...catalogueData, approvedForSharing: true } } });
  assert.equal((await call("catalogue-sharing", 200, { query: { productId: product.id } }))[0].url, driveUrl);
  const externalProduct = await create("products", { name: "Synthetic Drive photo", category: "Hoodies", drivePhotoUrl: driveUrl });
  assert.equal((await get("products", externalProduct.id)).drivePhotoUrl, driveUrl);
  const health = await fetch(origin + "/api/database-health?workspace=" + workspace, { headers: { Cookie: executiveCookie } });
  assert.deepEqual(await health.json(), { firestore: "Connected" });
  if (process.env.STORAGE_EMULATOR_HOST) {
  async function upload(resource, entityId, name, mime, content, expected) {
    const response = await fetch(origin + "/api/crm-files?" + new URLSearchParams({ resource, entityId, name, workspace }), {
      method: "POST", headers: { Cookie: adminCookie, Origin: origin, "Content-Type": mime }, body: content,
    });
    const body = await response.json();
    assert.equal(response.status, expected, JSON.stringify(body));
    return body;
  }
  await upload("products", product.id, "spoof.png", "image/png", "invalid", 415);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC1sAAAAASUVORK5CYII=", "base64");
  const picture = await upload("products", product.id, "preview.png", "image/png", png, 201);
  const pdf = await upload("catalogues", catalogue.id, "demo.pdf", "application/pdf", "%PDF-1.4\n%%EOF", 201);
  assert.ok((await get("products", product.id)).files.includes(picture.id));
  const fileUrl = origin + "/api/crm-files?id=" + pdf.id + "&workspace=" + workspace;
  const download = await fetch(fileUrl, { headers: { Cookie: executiveCookie } });
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition"), /^attachment/);
  assert.equal((await fetch(fileUrl)).status, 401);
  assert.equal((await fetch(fileUrl, { method: "DELETE", headers: { Cookie: adminCookie, Origin: origin } })).status, 200);
  assert.equal((await fetch(fileUrl, { headers: { Cookie: executiveCookie } })).status, 404);
  } else {
    for (const method of ["GET", "POST", "DELETE"]) {
      const disabled = await fetch(origin + "/api/crm-files", { method });
      assert.equal(disabled.status, 404);
      assert.equal((await disabled.json()).message, "Firebase Storage is disabled.");
    }
  }
  const fact = { name: "Synthetic approved fact", content: "Example draft for development", category: "Product knowledge" };
  const knowledge = await create("knowledgeBase", fact);
  await call("knowledgeBase", 404, { cookie: executiveCookie, query: { id: knowledge.id } });
  await call("knowledgeBase", 200, { data: { action: "save", id: knowledge.id, revision: knowledge.revision, data: { ...fact, approval: "Approved", active: true } } });
  assert.equal((await get("knowledgeBase", knowledge.id, executiveCookie)).approval, "Approved");
  const trainingData = { name: "Synthetic Gujarati example", customerMessage: "નમસ્તે", response: "નમસ્તે", language: "Gujarati" };
  const example = await create("trainingExamples", trainingData);
  assert.equal(example.approval, "Draft");
  await call("trainingExamples", 200, { data: { action: "save", id: example.id, revision: example.revision, data: { ...trainingData, approval: "Approved" } } });
  assert.equal((await call("trainingExamples", 200, { query: { id: example.id, kind: "versions" } })).items.length, 2);
  const inbox = await call("notifications", 200, { cookie: executiveCookie });
  assert.ok(inbox.items.length);
  await call("notifications", 404, { cookie: outsiderCookie, query: { id: inbox.items[0].id } });
  await call("notifications", 200, { cookie: executiveCookie, data: { action: "read", id: inbox.items[0].id } });
  assert.equal((await get("notifications", inbox.items[0].id, executiveCookie)).read, true);
  await call("auditLogs", 403, { cookie: executiveCookie });
  await call("auditLogs", 405, { data: { action: "save", data: { action: "forged" } } });
  const audit = await call("auditLogs", 200);
  assert.ok(audit.items.some(row => row.entityId === lead.id));
  assert.ok(audit.items.every(row => row.workspaceId === workspace));
  assert.ok(!JSON.stringify(audit).includes("9876543210"));
  const { totals } = await call("dashboard", 200, { cookie: executiveCookie });
  assert.equal(totals.qualified, 1);
  assert.equal(totals.pending, 1);
  if (process.env.CRM_FIREBASE_BROWSER === "1") {
    const { chromium } = await import("playwright");
    const stored = [{ name: executiveCookie.split("=")[0], value: executiveCookie.split("=")[1], url: origin }];
    for (const iteration of [1, 2]) {
      const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
      try {
        const context = await browser.newContext();
        await context.addCookies(stored);
        const page = await context.newPage();
        await page.goto(origin + "/w/" + workspace + "/leads");
        await page.getByRole("button", { name: leadData.name, exact: true }).waitFor();
        if (iteration === 1) {
          await page.getByRole("combobox", { name: leadData.name + " stage" }).click();
          await page.getByRole("option", { name: "Negotiation", exact: true }).click();
          await page.getByText("Lead stage saved.").waitFor();
          await page.goto(origin + "/w/" + workspace + "/customers");
          await page.getByRole("button", { name: customer.name, exact: true }).waitFor();
          await page.goto(origin + "/w/" + workspace + "/leads");
          await page.reload();
        }
        await page.getByRole("combobox", { name: leadData.name + " stage" }).filter({ hasText: "Negotiation" }).waitFor();
      } finally { await browser.close(); }
    }
  }
  await call("customers", 200, { data: { action: "archive", id: customer.id, revision: customer.revision, archived: true } });
  assert.equal((await get("customers", customer.id)).archived, true);
  assert.ok((await root.collection("leads").doc(lead.id).get()).exists);
  console.log("CRM emulator passed: customer identity, transactions, notes, messages, catalogue and product files, approvals, staff access, scoped notifications, audits and dashboard.");
  if (process.env.CRM_FIREBASE_BROWSER === "1" && process.env.CRM_PHASE23_BROWSER === "1") await verifySpecializedCrm(origin, adminCookie, workspace);
  const memberWorkload = await call("team-workload", 200, { query: { id: executive.uid } });
  assert.ok(memberWorkload.assigned > 0);
  await call("team-workload", 403, { cookie: executiveCookie, query: { id: executive.uid } });
  const createdAudit = await call("auditLogs", 200, { query: { auditAction: "created" } });
  assert.ok(createdAudit.items.length && createdAudit.items.every(item => item.action === "created"));
  const dueCollection = root.collection("followUps");
  const batch = db.batch();
  for (let index = 0; index < 26; index++) {
    batch.set(dueCollection.doc("phase23-due-" + index), { name: "Synthetic paging task", status: "Pending", archived: false, dueAt: "2099-12-31T09:00:00.000Z", assignedTo: executive.uid, createdAt: new Date() });
  }
  await batch.commit();
  const upcoming = await call("followUps", 200, { cookie: executiveCookie, query: { due: "Upcoming" } });
  assert.equal(upcoming.items.length, 25);
  assert.ok(upcoming.nextCursor);
  const counts = await call("follow-up-summary", 200, { cookie: executiveCookie });
  assert.ok(counts.Upcoming >= 26);
  const secondPage = await call("followUps", 200, { cookie: executiveCookie, query: { due: "Upcoming", cursor: upcoming.nextCursor } });
  assert.equal(upcoming.items.length + secondPage.items.length, counts.Upcoming);
  return lead.id;
}
