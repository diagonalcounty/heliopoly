import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "ipad-portrait", width: 768, height: 1024 },
  { name: "ipad-landscape", width: 1024, height: 768 },
  { name: "wide", width: 1280, height: 800 },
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

test.describe("Arcade Motor Works #391", () => {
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
      await assertNoHorizontalOverflow(page);

      const startBox = await page.locator("#mw-start").boundingBox();
      expect(startBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      await page.locator("#mw-start").click();
      await expect(page.locator("#mw-cta")).toHaveText("Hot-Fire");
      await expect(page.locator(".mw-cutaway img")).toHaveAttribute(
        "src",
        "/arcade/motor-works/motor-patent-cutaway.jpg",
      );
      await expect(page.locator(".mw-fig-badge")).toHaveText("FIG. 1 · MERLIN 1A");
      await expect(page.locator(".mw-node")).toHaveCount(9);
      await expect(page.locator(".mw-play-top")).toContainText("Q1 2002");
      await expect(page.locator(".mw-play-top")).toContainText("Budget");

      const card = page.locator('[data-card="simplify"]');
      const cardBox = await card.boundingBox();
      expect(cardBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      await card.click();
      await expect(page.locator("#mw-status")).toContainText("Simplify");

      const node = page.locator('[data-part="11"]');
      const nodeBox = await node.boundingBox();
      expect(nodeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(nodeBox?.width ?? 0).toBeGreaterThanOrEqual(44);
      await node.click();
      await expect(page.locator('[data-part="11"] .mw-del')).toHaveText("DEL");

      await page.locator("#mw-cta").click();
      await expect(page.locator(".mw-play-top")).toContainText("Q2 2002");
      await assertNoHorizontalOverflow(page);

      await page.locator("#mw-exit").click();
      await expect(page.locator("#motor-works-root")).toHaveCount(0);
      await expect(page.locator("#arcade-root")).not.toHaveClass(/hidden/);
      await expect(
        page.locator('#arcade-root .lab-scenario[data-scenario="motor-works"]'),
      ).toBeVisible();

      expect(errors, `console errors: ${errors.join(" | ")}`).toEqual([]);
    });
  }
});
