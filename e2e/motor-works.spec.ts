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

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function playScrollTop(page: Page): Promise<number> {
  return page.locator(".mw-play").evaluate((el) => el.scrollTop);
}

async function scrollPlayToCutaway(page: Page): Promise<number> {
  await page.locator(".mw-cutaway").scrollIntoViewIfNeeded();
  let top = await playScrollTop(page);
  if (top <= 0) {
    top = await page.locator(".mw-play").evaluate((el) => {
      el.scrollTop = Math.min(Math.max(el.scrollHeight - el.clientHeight, 0), 280);
      return el.scrollTop;
    });
  }
  return top;
}

async function removeInspectedPart(page: Page): Promise<void> {
  await page.locator("#mw-remove-part").click();
  await expect(page.locator("#mw-part-popover")).toHaveCount(0);
}

const ASSEMBLY_KEY = "heliopoly.motorWorks.assembly.v1";

async function dismissLaunch(page: Page): Promise<void> {
  await expect(page.locator("#mw-launch")).toBeVisible();
  const next = page.locator("#mw-launch-next");
  await expect(next).toBeEnabled({ timeout: 8_000 });
  await next.click();
  await expect(page.locator("#mw-launch")).toHaveCount(0);
}

async function gaugeValue(page: Page, name: string): Promise<number> {
  const text = await page.locator(`[data-gauge="${name}"] b`).innerText();
  return Number.parseInt(text.replace("%", ""), 10);
}

async function gaugeNeed(page: Page, name: string): Promise<number> {
  const text = await page.locator(`[data-gauge="${name}"] i`).innerText();
  if (/Ready/i.test(text)) return 0;
  const match = text.match(/\/\s*(\d+)/) ?? text.match(/(\d+)/);
  return match ? Number.parseInt(match[1]!, 10) : 0;
}

async function movesLeft(page: Page): Promise<number> {
  const text = await page.locator("#mw-moves").innerText();
  if (text.includes("0 Moves Left") || text.includes("0 Moves left")) return 0;
  const match = text.match(/(\d+) Moves? Left/i);
  return match ? Number.parseInt(match[1]!, 10) : 0;
}

async function restoreIfNeeded(page: Page): Promise<void> {
  const cta = page.locator("#mw-cta");
  if ((await cta.count()) === 0) return;
  if ((await cta.innerText()).trim() === "Restore Part") {
    await cta.click();
  }
}

async function playUntilLaunchOrVictory(page: Page): Promise<"launch" | "victory"> {
  for (let step = 0; step < 220; step++) {
    if ((await page.locator("#mw-mission-wall").count()) > 0) return "victory";
    if ((await page.locator("#mw-launch").count()) > 0) return "launch";
    if ((await page.locator("#mw-assembly-skip").count()) > 0) {
      await page.locator("#mw-assembly-skip").click();
      continue;
    }
    await resolveEvents(page);
    await restoreIfNeeded(page);
    if ((await page.locator("#mw-launch").count()) > 0) return "launch";
    if ((await page.locator(".mw-play").count()) === 0) continue;

    const progress = await gaugeValue(page, "build");
    const thrust = await gaugeValue(page, "thrust");
    const flow = await gaugeValue(page, "flow");
    const reliability = await gaugeValue(page, "reliability");
    const thrustNeed = await gaugeNeed(page, "thrust");
    const flowNeed = await gaugeNeed(page, "flow");
    const reliabilityNeed = await gaugeNeed(page, "reliability");
    const ap = await movesLeft(page);
    const budgetText = await page.locator('[data-stat="budget"] strong').innerText();
    const budget = Number.parseInt(budgetText, 10);

    if (ap <= 0 || (progress >= 100 && thrust >= thrustNeed && flow >= flowNeed && reliability >= reliabilityNeed)) {
      await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
      await page.locator("#mw-cta").click();
      await expect
        .poll(async () => {
          if ((await page.locator("#mw-launch").count()) > 0) return "launch";
          if ((await page.locator("#mw-mission-wall").count()) > 0) return "victory";
          if ((await page.locator("#mw-event").count()) > 0) return "event";
          if ((await page.locator("#mw-cta").innerText()) === "Restore Part") return "rud";
          const firing = await page.locator("#motor-works-root").evaluate((el) =>
            el.classList.contains("is-firing"),
          );
          return firing ? "firing" : "play";
        })
        .not.toBe("firing");
      continue;
    }

    if (reliability < Math.max(40, reliabilityNeed)) {
      await page.locator('[data-card="question"]').click();
      continue;
    }
    if (thrust < thrustNeed && budget >= 10) {
      await page.locator('[data-card="resources"]').click();
      continue;
    }
    if (flow < flowNeed && budget >= 8) {
      await page.locator('[data-card="factory"]').click();
      continue;
    }
    if (progress < 100) {
      if (budget >= 8) await page.locator('[data-card="factory"]').click();
      else if (budget >= 10) await page.locator('[data-card="resources"]').click();
      else await page.locator('[data-card="simplify"]').click();
      continue;
    }
    await page.locator('[data-card="question"]').click();
  }
  throw new Error("Motor Works autoplay did not reach a launch or victory");
}

async function seedAssemblyDone(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, "done");
    } catch {
      /* private mode */
    }
  }, ASSEMBLY_KEY);
}

async function placeByTap(page: Page, partId: string): Promise<void> {
  await page.locator(`[data-assembly-part="${partId}"]`).click();
  await page.locator(`[data-socket="${partId}"]`).click();
  await expect(page.locator(`[data-socket="${partId}"]`)).toHaveClass(/is-placed/);
}

test.describe("Arcade Motor Works #391/#392/#393", () => {
  test.beforeEach(async ({ page }) => {
    await seedAssemblyDone(page);
  });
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
      await expect(page.locator("#mw-moves")).toHaveText("3 Moves Left");

      await expect(page.locator(".mw-factory")).toBeVisible();
      await expect(page.locator(".mw-station")).toHaveCount(4);
      await expect(page.locator(".mw-station").nth(0)).toContainText("Foundry");
      await expect(page.locator(".mw-station").nth(1)).toContainText("3D Printers");
      await expect(page.locator(".mw-station").nth(2)).toContainText("Assembly");
      await expect(page.locator(".mw-station").nth(3)).toContainText("Test Stand");
      await expect(page.locator(".mw-station.is-bottleneck")).toHaveCount(1);
      await expect(page.locator(".mw-station.is-bottleneck")).toContainText("BOTTLENECK");

      await expect(page.locator("#mw-coach")).toHaveText(
        "Pick a card. You get 3 Moves this quarter.",
      );
      await expect(page.locator("#mw-coach-skip")).toBeVisible();

      const card = page.locator('[data-card="simplify"]');
      const cardBox = await card.boundingBox();
      expect(cardBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      await card.click();
      await expect(page.locator("#mw-status")).toContainText("Cut the Extra Steps");
      await expect(page.locator("#mw-coach")).toHaveText(
        "Tap a gold spare part, then yank it into the scrap bin.",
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
        "Moves are spent. Hot-Fire the motor on the test stand.",
      );
      await expect(page.locator(".mw-station[data-station='assembly'] b")).toHaveText("30");

      await page.locator("#mw-cta").click();
      await expect(page.locator(".mw-play-top")).toContainText("Q2 2002");
      await expect(page.locator("#mw-coach")).toHaveText(
        "Check the race bar. Are you ahead of SpaceX on this engine?",
      );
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
      await expect(page.locator("#mw-coach")).toHaveText(
        "Pick a card. You get 3 Moves this quarter.",
      );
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
    await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");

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
      const progress = await page.locator('[data-gauge="build"] b').innerText();
      if (progress.includes("100%")) break;
      const apLeft = await page.locator("#mw-moves").innerText();
      if (apLeft.includes("0 Moves Left")) {
        await hotFire();
      } else {
        await clickCard("simplify");
      }
    }
    await expect(page.locator('[data-gauge="build"] b')).toHaveText("100%");
    await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
    await page.locator("#mw-cta").click();
    await dismissLaunch(page);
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
    await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");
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
      const gauges = await page.locator("#mw-moves").innerText();
      if (gauges.includes("0 Moves Left")) {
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
      await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");

      const pageText = await page.locator("#motor-works-root").innerText();
      expect(pageText, "player-facing Motor Works text has no AP").not.toMatch(/\bAP\b/);

      await expect(page.locator('[data-card="question"] strong')).toHaveText("Do We Need This?");
      const questionTitle = page.locator('[data-card="question"] strong');
      const titleFits = await questionTitle.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      );
      expect(titleFits, "Do We Need This? stays inside the card").toBe(true);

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
        expect(fits, `${id} title stays inside the card`).toBe(true);
      }

      await expect(page.locator("#mw-next-goal")).toHaveCount(0);
      await expect(page.locator('[data-gauge="thrust"]')).toContainText("Thrust 20 / 30");
      await expect(page.locator('[data-gauge="reliability"]')).toContainText("Reliability Ready");
      await expect(page.locator('[data-gauge="build"]')).toContainText("next: Merlin 1A");
      await expect(page.locator('[data-gauge="thrust"] .mw-gauge-bar')).toHaveCount(1);

      await page.locator('[data-card="resources"]').click();
      await expect(page.locator('[data-gauge="thrust"] .mw-delta-pop')).toContainText("+8");
      await expect(page.locator('[data-gauge="thrust"] .mw-delta-pop')).toHaveAttribute(
        "aria-label",
        "+8 Thrust",
      );
      await expect(page.locator('[data-gauge="thrust"]')).toContainText("Thrust 28 / 30");
      await expect(page.locator("#mw-moves")).toHaveText("1 Move Left");

      const gauges = await page.locator(".mw-gauges").boundingBox();
      const cta = await page.locator("#mw-cta").boundingBox();
      expect(gauges, "gauges have a box").not.toBeNull();
      expect(cta, "Hot-Fire has a box").not.toBeNull();
      const gaugesOverlapCta =
        gauges!.x < cta!.x + cta!.width &&
        gauges!.x + gauges!.width > cta!.x &&
        gauges!.y < cta!.y + cta!.height &&
        gauges!.y + gauges!.height > cta!.y;
      expect(gaugesOverlapCta, "gauges overlap Hot-Fire").toBe(false);

      const cards = page.locator(".mw-card");
      const count = await cards.count();
      expect(count).toBe(6);
      for (let i = 0; i < count; i++) {
        const card = cards.nth(i);
        const box = await card.boundingBox();
        const id = await card.getAttribute("data-card");
        expect(box, `card ${id} has a box`).not.toBeNull();
        expect(box!.height, `card ${id} height`).toBeGreaterThanOrEqual(44);
      }

      await assertTouchTarget(page, "#mw-cta");
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  for (const vp of [
    { name: "phone", width: 390, height: 844 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`guided turn loop and in-game help at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await page.locator("#mw-start").click();

      await expect(page.locator("#mw-coach")).toHaveText(
        "Pick a card. You get 3 Moves this quarter.",
      );
      await expect(page.locator("#mw-coach")).toHaveCount(1);
      await assertTouchTarget(page, "#mw-coach-skip");
      await assertTouchTarget(page, "#mw-help-open");
      await expect(page.locator(".mw-help")).toHaveCount(0);
      await expect(page.locator("[data-help]")).toHaveCount(0);
      await assertNoHorizontalOverflow(page);

      await page.locator("#mw-help-open").click();
      await expect(page.locator("#mw-howto")).toBeVisible();
      await expect(page.locator("#mw-help-legend")).toContainText(
        "Thrust is how hard the motor pushes.",
      );
      await page.locator("#mw-howto-close").click();
      await expect(page.locator("#mw-howto")).toHaveCount(0);

      await page.locator("#mw-help-open").click();
      await expect(page.locator("#mw-howto")).toBeVisible();
      await expect(page.locator("#mw-howto")).toContainText("Pick a card and work the motor.");
      await expect(page.locator("#mw-howto")).toContainText("Yank gold spare parts into the scrap bin.");
      await expect(page.locator("#mw-howto")).toContainText(
        "Hot-Fire the motor, then race SpaceX's date.",
      );
      await expect(page.locator("#mw-howto")).not.toContainText("Watch the numbers");
      await expect(page.locator("#mw-howto")).not.toContainText("moves the date forward");
      await assertTouchTarget(page, "#mw-howto-close");
      await assertTouchTarget(page, "#mw-howto-replay");
      await page.locator("#mw-howto-close").click();
      await expect(page.locator("#mw-howto")).toHaveCount(0);
      await expect(page.locator("#mw-cta")).toBeVisible();
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

      await page.locator('[data-card="simplify"]').click();
      await expect(page.locator("#mw-coach")).toHaveText(
        "Tap a gold spare part, then yank it into the scrap bin.",
      );
      await page.locator('[data-card="question"]').click();
      await page.locator('[data-card="accelerate"]').click();
      await expect(page.locator("#mw-moves")).toHaveText("0 Moves Left");
      const dateBefore = await page.locator('[data-stat="date"] strong').innerText();
      await page.locator('[data-card="simplify"]').click({ force: true });
      await expect(page.locator("#mw-status")).toHaveText("0 moves left — tap Hot-Fire");
      await expect(page.locator('[data-stat="date"] strong')).toHaveText(dateBefore);
      await expect(page.locator('[data-card="simplify"]')).toHaveAttribute(
        "aria-disabled",
        "true",
      );

      await page.locator("#mw-coach-skip").click();
      await expect(page.locator("#mw-coach")).toHaveCount(0);
      const stored = await page.evaluate(() =>
        localStorage.getItem("heliopoly.motorWorks.guide.v1"),
      );
      expect(stored).toBe("dismissed");

      await page.reload();
      await page.goto("/?arcade=motor-works");
      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-coach")).toHaveCount(0);

      await page.locator("#mw-exit").click();
      await expect(page.locator("#motor-works-root")).toHaveCount(0);
      await page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]').click();
      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-coach")).toHaveCount(0);

      await page.locator("#mw-help-open").click();
      await page.locator("#mw-howto-replay").click();
      await expect(page.locator("#mw-howto")).toHaveCount(0);
      await expect(page.locator("#mw-coach")).toHaveText(
        "Pick a card. You get 3 Moves this quarter.",
      );

      await assertTouchTarget(page, "#mw-help-open");
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  async function assertRaceClearOfPlay(page: Page, label: string): Promise<void> {
    const race = await page.locator("#mw-race").boundingBox();
    expect(race, `${label}: race bar has a box`).not.toBeNull();
    const gauges = await page.locator(".mw-gauges").boundingBox();
    expect(gauges, `${label}: gauges have a box`).not.toBeNull();
    const raceOverlapsGauges =
      race!.x < gauges!.x + gauges!.width &&
      race!.x + race!.width > gauges!.x &&
      race!.y < gauges!.y + gauges!.height &&
      race!.y + race!.height > gauges!.y;
    expect(raceOverlapsGauges, `${label}: race bar overlaps gauges`).toBe(false);

    const cta = await page.locator("#mw-cta").boundingBox();
    expect(cta, `${label}: Hot-Fire has a box`).not.toBeNull();
    const raceOverlapsCta =
      race!.x < cta!.x + cta!.width &&
      race!.x + race!.width > cta!.x &&
      race!.y < cta!.y + cta!.height &&
      race!.y + race!.height > cta!.y;
    expect(raceOverlapsCta, `${label}: race bar overlaps Hot-Fire`).toBe(false);

    const cards = page.locator(".mw-card");
    const count = await cards.count();
    expect(count).toBe(6);
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i);
      const box = await card.boundingBox();
      const id = await card.getAttribute("data-card");
      expect(box, `${label}: card ${id} has a box`).not.toBeNull();
      const overlaps =
        race!.x < box!.x + box!.width &&
        race!.x + race!.width > box!.x &&
        race!.y < box!.y + box!.height &&
        race!.y + race!.height > box!.y;
      expect(overlaps, `${label}: race bar overlaps card ${id}`).toBe(false);
      expect(box!.height, `${label}: card ${id} height`).toBeGreaterThanOrEqual(44);
    }
  }

  for (const vp of [
    { name: "phone", width: 390, height: 844 },
    { name: "ipad-portrait", width: 820, height: 1180 },
    { name: "ipad-landscape", width: 1180, height: 820 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`timeline race bar and Era 1 cards at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();

      await expect(page.locator("#mw-race")).toBeVisible();
      await expect(page.locator("[data-race-pin]")).toHaveCount(5);
      await expect(page.locator("#mw-race")).toContainText("SpaceX by now: No engine yet");
      await expect(page.locator("#mw-race")).toContainText("You: Merlin 1A");
      await expect(page.locator(".mw-race-delta")).toContainText("ahead");
      await expect(page.locator("[data-race-you]")).toHaveAttribute("data-quarter", "0");
      await expect(page.locator("[data-race-you]")).toHaveAttribute("data-percent", "0");
      await expect(page.locator("[data-race-spacex]")).toHaveAttribute("data-percent", "0");

      const you = await page.locator("[data-race-you]").boundingBox();
      const track = await page.locator(".mw-race-track").boundingBox();
      expect(you, "You marker has a box").not.toBeNull();
      expect(track, "race track has a box").not.toBeNull();
      const youCenter = you!.x + you!.width / 2;
      expect(youCenter, "You marker starts at the left of the bar").toBeLessThanOrEqual(
        track!.x + 18,
      );

      const markerBoxes = async () => {
        const youBox = await page.locator("[data-race-you]").boundingBox();
        const spacexBox = await page.locator("[data-race-spacex]").boundingBox();
        const ghost = page.locator("[data-race-ghost]");
        const ghostBox = (await ghost.count()) > 0 ? await ghost.boundingBox() : null;
        return { youBox, spacexBox, ghostBox };
      };
      const separated = (
        a: { y: number; height: number },
        b: { y: number; height: number },
      ) => a.y + a.height <= b.y || b.y + b.height <= a.y;
      await page.evaluate(() => {
        localStorage.setItem(
          "heliopoly.motorWorks.best.v1",
          JSON.stringify({
            standard: {
              bestQuarterIndex: 20,
              bestDeltaQuarters: 77,
              completedAt: "2026-12-26T18:00:00.000Z",
              bestEraQuarterIndex: [4, 8, 12, 16, 20],
            },
          }),
        );
      });
      await page.reload();
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();
      await expect(page.locator("[data-race-ghost]")).toBeVisible();
      const boxes = await markerBoxes();
      expect(boxes.youBox, `${vp.name}: You marker has a box`).not.toBeNull();
      expect(boxes.spacexBox, `${vp.name}: SpaceX marker has a box`).not.toBeNull();
      expect(
        separated(boxes.youBox!, boxes.spacexBox!),
        `${vp.name}: You and SpaceX markers overlap`,
      ).toBe(true);
      if (boxes.ghostBox) {
        expect(
          separated(boxes.youBox!, boxes.ghostBox),
          `${vp.name}: You and Best markers overlap`,
        ).toBe(true);
        expect(
          separated(boxes.ghostBox, boxes.spacexBox!),
          `${vp.name}: Best and SpaceX markers overlap`,
        ).toBe(true);
      }

      await expect(page.locator('[data-card="resources"] strong')).toHaveText("Bring In the Crew");
      await expect(page.locator('[data-card="factory"] strong')).toHaveText("Unjam the Line");
      await expect(page.locator('[data-card="question"] strong')).toHaveText("Do We Need This?");
      await expect(page.locator('[data-card="simplify"] strong')).toHaveText("Cut the Extra Steps");
      await expect(page.locator('[data-card="accelerate"] strong')).toHaveText("Full Throttle");
      await expect(page.locator('[data-card="automate"] strong')).toHaveText("Robots On");

      if (vp.width <= 420) {
        await expect(page.locator('[data-race-pin="1"] .mw-race-pin-short')).toBeVisible();
        await expect(page.locator('[data-race-pin="1"]')).toHaveAttribute(
          "aria-label",
          "Merlin 1A, SpaceX Q1 2006",
        );
      }

      await assertRaceClearOfPlay(page, vp.name);
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("card titles evolve after Era 1 qualifies", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await expect(page.locator('[data-card="resources"] strong')).toHaveText("Bring In the Crew");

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
      const progress = await page.locator('[data-gauge="build"] b').innerText();
      if (progress.includes("100%")) break;
      const movesLeft = await page.locator("#mw-moves").innerText();
      if (movesLeft.includes("0 Moves Left")) {
        await hotFire();
      } else {
        await clickCard("simplify");
      }
    }
    await expect(page.locator('[data-gauge="build"] b')).toHaveText("100%");
    await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
    await page.locator("#mw-cta").click();
    await dismissLaunch(page);
    await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 2 · MERLIN 1D");
    await expect(page.locator('[data-card="resources"] strong')).toHaveText("Bring In Welders");
    await expect(page.locator('[data-card="factory"] strong')).toHaveText("Unjam the Weld Queue");
    await expect(page.locator('[data-card="question"] strong')).toHaveText("Need This Bolt?");
    await expect(page.locator("#mw-race")).toContainText("You: Merlin 1D");
    await expect(page.locator("[data-race-qual='1']")).toHaveCount(1);
    await assertRaceClearOfPlay(page, "era 2 phone");
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("reduced motion keeps race markers from sliding", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#motor-works-root")).toHaveClass(/is-reduced-motion/);
    const transition = await page
      .locator("[data-race-you]")
      .evaluate((el) => getComputedStyle(el).transitionProperty);
    expect(transition === "none" || transition === "all 0s ease 0s" || !transition.includes("left")).toBeTruthy();
  });
  test("phone 390x844 uses one ? Help button and no scattered chips", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-help-open")).toBeVisible();
    await expect(page.locator("#mw-help-open")).toHaveText("? Help");
    await expect(page.locator(".mw-help")).toHaveCount(0);
    await expect(page.locator("[data-help]")).toHaveCount(0);
    await expect(page.locator("[data-help='rud']")).toHaveCount(0);
    await assertTouchTarget(page, "#mw-help-open");

    const gaugeCols = await page
      .locator(".mw-gauges")
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    const factoryCols = await page
      .locator(".mw-factory")
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(gaugeCols, "gauges use a 2-column grid on phone").toBe(2);
    expect(factoryCols, "factory stations use a 2-column grid on phone").toBe(2);

    await page.locator("#mw-help-open").click();
    await expect(page.locator("#mw-help-legend")).toContainText(
      "RUD means Rapid Unscheduled Disassembly",
    );
    await expect(page.locator("#mw-help-legend")).toContainText("Unjam the Line");
    await expect(page.locator("#mw-help-legend")).not.toContainText("Bottleneck");
    await page.locator("#mw-howto-close").click();
    await assertNoHorizontalOverflow(page);
    expect(errors, "console errors: " + errors.join(" | ")).toEqual([]);
  });

  async function assertHintFullyVisible(page: Page, label: string): Promise<void> {
    const hint = page.locator("#mw-stand-hint");
    await expect(hint, `${label}: cutaway hint is visible`).toBeVisible();
    const clip = await hint.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return {
        height: box.height,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        text: (el.textContent ?? "").trim(),
      };
    });
    expect(clip.text.length, `${label}: hint has copy`).toBeGreaterThan(12);
    expect(clip.height, `${label}: hint is not sliced to a few pixels`).toBeGreaterThan(14);
    expect(
      clip.scrollHeight,
      `${label}: hint text is not clipped by overflow`,
    ).toBeLessThanOrEqual(clip.clientHeight + 1);
  }

  async function assertTopBarChipHeights(page: Page, label: string): Promise<void> {
    const heights = await page.evaluate(() => {
      const nodes = [
        ...Array.from(document.querySelectorAll<HTMLElement>("#motor-works-root .mw-play-top .mw-stat")),
        document.querySelector<HTMLElement>("#mw-help-open"),
        document.querySelector<HTMLElement>("#mw-mute"),
        document.querySelector<HTMLElement>("#mw-exit"),
      ].filter((el): el is HTMLElement => !!el);
      return nodes.map((el) => Math.round(el.getBoundingClientRect().height));
    });
    expect(heights.length, `${label}: top-bar chips exist`).toBeGreaterThanOrEqual(7);
    const min = Math.min(...heights);
    const max = Math.max(...heights);
    expect(max - min, `${label}: top-bar chip heights match`).toBeLessThanOrEqual(1);
    expect(min, `${label}: top-bar chips stay tappable`).toBeGreaterThanOrEqual(44);
  }

  async function assertPortraitCutawayAndPins(page: Page, label: string, minHeight: number): Promise<void> {
    const cutaway = await page.locator(".mw-cutaway").boundingBox();
    expect(cutaway, `${label}: cutaway has a box`).not.toBeNull();
    expect(cutaway!.height, `${label}: portrait cutaway stays tall enough for part pins`).toBeGreaterThanOrEqual(
      minHeight,
    );

    const pins = page.locator(".mw-node");
    const count = await pins.count();
    expect(count, `${label}: nine part pins`).toBe(9);
    const boxes: Array<{ id: string; box: { x: number; y: number; width: number; height: number } }> = [];
    for (let i = 0; i < count; i++) {
      const pin = pins.nth(i);
      const box = await pin.boundingBox();
      const id = (await pin.getAttribute("data-part")) ?? String(i);
      expect(box, `${label}: part ${id} has a box`).not.toBeNull();
      expect(box!.width, `${label}: part ${id} width`).toBeGreaterThanOrEqual(43.5);
      expect(box!.height, `${label}: part ${id} height`).toBeGreaterThanOrEqual(43.5);
      boxes.push({ id, box: box! });
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(
          boxesOverlap(boxes[i]!.box, boxes[j]!.box),
          `${label}: part pins ${boxes[i]!.id} and ${boxes[j]!.id} overlap`,
        ).toBe(false);
      }
    }
  }

  async function assertPlateFillsCutaway(page: Page, label: string): Promise<void> {
    const cutaway = await page.locator(".mw-cutaway").boundingBox();
    const plate = await page.locator(".mw-plate").boundingBox();
    expect(cutaway, `${label}: cutaway has a box`).not.toBeNull();
    expect(plate, `${label}: plate has a box`).not.toBeNull();
    const fillW = plate!.width / cutaway!.width;
    const fillH = plate!.height / cutaway!.height;
    expect(
      Math.max(fillW, fillH),
      `${label}: patent plate fills the cutaway without huge empty margins`,
    ).toBeGreaterThan(0.9);
  }

  for (const vp of [
    { name: "ipad-landscape", width: 1024, height: 768 },
    { name: "ipad-portrait", width: 768, height: 1024 },
    { name: "ipad-portrait-qc", width: 820, height: 1180 },
    { name: "phone", width: 390, height: 844 },
  ] as const) {
    test(`#409 layout stays readable at ${vp.name} ${vp.width}x${vp.height}`, async ({
      page,
    }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();

      await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 1 · MERLIN 1A");
      await expect(page.locator("#mw-next-goal")).toHaveCount(0);
      await expect(page.locator(".mw-help")).toHaveCount(0);
      await expect(page.locator("[data-help='rud']")).toHaveCount(0);
      await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");
      await expect(page.locator("#mw-coach")).toBeVisible();
      await expect(page.locator(".mw-cutaway")).toBeVisible();
      await expect(page.locator(".mw-gauges")).toBeVisible();
      await expect(page.locator(".mw-card")).toHaveCount(6);
      await expect(page.locator("#mw-cta")).toBeVisible();
      await assertHintFullyVisible(page, vp.name);
      await assertTopBarChipHeights(page, vp.name);
      await assertPlateFillsCutaway(page, vp.name);
      if (vp.height > vp.width) {
        await assertPortraitCutawayAndPins(
          page,
          vp.name,
          vp.width <= 420 ? 260 : 300,
        );
      }
      await assertNoHorizontalOverflow(page);

      const moves = await page.locator("#mw-moves").boundingBox();
      const firstCard = await page.locator(".mw-card").first().boundingBox();
      expect(moves, `${vp.name}: Moves Left has a box`).not.toBeNull();
      expect(firstCard, `${vp.name}: first card has a box`).not.toBeNull();
      expect(
        moves!.y + moves!.height,
        `${vp.name}: Moves Left sits above the action cards`,
      ).toBeLessThanOrEqual(firstCard!.y + 1);

      if (vp.width === 1024 && vp.height === 768) {
        const playScroll = await page.locator(".mw-play").evaluate((el) => ({
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        }));
        expect(
          playScroll.scrollHeight,
          "iPad landscape play surface needs no vertical scroll",
        ).toBeLessThanOrEqual(playScroll.clientHeight + 2);

        const cutaway = await page.locator(".mw-cutaway").boundingBox();
        const gauges = await page.locator(".mw-gauges").boundingBox();
        const cards = await page.locator(".mw-cards").boundingBox();
        const cta = await page.locator("#mw-cta").boundingBox();
        expect(cutaway, "landscape cutaway has a box").not.toBeNull();
        expect(gauges, "landscape gauges have a box").not.toBeNull();
        expect(cards, "landscape cards have a box").not.toBeNull();
        expect(cta, "landscape Hot-Fire has a box").not.toBeNull();
        expect(cutaway!.x + cutaway!.width, "cutaway sits left of the action cards").toBeLessThanOrEqual(
          cards!.x + 1,
        );
        expect(gauges!.x + gauges!.width, "gauges sit left of the action cards").toBeLessThanOrEqual(
          cards!.x + 1,
        );
        await expect(page.locator(".mw-cutaway")).toBeInViewport();
        await expect(page.locator(".mw-gauges")).toBeInViewport();
        await expect(page.locator("#mw-moves")).toBeInViewport();
        await expect(page.locator(".mw-card").first()).toBeInViewport();
        await expect(page.locator("#mw-cta")).toBeInViewport();
        expect(cta!.y, "Hot-Fire stays on the landscape screen").toBeLessThan(vp.height);
      } else {
        await page.locator(".mw-cutaway").scrollIntoViewIfNeeded();
        await expect(page.locator(".mw-cutaway")).toBeInViewport();
        await page.locator("#mw-moves").scrollIntoViewIfNeeded();
        await expect(page.locator("#mw-moves")).toBeInViewport();
        await page.locator(".mw-card").first().scrollIntoViewIfNeeded();
        await expect(page.locator(".mw-card").first()).toBeInViewport();
        await page.locator("#mw-cta").scrollIntoViewIfNeeded();
        await expect(page.locator("#mw-cta")).toBeInViewport();
        await page.locator(".mw-gauges").scrollIntoViewIfNeeded();
        await expect(page.locator(".mw-gauges")).toBeInViewport();
      }

      await page.locator('[data-card="resources"]').click();
      await expect(page.locator('[data-gauge="thrust"] .mw-delta-pop')).toContainText("+8");
      await expect(page.locator('[data-gauge="thrust"]')).toBeVisible();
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
      await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");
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
        "This part is required. Pulling it will Kaboom the motor!",
      );
      await page.locator("#mw-remove-part").click();
      await expect(page.locator("#mw-rud-fx")).toBeVisible();
      await expect(page.locator("#mw-restore-banner")).toHaveText(
        "Kaboom! That was a real rocket test. Tap Restore Part and try again.",
      );
      await expect(page.locator("#mw-kaboom-log")).toHaveText("Kabooms: 1");
      await expect(page.locator("#mw-cta")).toHaveText("Restore Part");
      await expect(page.locator("#mw-restore-banner")).toBeInViewport();
      await expect(page.locator("#mw-cta")).toBeInViewport();
      await expect(page.locator("#mw-status")).toBeHidden();
      await assertTouchTarget(page, "#mw-cta");
      await assertNoHorizontalOverflow(page);

      await expect(page.locator("#mw-rud-linger")).toBeVisible();
      await expect(page.locator("#mw-rud-stage-banner")).toContainText("The injector blew up");
      await expect(page.locator("#mw-restore-stage")).toHaveText("Restore Part");
      await assertTouchTarget(page, "#mw-restore-stage");
      await expect(page.locator(".mw-rud-fireball-core")).toBeVisible();
      await expect(page.locator(".mw-rud-debris").first()).toBeVisible();

      await page.locator("#mw-cta").click();
      await expect(page.locator("#mw-restore-banner")).toHaveCount(0);
      await expect(page.locator("#mw-rud-linger")).toHaveCount(0);
      await expect(page.locator("#mw-rud-stage-banner")).toHaveCount(0);
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
      await expect(page.locator('[data-part="10"] .mw-del')).toHaveCount(0);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("RUD linger smoke stays on the broken motor until Restore Part", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await inspectPart(page, 14);
    await page.locator("#mw-remove-part").click();
    await expect(page.locator("#mw-rud-fx")).toBeVisible();
    await expect(page.locator("#mw-rud-stage-banner")).toContainText(
      "The combustion chamber blew up",
    );
    await expect(page.locator("#mw-rud-fx")).toHaveCount(0, { timeout: 4000 });
    await expect(page.locator("#mw-rud-linger")).toBeVisible();
    await expect(page.locator(".mw-rud-scorch")).toBeVisible();
    await expect(page.locator(".mw-rud-smoke").first()).toBeVisible();
    await expect(page.locator("#mw-rud-stage-banner")).toBeVisible();
    await page.locator("#mw-restore-stage").click();
    await expect(page.locator("#mw-rud-linger")).toHaveCount(0);
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("Hot-Fire shows a test-stand plume and motor-side result callouts", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();
    await page.locator("#mw-cta").click();
    await expect(page.locator("#mw-hotfire-fx")).toBeVisible();
    await expect(page.locator(".mw-hotfire-throat")).toBeVisible();
    await expect(page.locator(".mw-hotfire-plume")).toBeVisible();
    await expect(page.locator(".mw-hotfire-diamond").first()).toBeVisible();
    await expect(page.locator("#mw-hotfire-callouts")).toContainText("Hot-Fire passed");
    await expect(page.locator("#mw-hotfire-callouts")).toContainText("Budget");
    await expect(page.locator(".mw-cutaway")).toBeInViewport();
    await expect(page.locator("#mw-hotfire-fx")).toBeInViewport();
    await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
    await expect(page.locator(".mw-play-top")).toContainText("Q2 2002");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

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
    await expect(page.locator("#mw-moves")).toHaveText("0 Moves Left");

    await inspectPart(page, 11);
    await expect(page.locator("#mw-remove-part")).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("#mw-part-reason")).toHaveText("0 moves left — tap Hot-Fire");
    await page.locator("#mw-remove-part").click({ force: true });
    await expect(page.locator("#mw-part-popover")).toBeVisible();
    await expect(page.locator('[data-part="11"] .mw-del')).toHaveCount(0);
    await expect(page.locator("#mw-moves")).toHaveText("0 Moves Left");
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
    await expect(page.locator("#mw-rud-linger")).toBeVisible();
    await expect(page.locator("#mw-rud-stage-banner")).toBeVisible();
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("phone keeps cutaway on screen when the popover opens and a RUD starts", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "standard");
    await page.locator("#mw-start").click();

    const scrolled = await scrollPlayToCutaway(page);
    expect(scrolled, "phone play view can scroll to the cutaway").toBeGreaterThan(0);

    await inspectPart(page, 11);
    expect(await playScrollTop(page), "opening the popover keeps play scroll").toBeGreaterThan(0);
    await expect(page.locator(".mw-cutaway")).toBeInViewport();
    await expect(page.locator('[data-part="11"]')).toBeInViewport();
    const cutaway = await page.locator(".mw-cutaway").boundingBox();
    const popover = await page.locator(".mw-part-popover-card").boundingBox();
    expect(cutaway, "cutaway has a box").not.toBeNull();
    expect(popover, "popover card has a box").not.toBeNull();
    expect(
      cutaway!.y + cutaway!.height,
      "cutaway stays above the phone popover",
    ).toBeLessThanOrEqual(popover!.y + 1);
    await expect(page.locator("#mw-close-part")).toBeFocused();

    await page.locator("#mw-close-part").click();
    await scrollPlayToCutaway(page);
    await inspectPart(page, 10);
    await page.locator("#mw-remove-part").click();
    await expect(page.locator("#mw-rud-fx")).toBeVisible();
    await expect(page.locator(".mw-cutaway")).toBeInViewport();
    await expect(page.locator("#mw-rud-fx")).toBeInViewport();
    await expect(page.locator("#mw-restore-banner")).toBeInViewport();
    await expect(page.locator("#mw-coach-skip")).toBeHidden();
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  for (const vp of [
    { name: "ipad-landscape", width: 1180, height: 820 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`wide popover sits beside the cutaway at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await chooseSpeed(page, "standard");
      await page.locator("#mw-start").click();

      for (const partId of [11, 10] as const) {
        await inspectPart(page, partId);
        await expect(page.locator(".mw-cutaway")).toBeInViewport();
        await expect(page.locator(`[data-part="${partId}"]`)).toBeInViewport();
        await expect(page.locator(".mw-part-popover-card")).toBeVisible();
        const cutaway = await page.locator(".mw-cutaway").boundingBox();
        const plate = await page.locator(".mw-plate").boundingBox();
        const part = await page.locator(`[data-part="${partId}"]`).boundingBox();
        const popover = await page.locator(".mw-part-popover-card").boundingBox();
        expect(cutaway, `${vp.name}: cutaway has a box`).not.toBeNull();
        expect(plate, `${vp.name}: plate has a box`).not.toBeNull();
        expect(part, `${vp.name}: part ${partId} has a box`).not.toBeNull();
        expect(popover, `${vp.name}: popover has a box`).not.toBeNull();
        expect(
          boxesOverlap(popover!, cutaway!),
          `${vp.name}: popover overlaps cutaway while inspecting ${partId}`,
        ).toBe(false);
        expect(
          boxesOverlap(popover!, plate!),
          `${vp.name}: popover overlaps plate while inspecting ${partId}`,
        ).toBe(false);
        expect(
          boxesOverlap(popover!, part!),
          `${vp.name}: popover overlaps part ${partId}`,
        ).toBe(false);
        expect(popover!.x, `${vp.name}: popover sits beside the cutaway`).toBeGreaterThanOrEqual(
          cutaway!.x + cutaway!.width - 1,
        );
        await page.locator("#mw-close-part").click();
        await expect(page.locator("#mw-part-popover")).toHaveCount(0);
      }

      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }
});

const ASSEMBLY_VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "ipad-portrait", width: 820, height: 1180 },
  { name: "ipad-landscape", width: 1180, height: 820 },
  { name: "wide", width: 1280, height: 800 },
] as const;

const TEACH = {
  turbopump: "The turbopump pushes fuel and oxygen into the motor.",
  injector: "The injector sprays that fuel into the chamber.",
  chamber: "The chamber is where the fuel burns.",
  nozzle: "The nozzle aims the hot gas down, and that push is thrust.",
} as const;

test.describe("Motor Works assembly intro #398", () => {
  for (const vp of ASSEMBLY_VIEWPORTS) {
    test(`first visit shows 4 sockets and 4 bin parts at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await expect(page.locator("#mw-see-motor")).toHaveText("See how a motor works");
      await assertTouchTarget(page, "#mw-see-motor");
      await page.locator("#mw-start").click();
      await expect(page.locator(".mw-assembly")).toBeVisible();
      await expect(page.locator("[data-socket]")).toHaveCount(4);
      await expect(page.locator("[data-assembly-part]")).toHaveCount(4);
      await expect(page.locator("#mw-assembly-drag-hint")).toBeVisible();
      await expect(page.locator(".mw-socket-drop")).toHaveCount(4);
      await expect(page.locator(".mw-assembly-part .mw-assembly-grip")).toHaveCount(4);
      await expect(page.locator("#mw-assembly-skip")).toBeVisible();
      await assertTouchTarget(page, "#mw-assembly-skip");
      for (const id of ["turbopump", "injector", "chamber", "nozzle"] as const) {
        await assertTouchTarget(page, `[data-socket="${id}"]`);
        await assertTouchTarget(page, `[data-assembly-part="${id}"]`);
      }
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  for (const vp of [
    { name: "phone", width: 390, height: 844 },
    { name: "wide", width: 1280, height: 800 },
  ] as const) {
    test(`tap and drag snap, wrong socket, and completion at ${vp.name}`, async ({ page }) => {
      const errors = await collectConsoleErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?arcade=motor-works");
      await page.locator("#mw-start").click();
      await expect(page.locator(".mw-assembly")).toBeVisible();

      await page.locator('[data-assembly-part="turbopump"]').click();
      await page.locator('[data-socket="nozzle"]').click();
      await expect(page.locator("#mw-assembly-status")).toHaveText(
        "That part goes in the glowing outline with the same name.",
      );
      await expect(page.locator('[data-socket="turbopump"]')).not.toHaveClass(/is-placed/);
      await expect(page.locator('[data-assembly-part="turbopump"]')).toBeVisible();

      await page.locator('[data-socket="turbopump"]').click();
      await expect(page.locator('[data-socket="turbopump"]')).toHaveClass(/is-placed/);
      await expect(page.locator("#mw-assembly-status")).toHaveText(TEACH.turbopump);
      await expect(page.locator('[data-assembly-part="turbopump"]')).toHaveCount(0);

      await page.locator('[data-assembly-part="injector"]').dragTo(page.locator('[data-socket="injector"]'));
      await expect(page.locator('[data-socket="injector"]')).toHaveClass(/is-placed/);
      await expect(page.locator("#mw-assembly-status")).toHaveText(TEACH.injector);

      await placeByTap(page, "chamber");
      await expect(page.locator("#mw-assembly-status")).toHaveText(TEACH.chamber);
      await placeByTap(page, "nozzle");
      await expect(page.locator("#mw-assembly-status")).toHaveText(TEACH.nozzle);
      await expect(page.locator("#mw-assembly-status")).not.toHaveText(
        "Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust.",
      );
      await expect(page.locator("#mw-assembly-summary")).toHaveText(
        "Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust.",
      );
      await expect(page.locator("#mw-assembly-summary")).toHaveCount(1);
      const summaryHits = await page.locator("#motor-works-root").evaluate((root) => {
        const line =
          "Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust.";
        return root.innerText.split(line).length - 1;
      });
      expect(summaryHits, "summary line appears once").toBe(1);
      await expect(page.locator("#mw-assembly-done")).toHaveText("Start Turn 1");
      await assertTouchTarget(page, "#mw-assembly-done");
      await page.locator("#mw-assembly-done").click();
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
      await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
      await expect
        .poll(async () => page.evaluate((key) => localStorage.getItem(key), ASSEMBLY_KEY))
        .toBe("done");
      await assertNoHorizontalOverflow(page);
      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("Skip reaches Turn 1 and later visits skip assembly", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-assembly-skip")).toBeVisible();
    await page.locator("#mw-assembly-skip").click();
    await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await expect
      .poll(async () => page.evaluate((key) => localStorage.getItem(key), ASSEMBLY_KEY))
      .toBe("done");

    await page.locator("#mw-exit").click();
    await expect(page.locator("#motor-works-root")).toHaveCount(0);
    await page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]').click();
    await page.locator("#mw-start").click();
    await expect(page.locator(".mw-assembly")).toHaveCount(0);
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("See how a motor works replays from Start Screen without wiping a personal best", async ({
    page,
  }) => {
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
      localStorage.setItem("heliopoly.motorWorks.assembly.v1", "done");
    });
    await page.reload();
    await page.goto("/?arcade=motor-works");
    await expect(page.locator("#mw-best")).toContainText("Personal best on Quick");
    await page.locator("#mw-see-motor").click();
    await expect(page.locator(".mw-assembly")).toBeVisible();
    await expect(page.locator("[data-socket]")).toHaveCount(4);
    await page.locator("#mw-assembly-skip").click();
    await expect(page.locator("#mw-start")).toBeVisible();
    await expect(page.locator("#mw-best")).toContainText("9q ahead");
    await page.locator("#mw-see-motor").click();
    await placeByTap(page, "nozzle");
    await placeByTap(page, "chamber");
    await placeByTap(page, "injector");
    await placeByTap(page, "turbopump");
    await expect(page.locator("#mw-assembly-done")).toHaveText("Back to Start");
    await page.locator("#mw-assembly-done").click();
    await expect(page.locator("#mw-start")).toBeVisible();
    await expect(page.locator("#mw-best")).toContainText("Personal best on Quick");
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("reload after skip does not force the assembly stage", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await page.locator("#mw-assembly-skip").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await page.reload();
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator(".mw-assembly")).toHaveCount(0);
    await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
  });

  test("How to Play replays assembly from Start Screen and during a run", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-howto-open").click();
    await expect(page.locator("#mw-howto")).toBeVisible();
    await expect(page.locator("#mw-howto-see-motor")).toHaveText("See how a motor works");
    await assertTouchTarget(page, "#mw-howto-see-motor");
    await page.locator("#mw-howto-see-motor").click();
    await expect(page.locator(".mw-assembly")).toBeVisible();
    await page.locator("#mw-assembly-skip").click();
    await expect(page.locator("#mw-start")).toBeVisible();
    await expect(page.locator(".mw-assembly")).toHaveCount(0);

    await seedAssemblyDone(page);
    await page.reload();
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await page.locator('[data-card="simplify"]').click();
    await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");
    await page.locator("#mw-help-open").click();
    await page.locator("#mw-howto-see-motor").click();
    await expect(page.locator(".mw-assembly")).toBeVisible();
    await page.locator("#mw-assembly-skip").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
    await expect(page.locator("#mw-moves")).toHaveText("2 Moves Left");
    await expect(page.locator("#mw-status")).toContainText("Cut the Extra Steps");
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("first-load drag hint dismisses on part interaction", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-assembly-drag-hint")).toBeVisible();
    await expect(page.locator(".mw-socket-drop").first()).toHaveText("Drop Turbopump Here");
    await page.locator('[data-assembly-part="turbopump"]').click();
    await expect(page.locator("#mw-assembly-drag-hint")).toHaveCount(0);
    await expect(page.locator('[data-assembly-part="turbopump"]')).toBeVisible();
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("tap placement alone completes the intro", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await placeByTap(page, "turbopump");
    await expect(page.locator('[data-socket="turbopump"]')).toHaveClass(/is-snapped/);
    await placeByTap(page, "injector");
    await placeByTap(page, "chamber");
    await placeByTap(page, "nozzle");
    await expect(page.locator("#mw-assembly-summary")).toBeVisible();
    await expect(page.locator("#mw-assembly-done")).toHaveText("Start Turn 1");
    await page.locator("#mw-assembly-done").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("drag-and-drop alone completes the intro", async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-assembly-drag-hint")).toBeVisible();
    for (const id of ["injector", "nozzle", "turbopump", "chamber"] as const) {
      await page.locator(`[data-assembly-part="${id}"]`).dragTo(page.locator(`[data-socket="${id}"]`));
      await expect(page.locator(`[data-socket="${id}"]`)).toHaveClass(/is-placed/);
    }
    await expect(page.locator("#mw-assembly-drag-hint")).toHaveCount(0);
    await expect(page.locator("#mw-assembly-summary")).toBeVisible();
    await expect(page.locator("#mw-assembly-done")).toHaveText("Start Turn 1");
    await page.locator("#mw-assembly-done").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("reduced motion snaps without travel animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#motor-works-root")).toHaveClass(/is-reduced-motion/);
    await placeByTap(page, "turbopump");
    await placeByTap(page, "injector");
    const animation = await page
      .locator(".mw-flow-line.is-lit")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation === "none" || animation === "").toBeTruthy();
  });

  test("every card plays a patent-art payoff and spare yank fills the scrap bin", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await seedAssemblyDone(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await expect(page.locator("#mw-scrap-bin")).toBeVisible();
    await expect(page.locator("#mw-kaboom-log")).toHaveText("Kabooms: 0");
    await expect(page.locator("#mw-kaboom-log")).toBeVisible();

    const playPayoff = async (card: string) => {
      await resolveEvents(page);
      await page.locator(`[data-card="${card}"]`).click();
      await expect(page.locator("#mw-payoff")).toHaveAttribute("data-payoff", card);
      await expect(page.locator("#mw-payoff")).toBeVisible();
    };
    const hotFire = async () => {
      await resolveEvents(page);
      await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
      await page.locator("#mw-cta").click();
      await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-firing/);
      await resolveEvents(page);
    };

    await playPayoff("resources");
    await playPayoff("factory");
    await playPayoff("question");
    await hotFire();
    await playPayoff("simplify");
    await playPayoff("accelerate");
    await playPayoff("automate");
    await hotFire();

    await inspectPart(page, 11);
    await removeInspectedPart(page);
    await expect(page.locator("#mw-lighter")).toHaveText("Lighter!");
    await expect(page.locator("#mw-scrap-bin")).toHaveClass(/has-scrap/);
    await expect(page.locator("#mw-status")).toContainText("Lighter!");
    await expect(page.locator('[data-part="11"] .mw-del')).toHaveText("DEL");

    await inspectPart(page, 10);
    await page.locator("#mw-remove-part").click();
    await expect(page.locator("#mw-kaboom-log")).toHaveText("Kabooms: 1");
    await expect(page.locator("#mw-restore-banner")).toContainText("Kaboom!");
    await expect(page.locator("#mw-status")).toBeHidden();
    await expect(page.locator("#mw-kaboom-log")).toBeVisible();

    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("reduced motion clears payoff overlays, Lighter, and gold ghost", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seedAssemblyDone(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#motor-works-root")).toHaveClass(/is-reduced-motion/);

    await page.locator('[data-card="resources"]').click();
    await expect(page.locator("#mw-payoff")).toBeVisible();
    const pop = page.locator(".mw-delta-pop").first();
    await expect(pop).toBeVisible();
    const popOpacity = await pop.evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(popOpacity), "reduced-motion stat pops stay un-dimmed").toBeGreaterThanOrEqual(0.99);

    await page.waitForTimeout(1100);
    await expect(page.locator("#mw-payoff")).toHaveCount(0);
    await expect(page.locator("#motor-works-root")).not.toHaveClass(/is-payoff/);

    await inspectPart(page, 11);
    await removeInspectedPart(page);
    await expect(page.locator("#mw-lighter")).toHaveText("Lighter!");
    await expect(page.locator(".mw-yank-part")).toBeVisible();
    await page.waitForTimeout(1100);
    await expect(page.locator("#mw-lighter")).toHaveCount(0);
    await expect(page.locator(".mw-yank-part")).toHaveCount(0);
    await expect(page.locator("#mw-payoff")).toHaveCount(0);

    await inspectPart(page, 10);
    await page.locator("#mw-remove-part").click();
    await expect(page.locator("#mw-restore-banner")).toContainText("Kaboom!");
    await expect(page.locator("#mw-lighter")).toHaveCount(0);
    await expect(page.locator(".mw-yank-part")).toHaveCount(0);
    await expect(page.locator("#mw-payoff")).toHaveCount(0);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("phone scrolled to cards shows an in-viewport cutaway payoff cue", async ({
    page,
  }) => {
    const errors = await collectConsoleErrors(page);
    await seedAssemblyDone(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

    const scrollCardsIntoView = async () => {
      await page.locator(".mw-play").evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await page.locator(".mw-cards").scrollIntoViewIfNeeded();
      const cutaway = await page.locator(".mw-cutaway").boundingBox();
      expect(cutaway, "cutaway has a box").not.toBeNull();
      expect(
        cutaway!.y,
        "cutaway is scrolled above the phone fold",
      ).toBeLessThan(0);
    };

    const expectCue = async (card: string, text: string) => {
      await scrollCardsIntoView();
      const scrollBefore = await page.locator(".mw-play").evaluate((el) => el.scrollTop);
      await page.locator(`[data-card="${card}"]`).click();
      await expect(page.locator("#mw-payoff-cue")).toHaveText(text);
      await expect(page.locator("#mw-payoff-cue")).toBeInViewport();
      const scrollAfter = await page.locator(".mw-play").evaluate((el) => el.scrollTop);
      expect(
        Math.abs(scrollAfter - scrollBefore),
        "payoff cue does not yank scroll away from the cards",
      ).toBeLessThan(24);
    };

    await expectCue("resources", "Crew rolling a part in");
    await expectCue("question", "Checking if we need this");
    await expectCue("simplify", "Cutting the extra steps");
    await assertNoHorizontalOverflow(page);
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("engine qualification cuts to a patent-art launch with altitude and Next Engine", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = await collectConsoleErrors(page);
    await seedAssemblyDone(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "quick");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

    const reached = await playUntilLaunchOrVictory(page);
    expect(reached).toBe("launch");
    await expect(page.locator("#mw-launch")).toHaveAttribute("data-launch-era", "1");
    await expect(page.locator("#mw-launch")).toContainText("Merlin 1A qualified");
    await expect(page.locator("#mw-launch")).toContainText("island pad");
    await expect(page.locator("#mw-launch-alt")).toContainText("Altitude");
    await expect(page.locator("#mw-launch-alt")).toContainText("km");
    await expect(page.locator("#mw-launch-medal")).toContainText("medal");
    await expect(page.locator(".mw-launch-svg")).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertTouchTarget(page, "#mw-launch-next");
    const readAltitude = async () => {
      const text = await page.locator("#mw-launch-alt").innerText();
      const match = text.match(/Altitude (\d+) km/);
      expect(match, `altitude readout parses: ${text}`).not.toBeNull();
      return Number.parseInt(match![1]!, 10);
    };
    const samples: number[] = [];
    for (const waitMs of [400, 600, 800, 600]) {
      await page.waitForTimeout(waitMs);
      samples.push(await readAltitude());
    }
    for (let i = 1; i < samples.length; i++) {
      expect(
        samples[i]!,
        `altitude climbs monotonically (${samples.join(" → ")})`,
      ).toBeGreaterThanOrEqual(samples[i - 1]!);
    }
    expect(samples[samples.length - 1]!, "altitude keeps climbing past 1600ms").toBeGreaterThan(
      samples[0]!,
    );
    const altBefore = await page.locator("#mw-launch-alt").innerText();
    await dismissLaunch(page);
    expect(altBefore).toMatch(/Altitude \d+ km/);
    await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 2 · MERLIN 1D");
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });

  test("victory replaces the report card with a Mission Wall of five medals", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = await collectConsoleErrors(page);
    await seedAssemblyDone(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?arcade=motor-works");
    await chooseSpeed(page, "quick");
    await page.locator("#mw-start").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");

    const seenEras = new Set<string>();
    for (let era = 1; era <= 5; era++) {
      const reached = await playUntilLaunchOrVictory(page);
      expect(reached, `era ${era} should launch`).toBe("launch");
      const launchEra = await page.locator("#mw-launch").getAttribute("data-launch-era");
      expect(launchEra).toBe(String(era));
      seenEras.add(launchEra ?? "");
      await expect(page.locator("#mw-launch-alt")).toContainText("km");
      if (era < 5) {
        await expect(page.locator("#mw-launch-next")).toHaveText("Next Engine");
      } else {
        await expect(page.locator("#mw-launch-next")).toHaveText("See Mission Wall");
        await expect(page.locator("#mw-launch")).toContainText("Raptor 3");
      }
      await dismissLaunch(page);
    }

    expect([...seenEras]).toEqual(["1", "2", "3", "4", "5"]);
    await expect(page.locator("#mw-mission-wall")).toBeVisible();
    await expect(page.locator("#mw-mission-wall")).toContainText("Mission Wall");
    await expect(page.locator("[data-medal-era]")).toHaveCount(5);
    for (const era of [1, 2, 3, 4, 5]) {
      await expect(page.locator(`[data-medal-era="${era}"]`)).toHaveAttribute(
        "data-medal",
        /bronze|silver|gold/,
      );
    }
    await expect(page.locator("#mw-wall-best-launch")).toContainText("Best launch");
    await expect(page.locator("#mw-wall-best-launch")).toContainText("km");
    await expect(page.locator("#mw-wall-speed")).toContainText("Speed record");
    await expect(page.locator("#mw-wall-parts")).toContainText("yanked");
    await expect(page.locator("#mw-wall-speed")).toContainText("Leanest Motor");
    await expect(page.locator("#mw-wall-kabooms")).toContainText("Kabooms");
    await expect(page.locator("#mw-mission-wall")).not.toContainText("5-Step Flow grade");
    await expect(page.locator("#mw-fly-again")).toHaveText("Fly Again");
    await assertTouchTarget(page, "#mw-fly-again");
    await assertNoHorizontalOverflow(page);
    await page.locator("#mw-fly-again").click();
    await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
    await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
    expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
  });
});
