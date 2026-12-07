import { expect, test } from "@playwright/test";

test("info sheet shows a Wikipedia link when available", async ({ page }) => {
  await page.route("**/api/wiki**", (route) =>
    route.fulfill({
      json: { page: { title: "Moon", url: "https://en.wikipedia.org/wiki/Moon", image: null, imageWidth: null, imageHeight: null } },
    }),
  );
  await page.goto("/?o=body-Moon");
  const link = page.getByTestId("wiki-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Moon");
  await expect(link).toHaveAttribute("target", "_blank");
});

test("no Wikipedia match means no link", async ({ page }) => {
  await page.route("**/api/wiki**", (route) => route.fulfill({ json: { page: null } }));
  await page.goto("/?o=body-Moon");
  await expect(page.getByTestId("info-sheet")).toBeVisible();
  await expect(page.getByTestId("wiki-link")).toHaveCount(0);
});

test("buttons show tooltips on hover", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reverse" }).hover();
  await expect(page.getByText("Reverse time direction")).toBeVisible();
  await page.getByRole("switch", { name: "Milky Way" }).hover();
  await expect(page.getByText("Milky Way", { exact: true }).last()).toBeVisible();
});

test("location panel is hidden until opened, then slides in", async ({ page }) => {
  await page.goto("/");
  const input = page.getByRole("searchbox", { name: "Search for a city" });
  await expect(input).toBeHidden();
  await page.getByTestId("location-label").click();
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
});
