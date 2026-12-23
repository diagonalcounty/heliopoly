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

// —— Turn spotlight, handoff banner, vignette (#375) ——
/** Slow-ish speed so the ~700 ms banner is not skipped (helpers prime Instant). */
async function setSpeed(page: import("@playwright/test").Page, v: string) {
  // The header Speed select is hidden on phones: drive it directly.
  await page.evaluate((val) => {
    const el = document.getElementById("anim-speed") as HTMLSelectElement;
    el.value = val;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, v);
}

test("handoff banner: correct name/color, pointer-events none, never blocks Roll/Book/End or the board", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await setSpeed(page, "slow"); // longest hold: stable window for the hit test
  await page.locator("#board-mode-toggle").check();
  await expect(page.locator(".turn-banner")).toBeVisible();
  const r = await page.evaluate(() => {
    const b = document.querySelector(".turn-banner") as HTMLElement | null;
    if (!b) return null;
    const hitsBanner = (sel: string) => {
      const el = document.querySelector(sel) as HTMLElement;
      el.scrollIntoView({ block: "center" });
      const rc = el.getBoundingClientRect();
      const hit = document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2);
      return { under: !!hit && (hit === el || el.contains(hit)), what: hit ? hit.tagName + "#" + hit.id + "." + hit.className : "none", banner: !!hit?.closest(".turn-banner,.turn-vignette") };
    };
    const cv = document.getElementById("board")!.getBoundingClientRect();
    // Sweep a grid of board points: none may land on the banner.
    let boardHitsBanner = false;
    for (let fx = 0.1; fx <= 0.9; fx += 0.1)
      for (let fy = 0.1; fy <= 0.9; fy += 0.1) {
        const hit = document.elementFromPoint(cv.left + cv.width * fx, cv.top + cv.height * fy);
        if (hit?.closest(".turn-banner,.turn-vignette")) boardHitsBanner = true;
      }
    const center = document.elementFromPoint(cv.left + cv.width / 2, cv.top + cv.height / 2);
    const st = document.getElementById("board-stage")!.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    return {
      text: b.textContent,
      color: b.style.getPropertyValue("--turn-color"),
      pe: getComputedStyle(b).pointerEvents,
      focusable: b.querySelectorAll("button,a,input,select,textarea,[tabindex]").length,
      roll: hitsBanner("#btn-roll"),
      book: hitsBanner("#btn-buy"),
      end: hitsBanner("#btn-end"),
      boardHitsBanner,
      centerIsCanvas: center?.id === "board",
      inside: br.left >= st.left && br.top >= st.top && br.right <= st.right && br.bottom <= st.bottom,
    };
  });
  expect(r).not.toBeNull();
  expect(r!.text).toMatch(/'s turn$/);
  expect(r!.color).toMatch(/\S/);
  expect(r!.pe).toBe("none");
  expect(r!.focusable).toBe(0);
  for (const k of ["roll", "book", "end"] as const) {
    expect(r![k].banner).toBe(false);
    // Book can sit below the sticky phone header; it only has to be free of the banner.
    if (k !== "book") expect(r![k].under, k + JSON.stringify(r![k])).toBe(true);
  }
  expect(r!.boardHitsBanner).toBe(false);
  expect(r!.centerIsCanvas).toBe(true);
  expect(r!.inside).toBe(true);
  // Clean up on toggle-off.
  await page.locator("#board-mode-toggle").uncheck();
  await expect(page.locator(".turn-banner")).toHaveCount(0);
});

test("handoff banner: skipped at Fast/Instant; none in Classic", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await setSpeed(page, "fast");
  await page.locator("#board-mode-toggle").check();
  await page.waitForTimeout(150);
  await expect(page.locator(".turn-banner")).toHaveCount(0);
  await page.locator("#board-mode-toggle").uncheck();
  await setSpeed(page, "slow");
  await page.locator("#btn-roll").click();
  await page.waitForTimeout(300);
  await expect(page.locator(".turn-banner")).toHaveCount(0);
  await expect(page.locator(".turn-vignette")).toHaveCount(0);
});

test("vignette: only during card/duel/auction, pointer-events none, removed on toggle-off", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await page.locator("#board-mode-toggle").check();
  await expect(page.locator(".turn-vignette")).toHaveCount(0);
  const r = await page.evaluate(async () => {
    const root = document.getElementById("announce-root")!;
    root.classList.remove("hidden"); // same signal showAnnouncement() raises
    await new Promise((res) => setTimeout(res, 50));
    const v = document.querySelector(".turn-vignette") as HTMLElement | null;
    const st = document.getElementById("board-stage")!.getBoundingClientRect();
    const stack = document
      .elementsFromPoint(st.left + st.width / 2, st.top + st.height / 2)
      .some((e) => e.classList.contains("turn-vignette"));
    const out = {
      shown: !!v,
      pe: v ? getComputedStyle(v).pointerEvents : "",
      focusable: v ? v.querySelectorAll("button,a,input,select,textarea,[tabindex]").length : -1,
      inHitStack: stack,
    };
    root.classList.add("hidden");
    await new Promise((res) => setTimeout(res, 50));
    return { ...out, gone: !document.querySelector(".turn-vignette") };
  });
  expect(r.shown).toBe(true);
  expect(r.pe).toBe("none");
  expect(r.focusable).toBe(0);
  expect(r.inHitStack).toBe(false);
  expect(r.gone).toBe(true);
});

test("Classic default parity: no spotlight overlays and Roll/End stay on screen", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await setSpeed(page, "slow");
  await expect(page.locator("#board-stage")).not.toHaveAttribute("data-journey-board", "enhanced");
  await page.waitForTimeout(300);
  await expect(page.locator(".turn-banner, .turn-vignette")).toHaveCount(0);
  for (const id of ["#btn-roll", "#btn-end"]) {
    const bb = await boxOf(page, id);
    expect(bb.top + bb.height).toBeLessThanOrEqual(844);
  }
});

test("ambient/milestones (#376): none in Classic; Enhanced toggle-off clears; no horizontal overflow", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  await expect(page.locator(".milestone-fx")).toHaveCount(0);
  await page.locator("#board-mode-toggle").check();
  await page.waitForTimeout(300); // ambient loop running: still no overlays, no overflow
  await expect(page.locator(".milestone-fx")).toHaveCount(0);
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(await overflow()).toBe(false);
  for (const id of ["#btn-roll", "#btn-end"]) {
    const bb = await boxOf(page, id);
    expect(bb.top + bb.height).toBeLessThanOrEqual(844);
  }
  await page.locator("#board-mode-toggle").uncheck();
  await expect(page.locator(".milestone-fx")).toHaveCount(0);
  expect(await overflow()).toBe(false);
});

test("win celebration (#376): CSS puts it above #end-root, click-through", async ({ page }) => {
  await bootSetup(page);
  await launch(page);
  const r = await page.evaluate(() => {
    const el = document.createElement("div");
    el.className = "milestone-fx milestone-fx-win";
    document.body.appendChild(el);
    const cs = getComputedStyle(el);
    const end = getComputedStyle(document.getElementById("end-root")!);
    const out = {
      parentIsBody: el.parentElement === document.body,
      position: cs.position,
      pointer: cs.pointerEvents,
      z: Number(cs.zIndex),
      endZ: Number(end.zIndex),
    };
    el.remove();
    return out;
  });
  expect(r.parentIsBody).toBe(true);
  expect(r.position).toBe("fixed");
  expect(r.pointer).toBe("none");
  expect(r.z).toBeGreaterThan(r.endZ);
  expect(r.z).toBeGreaterThan(1100);

  // Phone (390x844) and iPad portrait (820x1180): #160 raises #end-root to
  // z-index 2000 !important, so the win overlay must still be strictly above it.
  for (const vp of [
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
  ]) {
    await page.setViewportSize(vp);
    const m = await page.evaluate(() => {
      // The #160 rule only applies to #end-root:not(.hidden); measure it as shown.
      const endRoot = document.getElementById("end-root")!;
      const wasHidden = endRoot.classList.contains("hidden");
      endRoot.classList.remove("hidden");
      const el = document.createElement("div");
      el.className = "milestone-fx milestone-fx-win";
      document.body.appendChild(el);
      const out = {
        winZ: Number(getComputedStyle(el).zIndex),
        endZ: Number(getComputedStyle(document.getElementById("end-root")!).zIndex),
        pointer: getComputedStyle(el).pointerEvents,
      };
      el.remove();
      if (wasHidden) endRoot.classList.add("hidden");
      return out;
    });
    expect(m.endZ, "end-root z at " + vp.width + "x" + vp.height).toBeGreaterThanOrEqual(1100);
    expect(m.winZ, "win z > end z at " + vp.width + "x" + vp.height).toBeGreaterThan(m.endZ);
    expect(m.pointer).toBe("none");
  }
  await expect(page.locator(".milestone-fx")).toHaveCount(0);
});
