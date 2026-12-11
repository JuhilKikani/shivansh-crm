import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

export async function verifyCompanies({ origin, session, makeIdentity, db, workspace, executive, executiveCookie }) {
  const owner = await makeIdentity("phase24-owner", true, "admin");
  const root = db.collection("workspaces").doc(workspace);
  await root.set({ profile: { name: "Synthetic Embro", slug: "synthetic-embro" }, status: "active" });
  await root.collection("users").doc(owner.uid).update({ owner: true });
  const response = await session({ idToken: owner.idToken });
  assert.equal(response.status, 200);
  const ownerCookie = response.headers.get("set-cookie").split(";")[0];
  async function call(path, company, expected, { body, cookie = ownerCookie } = {}) {
    const url = new URL(path, origin);
    if (company) url.searchParams.set("workspace", company);
    const reply = await fetch(url, { method: body ? "POST" : "GET", headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined });
    const result = await reply.json();
    assert.equal(reply.status, expected, path + " " + JSON.stringify(result));
    return result;
  }
  const request = (resource, company, status, options) => call("/api/crm/" + resource, company, status, options);
  const create = (resource, company, data) => request(resource, company, 201, { body: { action: "save", data } });
  const input = { action: "create", profile: { name: "Synthetic Blanks", slug: "synthetic-blanks", accent: "#1d4ed8" } };
  await call("/api/companies", workspace, 403, { body: input, cookie: executiveCookie });
  const { id: second } = await call("/api/companies", workspace, 201, { body: input });
  await request("customers", null, 400);
  await request("customers", second, 403, { cookie: executiveCookie });
  await request("customers", second, 403, { cookie: executiveCookie, body: { action: "save", data: { name: "Denied" } } });
  await call("/api/workspace-selection", second, 403, { cookie: executiveCookie, body: {} });
  const companies = await call("/api/companies", workspace, 200);
  assert.deepEqual(companies.map(item => item.id).sort(), [workspace, second].sort());
  assert.ok(companies.every(item => item.owner));
  await call("/api/workspace-selection", second, 200, { body: {} });
  const fixtures = new Map();
  for (const company of [workspace, second]) {
    const marker = company === workspace ? "Synthetic A" : "Synthetic B";
    const customer = await create("customers", company, { name: marker + " customer", assignedTo: owner.uid });
    const lead = await create("leads", company, { name: marker + " lead", customerId: customer.id, assignedTo: owner.uid });
    const product = await create("products", company, { name: marker + " product", category: "Garments", itemType: company === workspace ? "Customization service" : "Physical product" });
    const rows = { customers: customer.id, leads: lead.id, products: product.id };
    rows.conversations = (await create("conversations", company, { name: marker + " conversation", customerId: customer.id })).id;
    rows.catalogues = (await create("catalogues", company, { name: marker + " catalogue", productIds: [product.id] })).id;
    rows.knowledgeBase = (await create("knowledgeBase", company, { name: marker + " knowledge", category: "Product knowledge", content: marker })).id;
    rows.trainingExamples = (await create("trainingExamples", company, { name: marker + " example", customerMessage: marker, response: "Synthetic response", language: "English" })).id;
    const settings = await db.doc("workspaces/" + company + "/settings/workspace").get();
    const provider = company === workspace ? "OpenAI" : "Anthropic Claude";
    if (settings.exists) {
      await request("settings", company, 200, { body: { action: "save", id: settings.id, revision: settings.get("revision"), data: { provider } } });
    } else await create("settings", company, { provider });
    const notices = await request("notifications", company, 200);
    assert.ok(notices.items.some(item => item.entityId === lead.id));
    rows.notifications = notices.items.find(item => item.entityId === lead.id).id;
    assert.ok((await request("dashboard", company, 200)).totals.customers > 0);
    fixtures.set(company, rows);
  }
  assert.equal((await request("dashboard", second, 200)).totals.customers, 1);
  for (const [resource, id] of Object.entries(fixtures.get(workspace))) await request(resource + "?id=" + id, second, 404);
  for (const [resource, id] of Object.entries(fixtures.get(second))) await request(resource + "?id=" + id, workspace, 404);
  await request("leads", second, 404, { body: { action: "save", data: { name: "Foreign reference", customerId: fixtures.get(workspace).customers } } });
  await request("customers", second, 400, { body: { action: "save", data: { name: "Foreign assignment", assignedTo: executive.uid } } });
  const settingsA = await request("settings?id=workspace", workspace, 200);
  const settingsB = await request("settings?id=workspace", second, 200);
  assert.equal(settingsA.provider, "OpenAI");
  assert.equal(settingsB.provider, "Anthropic Claude");

  if (process.env.CRM_FIREBASE_BROWSER === "1") await verifyTabs(origin, ownerCookie, workspace, second);

  await request("users", second, 201, { body: { action: "provision", email: executive.email } });
  const membership = await request("users?id=" + executive.uid, second, 200);
  await request("users", second, 200, { body: { action: "save", id: executive.uid, revision: membership.revision, data: { displayName: "Synthetic staff", role: "sales_manager", status: "active" } } });
  const staffCompanies = await call("/api/companies", workspace, 200, { cookie: executiveCookie });
  assert.equal(staffCompanies.find(item => item.id === workspace).role, "sales_executive");
  assert.equal(staffCompanies.find(item => item.id === second).role, "sales_manager");
  const memberRef = db.doc("workspaces/" + second + "/users/" + executive.uid);
  await memberRef.update({ status: "inactive" });
  await request("customers", second, 403, { cookie: executiveCookie });

  const profile = { name: "Synthetic Blanks", slug: "synthetic-blanks", businessType: "Synthetic garment offering", timezone: "Asia/Kolkata" };
  await call("/api/companies", second, 200, { body: { action: "profile", revision: 1, profile } });
  await call("/api/companies", second, 409, { body: { action: "profile", revision: 1, profile } });
  const configured = (await call("/api/companies", workspace, 200)).find(item => item.id === second);
  assert.equal(configured.profile.businessType, profile.businessType);
  assert.equal((await db.doc("workspaces/" + second + "/companyProfileVersions/2").get()).exists, true);

  await call("/api/companies", second, 200, { body: { action: "status", status: "archived", revision: 2 } });
  await request("customers", second, 403);
  await call("/api/companies", second, 200, { body: { action: "status", status: "active", revision: 3 } });
  await request("customers?id=" + fixtures.get(second).customers, second, 200);
  console.log("Phase 2.4 direct API checks passed for discovery, authorization, all isolated resources, per-company roles and archival.");
}

async function verifyTabs(origin, cookie, first, second) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    await mkdir("test-results/phase24", { recursive: true });
    for (const [name, options] of [["desktop", { viewport: { width: 1360, height: 900 } }],
      ["mobile", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
      const context = await browser.newContext(options);
      context.setDefaultNavigationTimeout(90_000);
      const separator = cookie.indexOf("=");
      await context.addCookies([{ name: cookie.slice(0, separator), value: cookie.slice(separator + 1), url: origin }]);
      const a = await context.newPage();
      const b = await context.newPage();
      const page = (company, section) => origin + "/w/" + company + "/" + section;
      await Promise.all([a.goto(page(first, "products")), b.goto(page(second, "products"))]);
      await a.getByText("Synthetic A product", { exact: true }).waitFor();
      await b.getByText("Synthetic B product", { exact: true }).waitFor();
      assert.equal(await a.getByText("Synthetic B product", { exact: true }).count(), 0);
      assert.equal(await b.getByText("Synthetic A product", { exact: true }).count(), 0);
      await a.screenshot({ path: "test-results/phase24/" + name + "-embro.png" });
      await b.screenshot({ path: "test-results/phase24/" + name + "-blanks.png" });
      await b.getByRole("button", { name: /Add Product/i }).click();
      await b.getByLabel("Name", { exact: true }).fill("Scoped " + name + " product");
      await b.getByLabel("Category", { exact: true }).fill("Garments");
      await b.getByRole("button", { name: "Save product" }).click();
      await b.getByText("Scoped " + name + " product", { exact: true }).waitFor();
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await a.route(url => url.pathname === "/api/crm/products" && url.searchParams.get("workspace") === first,
        async route => { await gate; await route.fulfill({ json: { items: [{ id: "stale", name: "Stale company product" }] } }).catch(() => {}); });
      const delayed = a.waitForRequest(request => request.url().includes("/api/crm/products") && request.url().includes("workspace=" + first));
      await a.reload();
      await delayed;
      await a.getByRole("button", { name: /Switch company, Synthetic Embro/ }).click();
      await a.getByRole("menuitem", { name: "Synthetic Blanks" }).click();
      await a.waitForURL(page(second, "dashboard"));
      release();
      await a.goto(page(second, "products"));
      await a.getByText("Scoped " + name + " product", { exact: true }).waitFor();
      assert.equal(await a.getByText("Stale company product", { exact: true }).count(), 0);
      await a.getByRole("button", { name: /Switch company, Synthetic Blanks/ }).click();
      await a.getByRole("menuitem", { name: "Synthetic Embro" }).click();
      await a.waitForURL(page(first, "dashboard"));
      assert.equal(new URL(b.url()).pathname, new URL(page(second, "products")).pathname);
      await a.goto(origin + "/dashboard");
      await a.waitForURL(page(first, "dashboard"));
      for (const [section, heading] of [
        ["inbox", "Live Inbox"], ["leads", "Leads"], ["followups", "Follow-ups"], ["customers", "Customers"],
        ["catalogues", "Catalogues"], ["training", "AI Training Studio"], ["knowledge", "Knowledge Base"],
        ["ai-providers", "AI Providers"], ["playground", "AI Playground"], ["automations", "Automations"],
        ["comments", "Social Comments"], ["team", "Sales Team"], ["notifications", "Notifications"], ["analytics", "Analytics"],
        ["company-profile", "Company Profile"], ["companies", "Manage Companies"], ["integrations", "Integrations"],
      ]) {
        await a.goto(page(first, section));
        await a.getByRole("heading", { name: heading, exact: true }).waitFor();
      }
      await context.close();
    }
  } finally { await browser.close(); }
}
