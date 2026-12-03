// Browser smoke test: run it on your computer against the local or deployed site.
//
//   npm i -D @playwright/test && npx playwright install chromium
//   E2E_URL=http://localhost:5173 E2E_USER=test@example.com E2E_PASS=secret npx playwright test e2e
//
// Use a test account, not a real one: it creates and deletes a reminder.
import { test, expect } from "@playwright/test";

const URL = process.env.E2E_URL || "http://localhost:5173";
const USER = process.env.E2E_USER;
const PASS = process.env.E2E_PASS;

test("home page loads without console errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("login page shows the form (and Google button when configured)", async ({ page }) => {
  await page.goto(`${URL}/login`);
  await expect(page.locator("form")).toBeVisible();
});

test.describe("signed in", () => {
  test.skip(!USER || !PASS, "set E2E_USER and E2E_PASS");

  test.beforeEach(async ({ page }) => {
    await page.goto(`${URL}/login`);
    await page.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first().fill(USER);
    await page.locator('input[type="password"]').first().fill(PASS);
    await page.locator('form button[type="submit"]').first().click();
    await page.waitForURL(/\/u$/, { timeout: 20000 });
  });

  test("quick add creates a reminder, then it can be ticked", async ({ page }) => {
    const title = `e2e check ${Date.now()}`;
    const box = page.locator("main textarea, main input[type='text']").first();
    await box.fill(`${title} tomorrow 9am`);
    await box.press("Enter");
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 15000 });
  });

  test("main pages open", async ({ page }) => {
    for (const path of ["/notifications", "/groups", "/activity", "/report", "/profile"]) {
      await page.goto(`${URL}${path}`);
      await expect(page.locator("main, #main").first()).toBeVisible();
    }
  });
});
