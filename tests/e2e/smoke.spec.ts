import { expect, test, type Page } from "@playwright/test";

const uniqueSuffix = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signUpNewUser(page: Page) {
  const suffix = uniqueSuffix();
  const email = `e2e.${suffix}@local.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Username").fill(`e2e_${suffix}`);
  await page.getByLabel("Display name").fill("E2E Visitor");
  await page.getByLabel("Password", { exact: true }).fill("test password 123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  return { email };
}

test.describe("public pages", () => {
  test("home renders the hero, live counts and rails", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "View event" })).toBeVisible();
    await expect(page.getByText(/\d+ verified upcoming records/i)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Categories" })).toBeVisible();
  });

  test("landing page makes the pitch and links into the catalogue", async ({ page }) => {
    await page.goto("/welcome");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /Browse the catalogue/i }).first()).toBeVisible();
    await expect(page.getByText("Verified upcoming", { exact: true })).toBeVisible();
    await expect(page.getByText("States and UTs", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Built for a night out/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Start with what is actually on/i })).toBeVisible();
  });

  test("plain-language search shows parsed chips and results", async ({ page }) => {
    await page.goto("/explore?q=free%20music%20in%20Bengaluru%20this%20weekend");
    await expect(page.getByText("Reading this as")).toBeVisible();

    const chips = page.getByRole("button", { name: /^Remove filter/ });
    await expect(chips.first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove filter Bengaluru" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove filter Music" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove filter Free entry" })).toBeVisible();

    // Removing a chip rewrites the URL and re-runs the search.
    await page.getByRole("button", { name: "Remove filter Free entry" }).click();
    await expect(page.getByRole("button", { name: "Remove filter Free entry" })).toHaveCount(0);
    await expect(page).toHaveURL(/cityId=\d+/);
    await expect(page.getByRole("button", { name: "Remove filter Bengaluru" })).toBeVisible();
  });

  test("an empty category states its coverage instead of inventing records", async ({ page }) => {
    await page.goto("/explore?category=Tech");
    await expect(page.getByText("No records match that reading.")).toBeVisible();
    await expect(page.getByText(/no upcoming verified records in Tech/i)).toBeVisible();
  });

  test("explicit filters write to the URL and survive a reload", async ({ page }) => {
    await page.goto("/explore");
    const city = page.getByLabel("City", { exact: true });
    const bengaluru = await city
      .locator("option", { hasText: "Bengaluru" })
      .first()
      .getAttribute("value");
    await city.selectOption(bengaluru as string);
    await expect(page).toHaveURL(/cityId=\d+/);
    await page.reload();
    await expect(page.getByLabel("City", { exact: true })).toHaveValue(bengaluru as string);
    await expect(page.getByText(/\d+ records?/).first()).toBeVisible();
  });

  test("festivals separates public events from date-only observances", async ({ page }) => {
    await page.goto("/festivals");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Two kinds of record")).toBeVisible();
    await expect(page.getByRole("heading", { name: /gazette observances/i })).toBeVisible();
  });

  test("calendar renders a month grid and a selected day", async ({ page }) => {
    await page.goto("/calendar");
    await expect(page.getByRole("region", { name: /map/i })).toHaveCount(0);
    await expect(page.getByText("Selected day")).toBeVisible();
    const next = page.getByRole("button", { name: "Next month" });
    await next.click();
    await expect(page).toHaveURL(/month=\d{4}-\d{2}/);
  });

  test("event detail shows sources, fit transparency and the demo booking state", async ({
    page,
  }) => {
    await page.goto("/events/bangalore-literature-festival-2026");
    await expect(
      page.getByRole("heading", { level: 1, name: /Bangalore Literature Festival/i }),
    ).toBeVisible();
    await expect(page.getByText(/sources? on file/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Open source/ }).first()).toBeVisible();
    await expect(page.getByText("Simulated booking", { exact: true })).toBeVisible();
    await expect(page.getByText(/Simulated bookings only\. No payment/i)).toBeVisible();
  });

  test("unknown routes show the 404 page", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.getByText("404")).toBeVisible();
    await expect(page.getByRole("heading", { name: /not in the index/i })).toBeVisible();
  });

  test("protected pages redirect a guest to sign in", async ({ page }) => {
    await page.goto("/saved");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("theme toggle switches the whole surface and persists", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("mobile navigation shows bottom bar with primary routes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Mobile bottom navigation" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Discover" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Explore" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Saved" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Bookings" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Profile" })).toBeVisible();
  });
});

test.describe("signed-in journey", () => {
  test("onboarding, save, demo booking and cancel", async ({ page }) => {
    await signUpNewUser(page);

    // Onboarding refuses to save with no interests, then accepts a real choice.
    await page.getByRole("button", { name: /Save and open the catalogue/ }).click();
    await expect(page.getByRole("alert")).toContainText(/at least one category/i);

    await page.getByLabel("Interest level for Literature").selectOption("1");
    await page.getByRole("button", { name: /Save and open the catalogue/ }).click();
    await expect(page).toHaveURL(/\/explore$/);

    // A personalised session now shows its ranking mode.
    await expect(page.getByText(/Ranked with your interest profile/i)).toBeVisible();

    // Save the only demo-bookable event.
    await page.goto("/events/bangalore-literature-festival-2026");
    await page.getByRole("button", { name: /^Save Bangalore Literature Festival/ }).click();
    await expect(page.getByText(/^Saved/).first()).toBeVisible();

    await page.goto("/saved");
    await expect(page.getByText("Saved records")).toBeVisible();
    await expect(page.getByText("Bangalore Literature Festival")).toBeVisible();

    // Demo booking writes a local record and says so.
    await page.goto("/events/bangalore-literature-festival-2026");
    await expect(page.getByText("Simulated booking", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Create demo booking" }).click();
    await expect(page).toHaveURL(/\/bookings\/\d+$/);
    await expect(page.getByText("Simulated booking record")).toBeVisible();
    await expect(page.getByText(/No payment was taken, no seat/i).first()).toBeVisible();

    // Cancelling returns the simulated place.
    await page.getByRole("button", { name: "Cancel demo booking" }).click();
    await page.getByRole("button", { name: "Yes, cancel" }).click();
    await expect(page.getByText(/Cancelled on/)).toBeVisible();

    await page.goto("/bookings");
    await expect(page.getByRole("heading", { level: 1, name: "Demo bookings" })).toBeVisible();
  });

  test("profile exposes and persists ranking inputs", async ({ page }) => {
    await signUpNewUser(page);
    await page.goto("/profile");
    await page.getByLabel("Display name").fill("E2E Renamed");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "E2E Renamed" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "E2E Renamed" })).toBeVisible();

    await page.getByLabel(/Maximum entry price/).fill("500");
    await page.getByRole("button", { name: "Save preferences" }).click();
    await expect(page.getByText(/Preferences saved/)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/Maximum entry price/)).toHaveValue("500");
  });

  test("admin can review the register and the audit trail", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email or username").fill("admin");
    await page.getByLabel("Password", { exact: true }).fill("admin password 123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Saved", exact: true })).toBeVisible();

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /Catalogue & verification management/i })).toBeVisible();
    await expect(page.getByText("Published records")).toBeVisible();

    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Sources" }).click();
    await expect(page.getByRole("heading", { name: "Source register" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open source" }).first()).toBeVisible();

    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Audit log" }).click();
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
  });
});

test.describe("layout resilience", () => {
  const routes = ["/", "/welcome", "/explore", "/festivals", "/calendar", "/about", "/events/rann-utsav-2026-27", "/login"];

  for (const theme of ["dark", "light"] as const) {
    test(`no horizontal overflow at 360px in the ${theme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));

      for (const route of routes) {
        await page.goto(route);
        if (theme === "light") {
          await page.evaluate(() => {
            localStorage.setItem("led-theme", "light");
            document.documentElement.classList.add("light");
          });
        }
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }));
        expect(overflow.scroll, `${route} overflows at 360px`).toBeLessThanOrEqual(overflow.client + 1);
      }

      expect(errors, "console errors while rendering routes").toEqual([]);
    });
  }
});
