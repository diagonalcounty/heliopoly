/**
 * Journey Enhanced Board travel dice (#378).
 * Run: npx tsx src/journey/travelDice.test.ts
 */
import {
  DICE_BOX,
  dicePlan,
  insideRect,
  placeDice,
  rectsIntersect,
  rocketBox,
  type Rect,
} from "./travelDice";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));

// geometry
ok(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), "overlap");
ok(!rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 }), "touching is clear");
ok(insideRect({ x: 1, y: 1, w: 2, h: 2 }, { x: 0, y: 0, w: 5, h: 5 }), "inside");
ok(!insideRect({ x: 4, y: 1, w: 2, h: 2 }, { x: 0, y: 0, w: 5, h: 5 }), "outside");

// phone portrait 390x844: stage ~390 square, top-center
const stage = { w: 390, h: 390 };
const chip: Rect = { x: 8, y: 350, w: 110, h: 32 };
const phone = placeDice({
  stage,
  rocket: { x: 300, y: 300 },
  phonePortrait: true,
  avoid: [chip],
});
ok(Math.abs(phone.x + phone.w / 2 - stage.w / 2) < 1, "phone top-center horizontally");
ok(phone.y <= 10, "phone at top");
ok(insideRect(phone, { x: 0, y: 0, ...stage }), "phone inside stage");
ok(!rectsIntersect(phone, rocketBox({ x: 300, y: 300 })), "phone clear of rocket");
ok(!rectsIntersect(phone, chip), "phone clear of chip");

// phone: rocket directly under top-center slot -> dice move off the rocket
const under = placeDice({ stage, rocket: { x: 195, y: 30 }, phonePortrait: true, avoid: [] });
ok(!rectsIntersect(under, rocketBox({ x: 195, y: 30 })), "phone avoids rocket at top");
ok(insideRect(under, { x: 0, y: 0, ...stage }), "still inside");

// desktop: near rocket, offset, inside stage across many positions
for (const rx of [0, 20, 200, 380, 520, 700]) {
  for (const ry of [0, 20, 200, 380, 520, 700]) {
    const st = { w: 700, h: 700 };
    const rk = { x: Math.min(rx, 700), y: Math.min(ry, 700) };
    const r = placeDice({ stage: st, rocket: rk, phonePortrait: false, avoid: [] });
    ok(insideRect(r, { x: 0, y: 0, ...st }), `inside @${rx},${ry}`);
    const rb = rocketBox(rk);
    const clampedRb = rb; // rocket box may poke outside the stage at edges
    if (rx >= 60 && rx <= 640 && ry >= 60 && ry <= 640) {
      ok(!rectsIntersect(r, clampedRb), `clear of rocket @${rx},${ry}`);
    }
  }
}
const near = placeDice({ stage: { w: 700, h: 700 }, rocket: { x: 350, y: 350 }, phonePortrait: false, avoid: [] });
ok(Math.hypot(near.x + near.w / 2 - 350, near.y + near.h / 2 - 350) < 200, "near the rocket");

// avoid rects respected on desktop
const blk: Rect = { x: 275, y: 200, w: 150, h: 90 };
const dsk = placeDice({ stage: { w: 700, h: 700 }, rocket: { x: 350, y: 350 }, phonePortrait: false, avoid: [blk] });
ok(!rectsIntersect(dsk, blk), "desktop avoids blocker");

// box size sanity
ok(DICE_BOX.w <= 200 && DICE_BOX.h <= 100, "box compact");

// timing
const normal = dicePlan(animFor(1), false, false);
ok(normal.tumble && normal.holdMs > 0 && normal.fadeMs > 0, "normal tumbles");
const slow = dicePlan(animFor(1.65), false, false);
ok(slow.holdMs > normal.holdMs, "speed scales hold");
const inst = dicePlan(animFor(0), false, true);
ok(!inst.tumble && inst.fadeMs === 0 && inst.holdMs === 0, "instant is static, persists until cleared");
const red = dicePlan(animFor(1), true, false);
ok(!red.tumble && red.fadeMs > 0 && red.holdMs > 0, "reduced motion: static + short fade");
console.log("travelDice tests passed");
