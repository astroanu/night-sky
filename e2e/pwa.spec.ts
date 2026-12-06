import { expect, test } from "@playwright/test";

test("manifest, icons and social image are served", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).name).toBe("Night Sky");

  for (const path of ["/opengraph-image", "/icon", "/apple-icon"]) {
    const res = await request.get(path);
    expect(res.ok(), path).toBe(true);
    expect(res.headers()["content-type"], path).toContain("image/png");
  }
});

test("page has title and Open Graph metadata", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Night Sky");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Night Sky");
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
});

test("the sky still loads offline after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // Reload once so the service worker controls the page and has cached the shell.
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("sky")).toHaveAttribute("data-ready", "true");
  await context.setOffline(false);
});

test("about page lists data credits", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About and credits" }).click();
  await expect(page.getByRole("heading", { name: "Credits" })).toBeVisible();
  await expect(page.getByRole("link", { name: "d3-celestial" })).toBeVisible();
  await expect(page.getByText("CC BY 4.0")).toBeVisible();
});
