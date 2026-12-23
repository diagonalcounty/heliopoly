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

/** Record every delta chip/reaction the moment it is added (Instant keeps them only briefly). */
async function watchFx(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __fx: unknown[] };
    w.__fx = [];
    const stage = document.getElementById("board-stage")!;
    const snap = (el: HTMLElement) => {
      const d = el.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      const hits = ["#btn-roll", "#btn-end", "#btn-handbook-header", "#telemetry", "#board-recenter", ".board-mode-field"].map((q) => {
        const b = document.querySelector(q)?.getBoundingClientRect();
        return !!b && b.width > 0 && d.left < b.right && b.left < d.right && d.top < b.bottom && b.top < d.bottom;
      });
      w.__fx.push({
        cls: el.className,
        text: el.textContent,
        pe: getComputedStyle(el).pointerEvents,
        rootPe: getComputedStyle(el.parentElement!).pointerEvents,
        inside: d.left >= st.left - 1 && d.top >= st.top - 1 && d.right <= st.right + 1 && d.bottom <= st.bottom + 1,
        hits,
      });
    };
    new MutationObserver((muts) => {
      for (const m of muts)
        for (const n of Array.from(m.addedNodes))
          if (n instanceof HTMLElement && n.classList.contains("delta-fx"))
            n.querySelectorAll<HTMLElement>(".fx-box").forEach(snap);
      document.querySelectorAll<HTMLElement>(".delta-fx .fx-box").forEach((el) => {
        if (!(el as unknown as { __s?: boolean }).__s) {
          (el as unknown as { __s?: boolean }).__s = true;
          snap(el);
        }
      });
    }).observe(stage, { childList: true, subtree: true });
  });
}

test("delta chips: Enhanced shows signed chips on the board, clear of controls; Classic shows none", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await page.locator("#board-mode-toggle").check();
  await watchFx(page);
  await expect(page.locator("#btn-roll")).toBeEnabled();
  await page.locator("#btn-roll").click();
  await page.locator("#btn-roll").click(); // move
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __fx: unknown[] }).__fx.length), { timeout: 15_000 })
    .toBeGreaterThan(0);
  const recs = await page.evaluate(
    () =>
      (window as unknown as {
        __fx: { text: string; pe: string; rootPe: string; inside: boolean; hits: boolean[]; cls: string }[];
      }).__fx,
  );
  for (const r of recs) {
    expect(r.pe).toBe("none");
    expect(r.rootPe).toBe("none");
    expect(r.inside).toBe(true);
    expect(r.hits.some(Boolean)).toBe(false);
    if (r.cls.includes("delta-chip") && !r.cls.includes("out")) expect(r.text).toMatch(/^[+\u2212]/);
  }
  // Toggling Enhanced off removes any live overlay at once.
  await page.locator("#board-mode-toggle").uncheck();
  await expect(page.locator(".delta-fx")).toHaveCount(0);
});

test("delta chips: none in Classic", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await watchFx(page);
  await expect(page.locator("#btn-roll")).toBeEnabled();
  await page.locator("#btn-roll").click();
  await page.locator("#btn-roll").click(); // move
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { __fx: unknown[] }).__fx.length)).toBe(0);
  await expect(page.locator(".delta-fx")).toHaveCount(0);
});

// #379: ledger / auction / duel framing smoke. Events are RNG-driven, so this
// plays a few turns, dismisses any clerk card, and checks the invariants that
// hold either way: framing never blocks card buttons or the Roll / End row,
// and no clash overlay or shake survives a dismiss or an Enhanced toggle-off.
for (const enhanced of [false, true]) {
  test(`event framing smoke (${enhanced ? "Enhanced" : "Classic"}): controls on screen, no stray clash fx`, async ({ page }) => {
    await bootSetup(page);
    await launch(page);
    if (enhanced) await page.locator("#board-mode-toggle").check();
    {
      await expect(page.locator("#btn-roll")).toBeEnabled({ timeout: 15_000 });
      await page.locator("#btn-roll").click();
      await page.locator("#btn-roll").click(); // move
      const ok = page.locator("#announce-root:not(.hidden) #announce-ok");
      try {
        await ok.waitFor({ timeout: 2500 });
        const bb = (await ok.boundingBox())!;
        const hit = await page.evaluate(
          ([x, y]) => (document.elementFromPoint(x!, y!) as HTMLElement | null)?.closest("#announce-ok") !== null,
          [bb.x + bb.width / 2, bb.y + bb.height / 2],
        );
        expect(hit, "card button receives the tap").toBe(true);
        await ok.click();
      } catch {
        /* no card this turn */
      }
      await expect(page.locator(".duel-clash")).toHaveCount(0, { timeout: 5000 });
      await expect(page.locator("#board-stage")).not.toHaveClass(/clash-shake/);
      for (const id of ["#btn-roll", "#btn-end"]) {
        if (!(await page.locator(id).isVisible())) continue; // hidden by phase is fine
        const b = await boxOf(page, id);
        expect(b.top + b.height).toBeLessThanOrEqual(844);
      }
    }
    if (enhanced) await page.locator("#board-mode-toggle").uncheck();
    await expect(page.locator(".duel-clash")).toHaveCount(0);
    await expect(page.locator("#board-recenter")).toBeHidden();
  });
}
