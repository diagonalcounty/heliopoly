import { test, expect } from "@playwright/test";
import { bootSetup, launch, boxOf } from "./hit";
test.skip(({ viewport }) => (viewport?.width ?? 0) >= 900, "phone only");
test("enhanced toggle + wheel zoom + recenter", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  const stage = page.locator("#board-stage");
  await expect(stage).not.toHaveAttribute("data-journey-board", "enhanced");
  await page.locator("#board-mode-toggle").check();
  await expect(stage).toHaveAttribute("data-journey-board", "enhanced");
  expect(await page.evaluate(() => localStorage.getItem("heliopoly.journey-board-mode"))).toBe("enhanced");
  const b = (await page.locator("#board").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.wheel(0, -600);
  await expect(page.locator("#board-recenter")).toBeVisible();
  for (const id of ["#btn-roll", "#btn-end"]) {
    const bb = await boxOf(page, id);
    expect(bb.top + bb.height).toBeLessThanOrEqual(844);
  }
  await page.locator("#board-recenter").click();
  await expect(page.locator("#board-recenter")).toBeHidden();
  await page.locator("#board-mode-toggle").uncheck();
  await expect(stage).not.toHaveAttribute("data-journey-board", "enhanced");
});

test("toggle chip hidden on setup thumbnail, visible in corner once launched", async ({ page }) => {
  await bootSetup(page);
  await expect(page.locator("#fleet-card")).toHaveClass(/mode-setup/);
  await expect(page.locator(".board-mode-field")).toBeHidden();
  await expect(page.locator("#board-recenter")).toBeHidden();
  await page.locator("#btn-new").click();
  await expect(page.locator("#fleet-card")).toHaveClass(/mode-standings/);
  const chip = page.locator(".board-mode-field");
  await expect(chip).toBeVisible();
  const c = (await chip.boundingBox())!;
  const st = (await page.locator("#board-stage").boundingBox())!;
  expect(c.x).toBeGreaterThanOrEqual(st.x);
  expect(c.x + c.width).toBeLessThanOrEqual(st.x + st.width);
  expect(c.y + c.height).toBeLessThanOrEqual(st.y + st.height);
});

test("travel dice: Enhanced human roll shows overlay inside stage, clear of controls; off removes", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await page.locator("#board-mode-toggle").check();
  await page.locator("#btn-roll").click();
  await expect(page.locator(".travel-dice")).toBeVisible();
  // One synchronous snapshot: the overlay clears itself after a short hold.
  const r = await page.evaluate(() => {
    const dice = document.querySelector(".travel-dice") as HTMLElement | null;
    if (!dice) return null;
    const d = dice.getBoundingClientRect();
    const st = document.getElementById("board-stage")!.getBoundingClientRect();
    const hits = ["#btn-roll", "#btn-end", "#telemetry"].map((q) => {
      const b = document.querySelector(q)!.getBoundingClientRect();
      return d.left < b.right && b.left < d.right && d.top < b.bottom && b.top < d.bottom;
    });
    return {
      pe: getComputedStyle(dice).pointerEvents,
      inside: d.left >= st.left && d.top >= st.top && d.right <= st.right && d.bottom <= st.bottom,
      hits,
    };
  });
  expect(r).not.toBeNull();
  expect(r!.pe).toBe("none");
  expect(r!.inside).toBe(true);
  expect(r!.hits).toEqual([false, false, false]);
  await expect(page.locator("#telemetry")).toContainText("DICE");
  await page.locator("#board-mode-toggle").uncheck();
  await expect(page.locator(".travel-dice")).toHaveCount(0);
});

test("travel dice: none in Classic", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await page.locator("#btn-roll").click();
  await expect(page.locator("#telemetry")).toContainText("DICE");
  await expect(page.locator(".travel-dice")).toHaveCount(0);
});
