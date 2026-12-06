import { expect, test } from "@playwright/test";

test("sky canvas boots without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  const canvas = page.getByTestId("sky");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  const box = await canvas.boundingBox();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);
  await page.screenshot({ path: "test-results/sky.png" });
  expect(errors).toEqual([]);
});
