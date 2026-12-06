import { expect, test } from "@playwright/test";
import { applyMat3, eqjToSceneMatrix, raDecToEqj, sceneToAltAz } from "../src/lib/astro/coords";

interface SkyStoreHook {
  getState(): {
    setClock(fn: (c: object) => object): void;
    setView(v: { yaw: number; pitch: number; fov: number }): void;
  };
}

// The default location is Greenwich until geolocation or search changes it.
const LAT = 51.4769;
const LON = 0;

test("tapping a star opens its info sheet, and it can be closed", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  const when = new Date("2026-12-06T23:00:00Z");
  const sirius = sceneToAltAz(applyMat3(eqjToSceneMatrix(when, LAT, LON), raDecToEqj(6.7525, -16.7161)));
  expect(sirius.altitude).toBeGreaterThan(5);

  await page.evaluate(
    ([t, yaw, pitch]) => {
      const s = (window as unknown as { __skyStore: SkyStoreHook }).__skyStore.getState();
      s.setClock((c: object) => ({ ...c, live: false, playing: false, simMs: t }));
      s.setView({ yaw, pitch, fov: 20 });
    },
    [when.getTime(), sirius.azimuth, sirius.altitude] as const,
  );
  await page.waitForTimeout(200);

  await expect(page.getByTestId("info-sheet")).toHaveCount(0);
  const box = (await page.getByTestId("sky").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  const sheet = page.getByTestId("info-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading")).toHaveText("Sirius");
  await expect(sheet).toContainText("-1.44");
  await page.screenshot({ path: "test-results/sheet.png" });

  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toHaveCount(0);
});
