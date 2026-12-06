import { expect, test } from "@playwright/test";
import { applyMat3, eqjToSceneMatrix, raDecToEqj, sceneToAltAz } from "../src/lib/astro/coords";

interface Hook {
  getState(): {
    view: { yaw: number; pitch: number; fov: number };
    clock: { simMs: number };
    setClock(fn: (c: object) => object): void;
    setView(v: { yaw: number; pitch: number; fov: number }): void;
  };
}
const hook = "__skyStore";

test("search selects an object and points the camera at it, zoom keeps it centered", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  const when = new Date("2026-12-06T23:00:00Z");
  await page.evaluate((t) => {
    const s = (window as unknown as Record<string, Hook>).__skyStore.getState();
    s.setClock((c: object) => ({ ...c, live: false, playing: false, simMs: t }));
  }, when.getTime());

  await page.getByLabel("Search sky objects").fill("sirius");
  await page.getByRole("option", { name: /Sirius/ }).click();

  const sheet = page.getByTestId("info-sheet");
  await expect(sheet.getByRole("heading")).toHaveText("Sirius");
  // The sheet sits in the top left.
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeLessThan(40);

  const target = sceneToAltAz(applyMat3(eqjToSceneMatrix(when, 51.4769, 0), raDecToEqj(6.7525, -16.7161)));
  const view = () => page.evaluate((k) => (window as unknown as Record<string, Hook>)[k].getState().view, hook);
  await expect.poll(async () => Math.abs((await view()).pitch - target.altitude)).toBeLessThan(0.5);

  // Knock the view off, then zoom: the object eases back to center.
  await page.evaluate((k) => {
    const s = (window as unknown as Record<string, Hook>)[k].getState();
    s.setView({ ...s.view, yaw: s.view.yaw + 15, pitch: s.view.pitch + 8 });
  }, hook);
  const sky = (await page.getByTestId("sky").boundingBox())!;
  await page.mouse.move(sky.x + sky.width / 2, sky.y + sky.height / 2);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -100);
  await expect.poll(async () => Math.abs((await view()).pitch - target.altitude)).toBeLessThan(0.5);
  const v = await view();
  expect(Math.abs(v.yaw - target.azimuth)).toBeLessThan(0.5);
  expect(v.fov).toBeLessThan(60);
});
