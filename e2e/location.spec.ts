import { expect, test } from "@playwright/test";

interface SkyStoreHook {
  getState(): { setClock(fn: (c: object) => object): void };
}

test("city search sets the location, local time zone, and persists across reloads", async ({ page }) => {
  await page.route("**/api/geocode*", (route) =>
    route.fulfill({
      json: {
        places: [
          { name: "Tokyo", admin1: "Tokyo", country: "Japan", lat: 35.6895, lon: 139.6917, timezone: "Asia/Tokyo" },
        ],
      },
    }),
  );

  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  await page.evaluate(() => {
    const s = (window as unknown as { __skyStore: SkyStoreHook }).__skyStore.getState();
    s.setClock((c) => ({ ...c, live: false, playing: false, simMs: Date.UTC(2026, 11, 6, 12, 0, 0) }));
  });

  // Default is Greenwich (Europe/London = UTC in December).
  await expect(page.getByTestId("location-label")).toHaveText("Greenwich");
  await expect(page.getByTestId("clock-text")).toHaveText("6 Dec 2026, 12:00:00");

  await page.getByTestId("location-label").click();
  await page.getByRole("searchbox", { name: "Search for a city" }).fill("Tokyo");
  await page.getByRole("option", { name: "Tokyo, Tokyo, Japan" }).click();

  await expect(page.getByTestId("location-label")).toHaveText("Tokyo, Tokyo, Japan");
  await expect(page.getByTestId("clock-text")).toHaveText("6 Dec 2026, 21:00:00");

  await page.reload();
  await expect(page.getByTestId("location-label")).toHaveText("Tokyo, Tokyo, Japan");
});

test("search shows an error state when the API fails", async ({ page }) => {
  await page.route("**/api/geocode*", (route) => route.fulfill({ status: 502, json: { places: [] } }));
  await page.goto("/");
  await page.getByTestId("location-label").click();
  await page.getByRole("searchbox", { name: "Search for a city" }).fill("Paris");
  await expect(page.getByText("Could not complete that request.")).toBeVisible();
});
