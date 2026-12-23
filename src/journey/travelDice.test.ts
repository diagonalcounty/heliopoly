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

// #378 QC: full dice+total-chip box must never touch the rocket/cluster/label box.
{
  const stages: [string, { w: number; h: number }, boolean][] = [
    ["desktop 1280x800", { w: 900, h: 700 }, false],
    ["ipad portrait 820x1180", { w: 780, h: 780 }, false],
    ["ipad landscape 1180x820", { w: 820, h: 700 }, false],
    ["phone 390x844", { w: 390, h: 390 }, true],
  ];
  const boxes = [DICE_BOX, { w: 164, h: 48 }, { w: 190, h: 60 }];
  for (const [name, st, phone] of stages) {
    const sr: Rect = { x: 0, y: 0, w: st.w, h: st.h };
    // Earth near the top edge + assorted spots incl. corners.
    const spots = [
      { x: st.w / 2, y: 40 },
      { x: st.w / 2, y: 20 },
      { x: st.w * 0.3, y: 60 },
      { x: st.w * 0.7, y: 60 },
      { x: 30, y: 30 },
      { x: st.w - 30, y: 30 },
      { x: st.w / 2, y: st.h / 2 },
      { x: st.w / 2, y: st.h - 20 },
      { x: 20, y: st.h / 2 },
    ];
    for (const zoom of [1, 1.4, 1.8, 2.2]) {
      for (const rockets of [1, 2, 4, 6]) {
        for (const rk of spots) {
          for (const box of boxes) {
            for (const avoid of [[], [{ x: 8, y: st.h - 60, w: 120, h: 50 }]] as Rect[][]) {
              const scale = zoom * (st.w / 900);
              const r = placeDice({
                stage: st, rocket: rk, scale, rockets, phonePortrait: phone, avoid, box,
              });
              const ex = rocketBox(rk, scale, rockets);
              const tag = `${name} z${zoom} n${rockets} @${rk.x},${rk.y}`;
              ok(r.w === box.w && r.h === box.h, `size kept ${tag}`);
              ok(!rectsIntersect(r, ex), `no rocket overlap ${tag}`);
              ok(insideRect(r, sr), `inside stage ${tag}`);
            }
          }
        }
      }
    }
  }
  // Exclusion scales with zoom and cluster size.
  const b1 = rocketBox({ x: 100, y: 100 }, 1, 1);
  const b22 = rocketBox({ x: 100, y: 100 }, 2.2, 1);
  const b6 = rocketBox({ x: 100, y: 100 }, 1, 6);
  ok(b22.w > b1.w * 2 && b22.h > b1.h * 2, "box scales with zoom");
  ok(b6.w > b1.w && b6.h > b1.h, "cluster enlarges box");
  ok(b1.y + b1.h > 100 + 50, "box covers label below node");
  // Earth top-center on desktop: dice end up beside/below, not on Earth.
  const earth = placeDice({
    stage: { w: 900, h: 700 }, rocket: { x: 450, y: 40 }, scale: 1, rockets: 4,
    phonePortrait: false, avoid: [],
  });
  ok(earth.y > 40 || earth.x + earth.w < 450 || earth.x > 450, "earth start not covered");
  // Total chip counted: wide box right next to rocket cannot hang over it.
  const wide = placeDice({
    stage: { w: 900, h: 700 }, rocket: { x: 450, y: 350 }, scale: 1, rockets: 1,
    phonePortrait: false, avoid: [], box: { w: 190, h: 60 },
  });
  ok(!rectsIntersect(wide, rocketBox({ x: 450, y: 350 }, 1, 1)), "wide box clear");
}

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
