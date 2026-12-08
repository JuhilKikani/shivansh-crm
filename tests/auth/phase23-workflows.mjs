import assert from "node:assert/strict";

export async function verifySpecializedCrm(origin, cookie, workspace) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  const separator = cookie.indexOf("=");
  const authorize = context => context.addCookies([{ name: cookie.slice(0, separator), value: cookie.slice(separator + 1), url: origin }]);
  const context = await browser.newContext({ viewport: { width: 1450, height: 950 } });
  await authorize(context);
  const page = await context.newPage();
  page.setDefaultTimeout(18_000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const label = text => page.getByLabel(text, { exact: true });
  const button = text => page.getByRole("button", { name: text, exact: true });
  const nav = path => page.goto(origin + "/w/" + workspace + path);
  const unique = "Phase 2.3 " + Date.now();
  const customer = unique + " Customer";
  const product = unique + " Product";
  const lead = unique + " Lead";
  const catalogue = unique + " Catalogue";
  const example = unique + " Example";
  const searchList = async (name, value) => { await label("Search " + name).fill(value); await button("Search").click(); };
  const choose = async (field, value) => {
    await button("Choose " + field).click();
    await label("Search " + field.toLowerCase()).fill(value);
    await button(value).click();
    const close = page.getByRole("button", { name: "Choose " + field, exact: true });
    if (await close.getAttribute("aria-expanded") === "true") await close.click();
  };
  try {
    await nav("/customers");
    await button("Add Customer").click();
    await label("Name").fill(customer);
    await button("Save customer").click();
    await button(customer).waitFor();

    await nav("/products");
    await button("Add Product").click();
    await label("Name").fill(product);
    await label("Category").fill("Hoodies");
    await button("Add variant").click();
    await label("SKU").last().fill("P23-SM");
    await label("Color").fill("Grey");
    await button("Add pricing tier").click();
    await label("Minimum quantity").fill("25");
    await label("Unit price").fill("100");
    await button("Save product").click();
    await button("View " + product).click();
    await page.getByText("25+ units · 100 per unit").waitFor();

    await nav("/leads");
    await button("New Lead").click();
    await label("Name").fill(lead);
    await choose("Customer", customer);
    await button("Choose Assigned salesperson").last().click();
    const editor = page.getByRole("dialog");
    const staffSearch = editor.getByLabel("Search assigned salesperson");
    await staffSearch.fill("workspace-admin");
    const staff = editor.getByRole("button", { name: "workspace-admin", exact: true }).first();
    await staff.click();
    await button("Save lead").click();
    await page.getByRole("combobox", { name: lead + " stage" }).waitFor();
    await page.getByRole("combobox", { name: "Lead view" }).click();
    await page.getByRole("option", { name: "Table", exact: true }).click();
    await button(lead).click();
    await button("Edit lead").click();
    await label("Quantity").fill("25");
    await button("Save lead").click();
    await button(lead).click();
    await button("Schedule follow-up").click();
    await label("Name").fill(unique + " Follow-up");
    await label("Due date and time").fill("2099-12-01T14:00");
    await button("Save follow-up").click();

    await nav("/followups");
    await button("Upcoming").click();
    const follow = page.getByRole("row").filter({ hasText: unique + " Follow-up" });
    await follow.getByRole("button", { name: "Complete", exact: true }).click();
    await button("Completed").click();
    await follow.waitFor();

    await nav("/catalogues");
    await button("Add Catalogue").click();
    await label("Name").fill(catalogue);
    await label("Google Drive link").fill("https://drive.google.com/file/d/synthetic/view");
    await choose("Related products", product);
    await button("Save catalogue").click();
    await button("View " + catalogue).click();
    await button("Approve for sharing").click();
    await page.getByText("Approved for sharing", { exact: false }).first().waitFor();
    await button("View " + catalogue).click();
    await button("Activate").click();
    await page.getByRole("link", { name: "Open Google Drive catalogue" }).first().waitFor();
    await page.getByText("Active", { exact: true }).last().waitFor();

    await nav("/training");
    await page.getByText("Total training examples").waitFor();
    for (const tab of ["Overview", "AI Instructions", "Conversation Examples", "Language Training", "Business Knowledge", "FAQs", "Sales Rules", "Human Handover Rules", "Response Feedback", "Training History"]) await page.getByRole("tab", { name: tab, exact: true }).waitFor();
    await page.getByRole("tab", { name: "AI Instructions" }).click();
    await label("AI identity").fill("Synthetic sales training assistant");
    await button("Save draft").click();
    await page.getByText("Draft saved.").waitFor();
    await button("Approve instructions").click();
    await page.getByText("Instructions approved.").waitFor();
    await page.getByRole("tab", { name: "Conversation Examples" }).click();
    await button("Add Training Example").click();
    await label("Name").fill(example);
    await page.getByRole("dialog").getByRole("combobox", { name: "Language", exact: true }).selectOption("English");
    for (const text of ["Need hoodies", "Which sizes?"]) {
      await button("Add message turn").click();
      await label("Message").last().fill(text);
    }
    await button("Move turn up").last().click();
    await button("Move turn down").first().click();
    await button("Save training example").click();
    await button(example).click();
    await page.getByText("Which sizes?", { exact: false }).first().waitFor();
    await button("Version history").click();
    await page.getByRole("heading", { name: "Versions", exact: true }).waitFor();

    await nav("/knowledge");
    await page.getByRole("combobox", { name: "Knowledge category" }).click();
    await page.getByRole("option", { name: "Frequently asked questions" }).click();
    await button("Add Knowledge Entry").waitFor();

    await nav("/inbox");
    await button("New Conversation").click();
    await label("Name").fill(unique + " Conversation");
    await choose("Customer", customer);
    await button("Save conversation").click();
    await page.getByRole("button", { name: new RegExp(unique + " Conversation") }).click();
    await label("Message composer").fill("Internal CRM verification message");
    await button("Save internal message").click();
    await page.getByRole("log").getByText("Internal CRM verification message", { exact: true }).waitFor();
    await page.getByRole("complementary").getByRole("heading", { name: "Customer profile" }).waitFor();
    await page.screenshot({ path: "test-results/phase23-inbox-desktop.png" });

    await nav("/ai-providers");
    await button("Add API key").first().click();
    await page.getByRole("dialog", { name: "Credential setup pending" }).waitFor();
    assert.equal(await page.getByRole("dialog").locator("input").count(), 0);
    await button("Cancel").click();
    await button("Refresh models").first().click();
    await page.getByRole("combobox", { name: "Provider", exact: true }).click();
    await page.getByRole("option", { name: "OpenAI", exact: true }).click();
    await page.getByRole("combobox", { name: "AI model" }).click();
    await page.getByRole("option").first().click();
    await page.getByRole("combobox", { name: "Thinking level" }).waitFor();
    await button("Save provider preferences").click();
    await page.getByText("Provider preferences saved.").waitFor();

    await nav("/playground");
    await label("Sample customer message").fill("Synthetic hoodie enquiry");
    await label("Conversation context").fill("A sample order");
    await button("Compare demo responses").click();
    await page.getByText("simulated tokens", { exact: false }).first().waitFor();

    await nav("/dashboard");
    for (const heading of ["Recent conversations", "Recent qualified leads", "Upcoming follow-ups", "Overdue follow-ups", "Sales team activity", "Recent notifications", "Integration health", "AI provider status"]) await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    await page.screenshot({ path: "test-results/phase23-dashboard-desktop.png", fullPage: true });
    await nav("/products");
    await searchList("products", product);
    await button("View " + product).waitFor();
    assert.deepEqual(errors, []);

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await authorize(mobile);
    const phone = await mobile.newPage();
    await phone.goto(origin + "/w/" + workspace + "/inbox");
    await phone.getByRole("button", { name: new RegExp(unique + " Conversation") }).click();
    await phone.getByRole("button", { name: "Back to conversations" }).waitFor();
    await phone.getByRole("log").getByText("Internal CRM verification message", { exact: true }).waitFor();
    await phone.screenshot({ path: "test-results/phase23-inbox-mobile.png" });
    await mobile.close();
    console.log("Phase 2.3 authenticated desktop and mobile workflows passed.");
  } finally { await browser.close(); }
}
