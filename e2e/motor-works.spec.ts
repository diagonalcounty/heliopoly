import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "ipad-portrait", width: 768, height: 1024 },
  { name: "ipad-landscape", width: 1024, height: 768 },
  { name: "wide", width: 1280, height: 800 },
] as const;

const ERA_PLATES = [
  "/arcade/motor-works/fig1-merlin1a.jpg",
  "/arcade/motor-works/fig2-merlin1d.jpg",
  "/arcade/motor-works/fig3-raptor1.jpg",
  "/arcade/motor-works/fig4-raptor2.jpg",
  "/arcade/motor-works/fig5-raptor3.jpg",
] as const;

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bodyScroll: document.body.scrollWidth,
    };
  });
  expect(overflow.scrollWidth, "documentElement no horizontal overflow").toBeLessThanOrEqual(
    overflow.clientWidth + 1,
  );
  expect(overflow.bodyScroll, "body no horizontal overflow").toBeLessThanOrEqual(
    overflow.clientWidth + 1,
  );
}

async function collectConsoleErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function assertPlateLoaded(page: Page, src: string): Promise<void> {
  const img = page.locator(".mw-cutaway img");
  await expect(img).toHaveAttribute("src", src);
  await expect
    .poll(async () => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
}

async function assertTouchTarget(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  expect(box?.height ?? 0, `${selector} height`).toBeGreaterThanOrEqual(44);
  expect(box?.width ?? 0, `${selector} width`).toBeGreaterThanOrEqual(44);
}

async function resolveEvents(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const card = page.locator("#mw-event");
    if ((await card.count()) === 0) return;
    const optionB = page.locator('[data-event-option="b"]');
    if (await optionB.isEnabled()) await optionB.click();
    else await page.locator('[data-event-option="a"]').click();
    await expect(page.locator("#mw-event")).toHaveCount(0);
  }
}

async function chooseSpeed(page: Page, speed: "quick" | "standard" | "marathon"): Promise<void> {
  await page.locator(`[data-speed="${speed}"]`).click();
  await expect(page.locator(`[data-speed="${speed}"]`)).toHaveAttribute("aria-pressed", "true");
}

async function inspectPart(page: Page, id: number): Promise<void> {
  await page.locator(`[data-part="${id}"]`).click();
  await expect(page.locator("#mw-part-popover")).toBeVisible();
}

async function removeInspectedPart(page: Page): Promise<void> {
  await page.locator("#mw-remove-part").click();
  await expect(page.locator("#mw-part-popover")).toHaveCount(0);
}

test.describe("Arcade Motor Works #391/#392/#393", () => {
  for (const vp of VIEWPORTS) {
    test(`launch, play, overflow, exit at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await expect(page.locator("#motor-works-root")).toBeVisible();
      await expect(page.locator("#mw-start")).toHaveText("Start Building");
      await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 5 · RAPTOR 3");
      await expect(page.locator(".mw-hero-img")).toHaveAttribute(
        "src",
        "/arcade/motor-works/raptor-patent-hero.jpg",
      );
      await expect(page.locator("#mw-start")).toHaveCount(1);
      await expect(page.locator('[data-speed="quick"]')).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator('[data-speed="standard"]')).toBeVisible();
      await expect(page.locator('[data-speed="marathon"]')).toBeVisible();
      await assertTouchTarget(page, '[data-speed="quick"]');
      await assertTouchTarget(page, '[data-speed="standard"]');
      await assertTouchTarget(page, '[data-speed="marathon"]');
      await assertNoHorizontalOverflow(page);

      const startBox = await page.locator("#mw-start").boundingBox();
      expect(startBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
      await assertPlateLoaded(page, ERA_PLATES[0]);
      await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 1 · MERLIN 1A");
      await expect(page.locator(".mw-node")).toHaveCount(9);
      await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
      await expect(page.locator(".mw-play-top")).toContainText("Budget");
      await expect(page.locator(".mw-gauges")).toContainText("3 Moves left");

      await expect(page.locator(".mw-factory")).toBeVisible();
      await expect(page.locator(".mw-station")).toHaveCount(4);
      await expect(page.locator(".mw-station").nth(0)).toContainText("Foundry");
      await expect(page.locator(".mw-station").nth(1)).toContainText("3D Printers");
      await expect(page.locator(".mw-station").nth(2)).toContainText("Assembly");
      await expect(page.locator(".mw-station").nth(3)).toContainText("Test Stand");
      await expect(page.locator(".mw-station.is-bottleneck")).toHaveCount(1);
      await expect(page.locator(".mw-station.is-bottleneck")).toContainText("BOTTLENECK");

      await expect(page.locator("#mw-coach")).toHaveText(
        "Tap a card to spend 1 Move and build the motor.",
      );

      const card = page.locator('[data-card="simplify"]');
      const cardBox = await card.boundingBox();
      expect(cardBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      await card.click();
      await expect(page.locator("#mw-status")).toContainText("Simplify");
      await expect(page.locator("#mw-coach")).toHaveText(
        "Tap a gold spare part, then tap Remove Part.",
      );

      const node = page.locator('[data-part="11"]');
      const nodeBox = await node.boundingBox();
      expect(nodeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(nodeBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      await inspectPart(page, 11);
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveCount(0);
      await expect(page.locator(".mw-part-badge")).toHaveText("SPARE");
      await removeInspectedPart(page);
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveText("DEL");
      await expect(page.locator("#mw-coach")).toHaveText(
        "Tap Hot-Fire to test the motor and finish this quarter.",
      );
      await expect(page.locator(".mw-station[data-station='assembly'] b")).toHaveText("30");

      await page.locator("#mw-cta").click();
      await expect(page.locator(".mw-play-top")).toContainText("Q2 2002");
      await expect(page.locator("#mw-coach")).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      await page.locator("#mw-exit").click();
      await expect(page.locator("#motor-works-root")).toHaveCount(0);
      await expect(page.locator("#arcade-root")).not.toHaveClass(/hidden/);
      await expect(
        page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]'),
      ).toBeVisible();

      await page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]').click();
      await expect(page.locator("#motor-works-root")).toBeVisible();
      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-coach")).toHaveCount(0);
      await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");

      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("era plate swaps to Merlin 1D after Era 1 qualifies", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await assertPlateLoaded(page, ERA_PLATES[0]);
    await expect(page.locator(".mw-gauges")).toContainText("2 Moves left");

    const clickCard = async (id: string) => {
      await resolveEvents(page);
      await page.locator(`[data-card="${id}"]`).click();
    };
    const hotFire = async () => {
      await resolveEvents(page);
      await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
      const before = await page.locator(".mw-stat").nth(1).innerText();
      await page.locator("#mw-cta").click();
      await expect(page.locator(".mw-stat").nth(1)).not.toHaveText(before);
      await resolveEvents(page);
    };

    await clickCard("resources");
    await clickCard("resources");
    await hotFire();
    await clickCard("factory");
    await clickCard("factory");
    await hotFire();
    for (let i = 0; i < 24; i++) {
      await resolveEvents(page);
      const progress = await page.locator(".mw-gauges").innerText();
      if (progress.includes("100%")) break;
      const apLeft = await page.locator(".mw-gauges").innerText();
      if (apLeft.includes("0 Moves left")) {
        await hotFire();
      } else {
        await clickCard("simplify");
      }
    }
    await expect(page.locator(".mw-gauges")).toContainText("100%");
    await hotFire();
    await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 2 · MERLIN 1D");
    await assertPlateLoaded(page, ERA_PLATES[1]);
    await expect(page.locator(".mw-node")).toHaveCount(9);
    const node = page.locator('[data-part="11"]');
    const nodeBox = await node.boundingBox();
    expect(nodeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("phone Hot-Fire button never overlaps the action cards", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

    const assertCtaClearOfCards = async (label: string) => {
      const cta = await page.locator("#mw-cta").boundingBox();
      expect(cta, label + ": Hot-Fire has a box").not.toBeNull();
      const cards = page.locator(".mw-card");
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      let lowestCardBottom = -Infinity;
      for (let i = 0; i < count; i++) {
        const card = cards.nth(i);
        const box = await card.boundingBox();
        const id = await card.getAttribute("data-card");
        expect(box, label + ": card " + id + " has a box").not.toBeNull();
        const overlaps =
          cta!.x < box!.x + box!.width &&
          cta!.x + cta!.width > box!.x &&
          cta!.y < box!.y + box!.height &&
          cta!.y + cta!.height > box!.y;
        expect(overlaps, label + ": Hot-Fire overlaps card " + id).toBe(false);
        lowestCardBottom = Math.max(lowestCardBottom, box!.y + box!.height);
      }
      expect(cta!.y, label + ": Hot-Fire sits below every action card").toBeGreaterThanOrEqual(
        lowestCardBottom - 0.5,
      );
    };

    const scrollTop = await page.locator(".mw-play").evaluate((el) => {
      el.scrollTop = 0;
      return el.scrollTop;
    });
    expect(scrollTop).toBe(0);
    await assertCtaClearOfCards("scrollTop 0");

    await page.locator(".mw-play").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await assertCtaClearOfCards("scrolled to bottom");
    await expect(page.locator("#mw-cta")).toBeInViewport();
  });

  test("reduced motion keeps the bottleneck highlight without flow animation", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#motor-works-root")).toHaveClass(/is-reduced-motion/);
    await expect(page.locator(".mw-station.is-bottleneck")).toHaveCount(1);
    const animation = await page
      .locator(".mw-station.is-bottleneck")
      .evaluate((el) => getComputedStyle(el, "::after").animationName);
    expect(animation === "none" || animation === "").toBeTruthy();
  });

  test("speed selection stays on the Start Screen and Standard keeps 2 Moves", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await expect(page.locator('[data-speed="quick"]')).toHaveAttribute("aria-pressed", "true");
    await chooseSpeed(page, "standard");
    await expect(page.locator("#mw-speed-hint")).toContainText("Standard");
    await chooseSpeed(page, "marathon");
    await expect(page.locator("#mw-speed-hint")).toContainText("Marathon");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await expect(page.locator(".mw-gauges")).toContainText("2 Moves left");
    await expect(page.locator(".mw-play-top")).toContainText("100");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("decision event modal resolves and keeps 44px options", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();

    for (let i = 0; i < 20; i++) {
      if ((await page.locator("#mw-event").count()) > 0) break;
      const gauges = await page.locator(".mw-gauges").innerText();
      if (gauges.includes("0 Moves left")) {
        await page.locator("#mw-cta").click();
        await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
      } else {
        await page.locator('[data-card="simplify"]').click();
      }
    }

    await expect(page.locator("#mw-event")).toBeVisible();
    await expect(page.locator("#mw-event-title")).toHaveText("McGregor Test-Stand Ramp");
    await assertTouchTarget(page, '[data-event-option="a"]');
    await assertTouchTarget(page, '[data-event-option="b"]');
    await assertNoHorizontalOverflow(page);
    await page.locator('[data-event-option="b"]').click();
    await expect(page.locator("#mw-event")).toHaveCount(0);
    await expect(page.locator("#mw-cta")).toBeVisible();
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("personal best survives close and reopen", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?arcade=motor-works");
    await page.evaluate(() => {
      localStorage.setItem(
        "heliopoly.motorWorks.best.v1",
        JSON.stringify({
          quick: {
            bestQuarterIndex: 88,
            bestDeltaQuarters: 9,
            completedAt: "2026-12-26T18:00:00.000Z",
            bestEraQuarterIndex: [14, 40, 63, 74, 88],
          },
        }),
      );
    });
    await page.reload();
    await page.goto("/?arcade=motor-works");
    await expect(page.locator("#mw-best")).toContainText("Personal best on Quick");
    await expect(page.locator("#mw-best")).toContainText("9q ahead");
    await page.locator("#mw-exit").click();
    await expect(page.locator("#motor-works-root")).toHaveCount(0);
    await page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]').click();
    await expect(page.locator("#motor-works-root")).toBeVisible();
    await expect(page.locator("#mw-start")).toBeVisible();
    await expect(page.locator("#mw-best")).toContainText("Personal best on Quick");
    await chooseSpeed(page, "standard");
    await expect(page.locator("#mw-best")).toContainText("No personal best on Standard");
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("desktop Hot-Fire stays below the action cards with no overflow", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    const cta = await page.locator("#mw-cta").boundingBox();
    expect(cta).not.toBeNull();
    const cards = page.locator(".mw-card");
    const count = await cards.count();
    let lowest = -Infinity;
    for (let i = 0; i < count; i++) {
      const box = await cards.nth(i).boundingBox();
      expect(box).not.toBeNull();
      lowest = Math.max(lowest, box!.y + box!.height);
      const overlaps =
        cta!.x < box!.x + box!.width &&
        cta!.x + cta!.width > box!.x &&
        cta!.y < box!.y + box!.height &&
        cta!.y + cta!.height > box!.y;
      expect(overlaps).toBe(false);
    }
    expect(cta!.y).toBeGreaterThanOrEqual(lowest - 0.5);
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  for (const vp of [
    { name: "phone", width: 390, height: 844 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`plain-language Moves, gauge pop, and next-engine goal at ${vp.name}`, async ({
      page,
    }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();
      await expect(page.locator(".mw-gauges")).toContainText("2 Moves left");

      const pageText = await page.locator("#motor-works-root").innerText();
      expect(pageText, "player-facing Motor Works text has no AP").not.toMatch(/\bAP\b/);

      await expect(page.locator('[data-card="question"] strong')).toHaveText("Ask if needed");
      const questionTitle = page.locator('[data-card="question"] strong');
      const titleFits = await questionTitle.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && getComputedStyle(el).whiteSpace === "nowrap",
      );
      expect(titleFits, "Ask if needed stays on one line").toBe(true);

      for (const id of [
        "resources",
        "factory",
        "question",
        "simplify",
        "accelerate",
        "automate",
      ] as const) {
        const title = page.locator(`[data-card="${id}"] strong`);
        const fits = await title.evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        );
        expect(fits, `${id} title fits on one line`).toBe(true);
      }

      await expect(page.locator("#mw-next-goal")).toContainText("Next Engine Goal");
      await expect(page.locator("#mw-next-goal")).toContainText("Next engine: Merlin 1A");
      await expect(page.locator("#mw-next-goal")).toContainText("Thrust");
      await expect(page.locator("#mw-next-goal")).toContainText("Thrust 20 / 30");
      await expect(page.locator("#mw-next-goal")).toContainText("Reliability Ready");

      await page.locator('[data-card="resources"]').click();
      await expect(page.locator('[data-gauge="thrust"] .mw-delta-pop')).toContainText("+8");
      await expect(page.locator('[data-gauge="thrust"] .mw-delta-pop')).toHaveAttribute(
        "aria-label",
        "+8 Thrust",
      );
      await expect(page.locator("#mw-next-goal")).toContainText("Thrust 28 / 30");
      await expect(page.locator(".mw-gauges")).toContainText("1 Move left");

      const goal = await page.locator("#mw-next-goal").boundingBox();
      const cta = await page.locator("#mw-cta").boundingBox();
      expect(goal, "next-engine goal has a box").not.toBeNull();
      expect(cta, "Hot-Fire has a box").not.toBeNull();
      const goalOverlapsCta =
        goal!.x < cta!.x + cta!.width &&
        goal!.x + goal!.width > cta!.x &&
        goal!.y < cta!.y + cta!.height &&
        goal!.y + goal!.height > cta!.y;
      expect(goalOverlapsCta, "next-engine goal overlaps Hot-Fire").toBe(false);

      const cards = page.locator(".mw-card");
      const count = await cards.count();
      expect(count).toBe(6);
      for (let i = 0; i < count; i++) {
        const card = cards.nth(i);
        const box = await card.boundingBox();
        const id = await card.getAttribute("data-card");
        expect(box, `card ${id} has a box`).not.toBeNull();
        const overlaps =
          goal!.x < box!.x + box!.width &&
          goal!.x + goal!.width > box!.x &&
          goal!.y < box!.y + box!.height &&
          goal!.y + goal!.height > box!.y;
        expect(overlaps, `next-engine goal overlaps card ${id}`).toBe(false);
        expect(box!.height, `card ${id} height`).toBeGreaterThanOrEqual(44);
      }

      await assertTouchTarget(page, "#mw-cta");
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  for (const vp of [
    { name: "phone", width: 390, height: 844 },
    { name: "ipad-landscape", width: 1180, height: 820 },
    { name: "ipad-portrait", width: 820, height: 1180 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`part popover, RUD boom, and Restore Part at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

      await inspectPart(page, 11);
      await expect(page.locator("#mw-part-popover-title")).toHaveText("11 · Sensor bracket");
      await expect(page.locator(".mw-part-badge")).toHaveText("SPARE");
      await expect(page.locator(".mw-part-role")).toHaveText(
        "A sensor bracket holds sensors. The motor can fly without this spare.",
      );
      await expect(page.locator(".mw-part-warning")).toHaveCount(0);
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveCount(0);
      await expect(page.locator(".mw-gauges")).toContainText("2 Moves left");
      await assertTouchTarget(page, "#mw-remove-part");
      await assertTouchTarget(page, "#mw-close-part");
      const popoverCard = await page.locator(".mw-part-popover-card").boundingBox();
      expect(popoverCard, "popover card has a box").not.toBeNull();
      expect(popoverCard!.y, "popover stays on screen").toBeGreaterThanOrEqual(0);
      expect(
        popoverCard!.y + popoverCard!.height,
        "popover stays fully on screen",
      ).toBeLessThanOrEqual(vp.height + 1);
      await expect(page.locator('[data-part="11"]')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      await page.locator("#mw-close-part").click();
      await expect(page.locator("#mw-part-popover")).toHaveCount(0);
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveCount(0);

      await inspectPart(page, 11);
      await page.keyboard.press("Escape");
      await expect(page.locator("#mw-part-popover")).toHaveCount(0);

      await inspectPart(page, 11);
      await page.locator("#mw-part-popover").click({ position: { x: 8, y: 8 } });
      await expect(page.locator("#mw-part-popover")).toHaveCount(0);

      await inspectPart(page, 11);
      await removeInspectedPart(page);
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveText("DEL");
      await expect(page.locator('[data-gauge="flow"]')).toContainText("26");
      await expect(page.locator('[data-gauge="reliability"]')).toContainText("72");

      await inspectPart(page, 10);
      await expect(page.locator("#mw-part-popover-title")).toHaveText("10 · Injector");
      await expect(page.locator(".mw-part-badge")).toHaveText("REQUIRED");
      await expect(page.locator(".mw-part-warning")).toHaveText(
        "Removing this will blow up the engine!",
      );
      await page.locator("#mw-remove-part").click();
      await expect(page.locator("#mw-rud-fx")).toBeVisible();
      await expect(page.locator("#mw-restore-banner")).toHaveText(
        "The engine blew up. Tap Restore Part to put it back.",
      );
      await expect(page.locator("#mw-cta")).toHaveText("Restore Part");
      await expect(page.locator("#mw-restore-banner")).toBeInViewport();
      await expect(page.locator("#mw-cta")).toBeInViewport();
      await expect(page.locator("#mw-status")).toBeHidden();
      await assertTouchTarget(page, "#mw-cta");
      await assertNoHorizontalOverflow(page);

      await page.locator("#mw-cta").click();
      await expect(page.locator("#mw-restore-banner")).toHaveCount(0);
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
      await expect(page.locator('[data-part="10"] .mw-del')).toHaveCount(0);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("blocked Remove Part stays visible and leaves the motor unchanged", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await page.locator('[data-card="simplify"]').click();
    await page.locator('[data-card="simplify"]').click();
    await expect(page.locator(".mw-gauges")).toContainText("0 Moves left");

    await inspectPart(page, 11);
    await expect(page.locator("#mw-remove-part")).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("#mw-part-reason")).toHaveText("0 moves left — tap Hot-Fire");
    await page.locator("#mw-remove-part").click({ force: true });
    await expect(page.locator("#mw-part-popover")).toBeVisible();
    await expect(page.locator('[data-part="11"] .mw-del')).toHaveCount(0);
    await expect(page.locator(".mw-gauges")).toContainText("0 Moves left");
    await page.locator("#mw-close-part").click();
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("reduced motion shows a static RUD stamp and does not shake the cutaway", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await inspectPart(page, 10);
    await page.locator("#mw-remove-part").click();
    await expect(page.locator("#motor-works-root")).toHaveClass(/is-rud-stamp/);
    await expect(page.locator("#mw-rud-stamp")).toHaveText("RUD");
    await expect(page.locator("#mw-rud-fx")).toHaveCount(0);
    const shake = await page
      .locator(".mw-cutaway")
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(shake === "none" || shake === "").toBeTruthy();
    const pulse = await page
      .locator("#mw-cta")
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(pulse === "none" || pulse === "").toBeTruthy();
    await expect(page.locator("#mw-restore-banner")).toBeVisible();
    await expect(page.locator("#mw-cta")).toHaveText("Restore Part");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });
});
