import { test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "docs", "screenshots");
mkdirSync(outDir, { recursive: true });

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // Let the entrance transitions finish before the frame is captured.
  await page.waitForTimeout(500);
}

async function shot(page: Page, name: string) {
  await settle(page);
  await page.screenshot({ path: join(outDir, `${name}.png`), fullPage: false });
}

async function setTheme(page: Page, theme: "dark" | "light") {
  await page.goto("/");
  const current = await page.locator("html").getAttribute("data-theme");
  if (current !== theme) {
    await page
      .getByRole("button", { name: `Switch to ${theme} theme` })
      .click();
  }
  await page.locator("html").getAttribute("data-theme").then((value) => {
    if (value !== theme) throw new Error(`theme did not switch to ${theme}`);
  });
}

test.describe("screenshots", () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });

  test("desktop surfaces in both themes", async ({ page }) => {
    await setTheme(page, "dark");
    await page.goto("/");
    await shot(page, "01-home-dark-1440");

    await page.goto("/explore?q=free%20literature%20in%20Bengaluru%20this%20weekend");
    await shot(page, "02-explore-dark-1440");

    await page.goto("/events/bangalore-literature-festival-2026");
    await shot(page, "03-event-detail-dark-1440");

    await page.goto("/festivals");
    await shot(page, "04-festivals-dark-1440");

    await page.goto("/calendar");
    await shot(page, "05-calendar-dark-1440");

    await page.goto("/about");
    await shot(page, "06-about-dark-1440");

    await setTheme(page, "light");
    await page.goto("/");
    await shot(page, "07-home-light-1440");

    await page.goto("/explore?q=festival%20in%20February");
    await shot(page, "08-explore-light-1440");

    await page.goto("/calendar");
    await shot(page, "09-calendar-light-1440");

    await page.goto("/login");
    await shot(page, "10-login-light-1440");
  });

  test("auth and admin surfaces", async ({ page }) => {
    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    await page.goto("/signup");
    await page.getByLabel("Email").fill(`shots.${suffix}@local.test`);
    await page.getByLabel("Username").fill(`shots_${suffix}`);
    await page.getByLabel("Display name").fill("Screenshot Visitor");
    await page.getByLabel("Password", { exact: true }).fill("test password 123");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(/\/onboarding$/);
    await page.goto("/onboarding");
    await shot(page, "11-onboarding-dark-1440");

    await page.getByLabel("Interest level for Festival").selectOption("1");
    await page.getByLabel("Interest level for Literature").selectOption("0.7");
    await page.getByRole("button", { name: /Save and open the catalogue/ }).click();
    await page.waitForURL(/\/explore$/);
    await shot(page, "12-explore-personalised-dark-1440");

    await page.goto("/profile");
    await shot(page, "13-profile-dark-1440");

    await page.goto("/events/bangalore-literature-festival-2026");
    await page.getByRole("button", { name: /^Save Bangalore Literature Festival/ }).click();
    await page.getByRole("button", { name: "Create demo booking" }).click();
    await page.waitForURL(/\/bookings\/\d+$/);
    await shot(page, "14-demo-booking-dark-1440");
  });

  test("admin register", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email or username").fill("admin");
    await page.getByLabel("Password", { exact: true }).fill("admin password 123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForTimeout(800);
    await page.goto("/admin");
    await shot(page, "15-admin-overview-dark-1440");

    await page.goto("/admin/events");
    await shot(page, "16-admin-events-dark-1440");

    await page.goto("/admin/sources");
    await shot(page, "17-admin-sources-dark-1440");
  });

  test("mobile layouts at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await shot(page, "18-home-mobile-dark-390");

    await page.goto("/explore?q=festival");
    await shot(page, "20-explore-mobile-dark-390");

    await page.getByRole("button", { name: /^Filters/ }).click();
    await shot(page, "21-explore-filters-mobile-dark-390");

    await page.goto("/events/hornbill-festival-2026");
    await shot(page, "22-event-detail-mobile-dark-390");

    await page.goto("/calendar");
    await shot(page, "23-calendar-mobile-dark-390");

    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await shot(page, "24-home-mobile-dark-360");
  });

  test("wide layout at 1920px", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/");
    await shot(page, "25-home-dark-1920");
  });
});
