/**
 * Journey Enhanced Board turn spotlight / handoff / pacing (#375).
 * Run: npx tsx src/journey/turnSpotlight.test.ts
 */
import {
  AI_FAST_PAUSE_FACTOR,
  BOB_AMPLITUDE,
  HANDOFF_BASE_MS,
  INACTIVE_ALPHA,
  aiPauseBaseMs,
  bobActive,
  bobOffset,
  handoffText,
  planHandoff,
  rocketLook,
  turnKey,
  vignetteVisible,
  type BobInput,
  type HandoffInput,
} from "./turnSpotlight";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const MULT = { slow: 1.65, normal: 1, fast: 0.42, instant: 0 } as const;
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));
function hand(speed: keyof typeof MULT, over: Partial<HandoffInput> = {}): HandoffInput {
  return {
    speed,
    reducedMotion: false,
    animMs: animFor(MULT[speed]),
    alreadyAnnounced: false,
    skipSeat: false,
    ...over,
  };
}

// Handoff: ~700 ms at Normal, longer at Slow, skipped at Fast/Instant.
{
  const n = planHandoff(hand("normal"));
  ok(n.show && n.holdMs === HANDOFF_BASE_MS, "normal ~700ms");
  ok(n.fadeMs > 0 && n.fadeMs * 3 <= n.holdMs, "fade fits inside hold");
  ok(planHandoff(hand("slow")).holdMs > n.holdMs, "slow longer");
  ok(!planHandoff(hand("fast")).show, "fast skipped");
  ok(!planHandoff(hand("instant")).show, "instant skipped");
  ok(planHandoff(hand("fast")).holdMs === 0, "skipped has no hold");
  ok(!planHandoff(hand("normal", { alreadyAnnounced: true })).show, "once per turn");
  ok(!planHandoff(hand("normal", { skipSeat: true })).show, "eliminated / game over skipped");
  const r = planHandoff(hand("normal", { reducedMotion: true }));
  ok(r.show && r.holdMs > 0, "reduced motion still shows (static)");
}

// Text + key.
{
  ok(handoffText("The Ada") === "The Ada's turn", "banner text");
  ok(turnKey(3, "p1") !== turnKey(3, "p2"), "key differs by seat");
  ok(turnKey(3, "p1") !== turnKey(4, "p1"), "key differs by turn");
  ok(turnKey(3, "p1") === turnKey(3, "p1"), "key stable");
}

// Spotlight / dim.
{
  const a = rocketLook("p1", "p1", false);
  ok(a.spotlight && a.alpha === 1 && !a.staticRing, "active: lit, soft glow");
  const o = rocketLook("p2", "p1", false);
  ok(!o.spotlight && o.alpha === INACTIVE_ALPHA, "inactive: dim");
  ok(INACTIVE_ALPHA >= 0.6 && INACTIVE_ALPHA < 1, "dim stays readable");
  ok(rocketLook("p1", "p1", true).staticRing, "reduced motion: static ring");
  const none = rocketLook("p1", null, false);
  ok(!none.spotlight && none.alpha === 1, "no active seat: untouched");
}

// Vignette only during duel / ledger / auction, and only Enhanced.
{
  const v = { enabled: true, duelOpen: false, announceOpen: false, auctionOpen: false };
  ok(!vignetteVisible(v), "idle: none");
  ok(vignetteVisible({ ...v, duelOpen: true }), "duel");
  ok(vignetteVisible({ ...v, announceOpen: true }), "ledger card");
  ok(vignetteVisible({ ...v, auctionOpen: true }), "auction");
  ok(!vignetteVisible({ ...v, enabled: false, duelOpen: true }), "classic: never");
}

// AI pacing: Normal/Slow unchanged vs Classic; Fast shorter; Instant 0.
{
  const base = 160;
  const ms = (s: keyof typeof MULT) => animFor(MULT[s])(aiPauseBaseMs(s, base));
  const classic = (s: keyof typeof MULT) => animFor(MULT[s])(base);
  ok(ms("normal") === classic("normal"), "normal equals Classic (never longer)");
  ok(ms("slow") === classic("slow"), "slow equals Classic");
  ok(ms("fast") < classic("fast"), "fast compressed");
  ok(aiPauseBaseMs("fast", base) === Math.round(base * AI_FAST_PAUSE_FACTOR), "fast factor");
  ok(ms("instant") === 0, "instant zero");
  for (const s of ["slow", "normal", "fast", "instant"] as const)
    ok(ms(s) <= classic(s) * 1.1, `${s} within tolerance of Classic`);
}

// Waiting bob.
{
  const b: BobInput = {
    enabled: true,
    humanActive: true,
    awaitingRoll: true,
    busy: false,
    reducedMotion: false,
    speed: "normal",
  };
  ok(bobActive(b), "human waiting for Roll bobs");
  ok(!bobActive({ ...b, enabled: false }), "Classic: no bob");
  ok(!bobActive({ ...b, humanActive: false }), "AI turn: no bob");
  ok(!bobActive({ ...b, awaitingRoll: false }), "after Roll: no bob");
  ok(!bobActive({ ...b, busy: true }), "animating: no bob");
  ok(!bobActive({ ...b, reducedMotion: true }), "reduced motion: no bob");
  ok(!bobActive({ ...b, speed: "instant" }), "instant: no bob");
  ok(bobActive({ ...b, speed: "fast" }), "fast still bobs (idle cue, no turn time)");
  let max = 0;
  for (let t = 0; t < 3200; t += 40) max = Math.max(max, Math.abs(bobOffset(t)));
  ok(max <= BOB_AMPLITUDE + 1e-9 && max > BOB_AMPLITUDE * 0.9, "bob bounded and gentle");
  ok(bobOffset(0) === 0, "bob starts at rest");
}

console.log("turnSpotlight.test.ts ok");
