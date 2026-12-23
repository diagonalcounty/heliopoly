import {
  BOTEVO_GROW_TOTAL_MS,
  BOTEVO_IMPACT_MS,
  botEvoImpacted,
  botEvoRingLive,
  botEvoRingResumeDelay,
  startBotEvoFallingRing,
  botEvoGrowActive,
  botEvoGrowResumeDelay,
  BOTEVO_RING_TOTAL_MS,
  botEvoRingActive,
  startBotEvoQueueRing,
  clearBotEvoGrow,
  newBotEvoGrowState,
  startBotEvoFallingGrow,
  startBotEvoQueueGrow,
  syncBotEvoGrow,
} from "./botEvoGrow";

eq(BOTEVO_IMPACT_MS, 240);
eq(BOTEVO_GROW_TOTAL_MS, 640);

function eq(a: unknown, b: unknown, msg = ""): void {
  if (a !== b) throw new Error(`${msg} expected ${String(b)}, got ${String(a)}`);
}

// Resume delay: before the 240ms impact -> positive (arm held at 0); after -> negative.
eq(botEvoGrowResumeDelay(0, 0), 240);
eq(botEvoGrowResumeDelay(0, 50), 190);
eq(botEvoGrowResumeDelay(0, 600), -360);
eq(botEvoRingResumeDelay(0, 400), -160);

// Expiry.
eq(botEvoGrowActive({ start: 0 }, 639), true);
eq(botEvoGrowActive({ start: 0 }, 640), false);
eq(botEvoGrowActive(null, 0), false);

// Queue shift + index 0 promotion + falling clear.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 5, 0);
  startBotEvoFallingGrow(s, 5, 1, 0);
  startBotEvoQueueGrow(s, 0, 2, 100);
  startBotEvoQueueGrow(s, 2, 4, 100);
  startBotEvoQueueGrow(s, 1, 0, 100); // empty mask ignored
  eq(s.queue.size, 2);
  syncBotEvoGrow(s, 5, 200); // same seq: no-op
  eq(s.falling?.seq, 5);
  syncBotEvoGrow(s, 6, 300);
  eq(s.falling?.seq, 6, "index 0 promoted to new falling bot");
  eq(s.falling?.mask, 2);
  eq(s.falling?.start, 100);
  eq([...s.queue.keys()].join(), "1", "index 2 shifted to 1");
}

// Falling grow never leaks onto the next bot; finished grows aren't promoted.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 1, 0);
  startBotEvoFallingGrow(s, 1, 1, 0);
  startBotEvoQueueGrow(s, 0, 2, 0);
  syncBotEvoGrow(s, 2, 5000);
  eq(s.falling, null);
  eq(s.queue.size, 0);
}

// Non-sequential jump (new game) clears everything.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 3, 0);
  startBotEvoQueueGrow(s, 1, 1, 0);
  syncBotEvoGrow(s, 0, 10);
  eq(s.queue.size, 0);
  clearBotEvoGrow(s);
  eq(s.seenSeq, -1);
}
// Ring window is 800 ms and only draws after the 240 ms spark impact (#369).
eq(BOTEVO_RING_TOTAL_MS, 800);
{
  const s = newBotEvoGrowState();
  startBotEvoQueueGrow(s, 0, 1, 0);
  startBotEvoQueueRing(s, 0, 0);
  const r = s.ringQueue.get(0);
  eq(botEvoRingActive(r, 0), false, "calm at launch");
  eq(botEvoRingActive(r, 239), false, "calm until impact");
  eq(botEvoImpacted(r, 239), false);
  eq(botEvoGrowActive(s.queue.get(0), 100), true, "arm held (not shown) pre-impact");
  eq(botEvoRingActive(r, 240), true, "ring at impact");
  eq(botEvoImpacted(r, 240), true);
  eq(botEvoGrowActive(s.queue.get(0), 641), false, "grow over at 641");
  eq(botEvoRingActive(r, 641), true, "ring survives sprout");
  eq(botEvoRingActive(r, 799), true);
  eq(botEvoRingActive(r, 800), false, "ring expiry");
  eq(botEvoRingLive(r, 100), true);
  eq(botEvoRingLive(r, 800), false);
}

// Promotion before impact carries the (still calm) ring + grow; it shows at impact.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 4, 0);
  startBotEvoQueueGrow(s, 0, 2, 0);
  startBotEvoQueueRing(s, 0, 0);
  syncBotEvoGrow(s, 5, 100);
  eq(s.ringFalling?.seq, 5);
  eq(s.falling?.seq, 5);
  eq(botEvoRingActive(s.ringFalling, 100), false, "still calm pre-impact");
  eq(botEvoRingActive(s.ringFalling, 250), true, "ring at impact on falling bot");
}

// Slot 0 -> falling promotion keeps the ring until the remaining window ends.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 4, 0);
  startBotEvoQueueRing(s, 0, 0);
  startBotEvoQueueRing(s, 2, 0);
  syncBotEvoGrow(s, 5, 460);
  eq(s.ringFalling?.seq, 5, "ring promoted to falling");
  eq(botEvoRingActive(s.ringFalling, 790), true);
  eq(botEvoRingActive(s.ringFalling, 800), false, "expires with window");
  eq([...s.ringQueue.keys()].join(), "1", "queue ring shifted");
  // Rapid drop / next spawn clears it immediately.
  syncBotEvoGrow(s, 6, 600);
  eq(s.ringFalling, null, "no ring leak onto next falling bot");
}

// Falling-bot upgrade ring is tied to its spawnSeq and cleared on the next spawn.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 7, 0);
  startBotEvoFallingGrow(s, 7, 1, 0);
  startBotEvoFallingRing(s, 7, 0);
  eq(s.ringFalling?.seq, 7);
  syncBotEvoGrow(s, 8, 100);
  eq(s.ringFalling, null, "rapid drop clears falling ring");
  eq(s.falling, null, "rapid drop clears falling grow");
}

// Expired queue ring is not promoted; new game clears rings.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 1, 0);
  startBotEvoQueueRing(s, 0, 0);
  syncBotEvoGrow(s, 2, 900);
  eq(s.ringFalling, null);
  startBotEvoQueueRing(s, 1, 900);
  syncBotEvoGrow(s, 0, 910);
  eq(s.ringQueue.size, 0);
}
console.log("botEvoGrow ok");
