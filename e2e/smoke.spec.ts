import { expect, test } from "@playwright/test";

test("sky canvas boots without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // The analytics script only exists when hosted on Vercel.
  await page.route("**/_vercel/**", (route) => route.fulfill({ status: 200, body: "" }));

  await page.goto("/");
  const canvas = page.getByTestId("sky");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  const box = await canvas.boundingBox();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);
  await page.screenshot({ path: "test-results/sky.png" });
  expect(errors).toEqual([]);
});

test("time controls change speed and direction", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("rate")).toHaveText("live");

  await page.getByRole("button", { name: "Faster" }).click();
  await expect(page.getByTestId("rate")).toHaveText("1m/s");
  await page.getByRole("button", { name: "Reverse" }).click();
  await expect(page.getByTestId("rate")).toHaveText("-1m/s");

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await page.getByRole("button", { name: "Now" }).click();
  await expect(page.getByTestId("rate")).toHaveText("live");
});
