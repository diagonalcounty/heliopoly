import {
  BOTEVO_GROW_TOTAL_MS,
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

eq(BOTEVO_GROW_TOTAL_MS, 1000);

function eq(a: unknown, b: unknown, msg = ""): void {
  if (a !== b) throw new Error(`${msg} expected ${String(b)}, got ${String(a)}`);
}

// Resume delay: still in the 200ms wait -> positive; mid-grow -> negative.
eq(botEvoGrowResumeDelay(0, 0), 200);
eq(botEvoGrowResumeDelay(0, 50), 150);
eq(botEvoGrowResumeDelay(0, 600), -400);

// Expiry.
eq(botEvoGrowActive({ start: 0 }, 999), true);
eq(botEvoGrowActive({ start: 0 }, 1000), false);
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
// Ring window is 1080 ms, independent of the 1000 ms grow (#367).
eq(BOTEVO_RING_TOTAL_MS, 1080);
{
  const s = newBotEvoGrowState();
  startBotEvoQueueGrow(s, 0, 1, 0);
  startBotEvoQueueRing(s, 0, 0);
  eq(botEvoGrowActive(s.queue.get(0), 1002), false, "grow over at 1002");
  eq(botEvoRingActive(s.ringQueue.get(0), 1002), true, "ring survives 1002");
  eq(botEvoRingActive(s.ringQueue.get(0), 1079), true);
  eq(botEvoRingActive(s.ringQueue.get(0), 1080), false);
}

// Slot 0 -> falling promotion keeps the ring until the remaining window ends.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 4, 0);
  startBotEvoQueueRing(s, 0, 0);
  startBotEvoQueueRing(s, 2, 0);
  syncBotEvoGrow(s, 5, 460);
  eq(s.ringFalling?.seq, 5, "ring promoted to falling");
  eq(botEvoRingActive(s.ringFalling, 1050), true);
  eq(botEvoRingActive(s.ringFalling, 1080), false, "expires with window");
  eq([...s.ringQueue.keys()].join(), "1", "queue ring shifted");
  // Rapid drop / next spawn clears it immediately.
  syncBotEvoGrow(s, 6, 600);
  eq(s.ringFalling, null, "no ring leak onto next falling bot");
}

// Expired queue ring is not promoted; new game clears rings.
{
  const s = newBotEvoGrowState();
  syncBotEvoGrow(s, 1, 0);
  startBotEvoQueueRing(s, 0, 0);
  syncBotEvoGrow(s, 2, 1100);
  eq(s.ringFalling, null);
  startBotEvoQueueRing(s, 1, 1100);
  syncBotEvoGrow(s, 0, 1110);
  eq(s.ringQueue.size, 0);
}
console.log("botEvoGrow ok");
