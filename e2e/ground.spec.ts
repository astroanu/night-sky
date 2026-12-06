import { expect, test } from "@playwright/test";

test("ground toggle switches state and the page stays error free", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  const ground = page.getByRole("switch", { name: "Ground" });
  await expect(ground).toHaveAttribute("aria-checked", "true");
  await ground.click();
  await expect(ground).toHaveAttribute("aria-checked", "false");
  await page.waitForTimeout(400); // fade completes
  await ground.click();
  await expect(ground).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});
