import { expect, test } from "@playwright/test";

const names = ["Constellation lines", "Planets", "Deep sky", "Milky Way", "Daylight", "Ground"];

test("every layer toggle flips and the page stays error free", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  for (const n of names) {
    const t = page.getByRole("switch", { name: n });
    await expect(t).toHaveAttribute("aria-checked", "true");
    await t.click();
    await expect(t).toHaveAttribute("aria-checked", "false");
  }
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test("last view and toggles are restored on reload, and a link overrides the view", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  await page.getByRole("switch", { name: "Planets" }).click();
  await page.evaluate(() => {
    (window as unknown as { __skyStore: { getState(): { setView(v: object): void } } }).__skyStore
      .getState()
      .setView({ yaw: 77, pitch: 12, fov: 33 });
  });
  await page.waitForTimeout(800); // debounce
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  await expect(page.getByRole("switch", { name: "Planets" })).toHaveAttribute("aria-checked", "false");
  const v = await page.evaluate(
    () => (window as unknown as { __skyStore: { getState(): { view: { yaw: number; fov: number } } } }).__skyStore.getState().view,
  );
  expect(v.yaw).toBeCloseTo(77, 0);
  expect(v.fov).toBeCloseTo(33, 0);

  await page.goto("/?az=200&alt=40&fov=20");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");
  const v2 = await page.evaluate(
    () => (window as unknown as { __skyStore: { getState(): { view: { yaw: number } } } }).__skyStore.getState().view,
  );
  expect(v2.yaw).toBeCloseTo(200, 0);
});
