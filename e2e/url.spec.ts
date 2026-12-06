import { expect, test } from "@playwright/test";

test("URL restores location, time, view and selection", async ({ page }) => {
  await page.goto(
    "/?lat=35.6895&lon=139.6917&tz=Asia%2FTokyo&loc=Tokyo&t=2026-12-06T12:00Z&az=90&alt=20&fov=40&o=body-Moon",
  );
  await expect(page.getByTestId("location-label")).toHaveText("Tokyo");
  await expect(page.getByTestId("clock-text")).toHaveText("6 Dec 2026, 21:00:00");
  await expect(page.getByTestId("rate")).toHaveText("1x");
  await expect(page.getByTestId("info-sheet").getByRole("heading")).toHaveText("Moon");
});

test("URL mirrors state changes and Share copies the link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  await page.getByRole("button", { name: "Pause" }).click();
  await page.waitForFunction(() => new URL(location.href).searchParams.has("t"));
  const params = () => new URL(page.url()).searchParams;
  expect(params().get("lat")).toBe("51.4769");
  expect(params().get("fov")).toBe("60.0");

  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("lat=51.4769");
  expect(copied).toContain("t=");
});

test("a malformed URL falls back to defaults without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?lat=banana&lon=7&t=nope&az=x&o=star-abc");
  await expect(page.getByTestId("location-label")).toHaveText("Greenwich");
  await expect(page.getByTestId("rate")).toHaveText("live");
  expect(errors).toEqual([]);
});
