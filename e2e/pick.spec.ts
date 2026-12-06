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

test("tapping a Messier object opens its sheet, and the Deep sky toggle hides it", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  const when = new Date("2026-12-06T21:00:00Z");
  // M31: RA 0h 42m 44s, Dec +41 16
  const m31 = sceneToAltAz(applyMat3(eqjToSceneMatrix(when, LAT, LON), raDecToEqj(0.7122, 41.2667)));
  expect(m31.altitude).toBeGreaterThan(20);

  await page.evaluate(
    ([t, yaw, pitch]) => {
      const s = (window as unknown as { __skyStore: SkyStoreHook }).__skyStore.getState();
      s.setClock((c: object) => ({ ...c, live: false, playing: false, simMs: t }));
      s.setView({ yaw, pitch, fov: 5 });
    },
    [when.getTime(), m31.azimuth, m31.altitude] as const,
  );
  await page.waitForTimeout(200);

  const box = (await page.getByTestId("sky").boundingBox())!;
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(center.x, center.y);
  const sheet = page.getByTestId("info-sheet");
  await expect(sheet.getByRole("heading")).toHaveText("M31 Andromeda Galaxy");
  await expect(sheet).toContainText("Spiral galaxy");
  await sheet.getByRole("button", { name: "Close" }).click();

  await page.getByRole("switch", { name: "Deep sky" }).click();
  await expect(page.getByRole("switch", { name: "Deep sky" })).toHaveAttribute("aria-checked", "false");
  await page.mouse.click(center.x, center.y);
  await expect(sheet).toHaveCount(0);
});

test("labels name bright stars and planets, and hide at daytime", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector("canvas")?.dataset.ready === "true");

  const when = new Date("2026-12-06T23:00:00Z");
  const sirius = sceneToAltAz(applyMat3(eqjToSceneMatrix(when, LAT, LON), raDecToEqj(6.7525, -16.7161)));
  const setTimeAndView = (t: number, yaw: number, pitch: number, fov: number) =>
    page.evaluate(
      ([t, yaw, pitch, fov]) => {
        const s = (window as unknown as { __skyStore: SkyStoreHook }).__skyStore.getState();
        s.setClock((c: object) => ({ ...c, live: false, playing: false, simMs: t }));
        s.setView({ yaw, pitch, fov });
      },
      [t, yaw, pitch, fov] as const,
    );

  await setTimeAndView(when.getTime(), sirius.azimuth, sirius.altitude, 30);
  await expect(page.getByTestId("sky-label").filter({ hasText: "Sirius" })).toBeVisible();

  // Local noon: star labels disappear with the stars.
  const noon = Date.UTC(2026, 11, 6, 12, 0);
  await setTimeAndView(noon, 180, 20, 60);
  await expect(page.getByTestId("sky-label").filter({ hasText: "Sirius" })).toBeHidden();
  await expect(page.getByTestId("sky-label").filter({ hasText: "Sun" })).toBeVisible();
});
