import assert from "node:assert/strict";

export async function verifyCrmRuntime(origin, cookie, workspace) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    const context = await browser.newContext();
    const separator = cookie.indexOf("=");
    await context.addCookies([{ name: cookie.slice(0, separator), value: cookie.slice(separator + 1), url: origin }]);
    const page = await context.newPage();
    const runtimeErrors = [];
    page.on("pageerror", error => runtimeErrors.push(error.name));
    const empty = await page.goto(origin + "/w/" + workspace + "/products");
    assert.equal(empty.status(), 200);
    await page.getByText("No products yet", { exact: true }).waitFor();
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route("**/api/crm/dashboard?days=7&workspace=*", async route => {
      await gate;
      await route.fulfill({ json: { totals: { customers: 99 }, breakdowns: {} } }).catch(() => {});
    });
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    const metric = page.locator(".metric").filter({ hasText: "Total customers" });
    await metric.getByText("0", { exact: true }).waitFor();
    const date = page.getByRole("combobox", { name: "Date range" });
    await date.click();
    const stale = page.waitForRequest(request => request.url().includes("dashboard?days=7"));
    await page.getByRole("option", { name: "Last 7 days" }).click();
    await stale;
    await date.click();
    await page.getByRole("option", { name: "Last 90 days" }).click();
    await metric.getByText("0", { exact: true }).waitFor();
    release();
    await page.getByRole("link", { name: "Products", exact: true }).click();
    await page.getByText("No products yet", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await metric.getByText("0", { exact: true }).waitFor();
    assert.deepEqual(runtimeErrors, []);
    console.log("CRM browser runtime regression passed: empty products, zero metrics, rapid date change and navigation.");
  } finally { await browser.close(); }
}
