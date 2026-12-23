import {
  BOTEVO_GROW_TOTAL_MS,
  botEvoGrowActive,
  botEvoGrowResumeDelay,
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
console.log("botEvoGrow ok");
