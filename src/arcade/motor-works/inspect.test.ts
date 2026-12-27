/**
 * Motor Works part inspect copy, blocked removal, and restore spotlight (#399).
 * Run: npx tsx src/arcade/motor-works/inspect.test.ts
 */
import {
  REQUIRED_REMOVE_WARNING,
  RESTORE_BANNER_COPY,
  canInspectRemove,
  partInspectCopy,
  partRoleSentence,
  removeBlockedReason,
  restoreSpotlightOn,
} from "./inspect";
import {
  PARTS,
  createInitialState,
  deletePart,
  hotFire,
  playSimplify,
  restorePart,
  type MotorWorksState,
  type PartId,
} from "./sim";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

const LOCKED: Record<
  PartId,
  { title: string; badge: "SPARE" | "REQUIRED"; role: string }
> = {
  10: {
    title: "10 · Injector",
    badge: "REQUIRED",
    role: "The injector sprays fuel into the chamber. The motor needs it.",
  },
  11: {
    title: "11 · Sensor bracket",
    badge: "SPARE",
    role: "A sensor bracket holds sensors. The motor can fly without this spare.",
  },
  12: {
    title: "12 · Turbopump",
    badge: "REQUIRED",
    role: "The turbopump pushes fuel into the motor. The motor needs it.",
  },
  13: {
    title: "13 · Extra heat shield",
    badge: "SPARE",
    role: "An extra heat shield is spare protection. The motor can fly without it.",
  },
  14: {
    title: "14 · Combustion chamber",
    badge: "REQUIRED",
    role: "The combustion chamber is where the fuel burns. The motor needs it.",
  },
  15: {
    title: "15 · Nozzle",
    badge: "REQUIRED",
    role: "The nozzle aims the hot gas so the motor can push. The motor needs it.",
  },
  16: {
    title: "16 · Redundant valve",
    badge: "SPARE",
    role: "A redundant valve is a backup. The motor can fly without this spare.",
  },
  17: {
    title: "17 · Extra instrumentation line",
    badge: "SPARE",
    role: "An extra instrumentation line is a spare sensor wire. The motor can fly without it.",
  },
  18: {
    title: "18 · Thrust mount",
    badge: "REQUIRED",
    role: "The thrust mount holds the motor on the stand. The motor needs it.",
  },
};

{
  assert(PARTS.length === 9, "locked part list still has 9 parts");
  for (const part of PARTS) {
    const copy = partInspectCopy(part.id);
    const locked = LOCKED[part.id];
    assert(copy != null, `part ${part.id} has inspect copy`);
    assert(copy!.title === locked.title, `part ${part.id} title is ${locked.title}`);
    assert(copy!.badge === locked.badge, `part ${part.id} badge is ${locked.badge}`);
    assert(copy!.role === locked.role, `part ${part.id} role sentence is locked`);
    assert(
      partRoleSentence(part.id) === locked.role,
      `part ${part.id} role helper matches`,
    );
    if (locked.badge === "REQUIRED") {
      assert(
        copy!.warning === REQUIRED_REMOVE_WARNING,
        `required part ${part.id} warns before removal`,
      );
    } else {
      assert(copy!.warning == null, `spare part ${part.id} has no explosion warning`);
    }
  }
}

{
  const start = createInitialState();
  const before = JSON.stringify(start);
  const copy = partInspectCopy(11);
  assert(copy?.badge === "SPARE", "inspecting part 11 reports SPARE");
  assert(JSON.stringify(start) === before, "reading inspect copy does not change state");
  assert(start.deletedParts.length === 0, "inspect leaves part 11 on the motor");
  assert(start.ap === 2, "inspect does not spend a Move");
  assert(canInspectRemove(start, 11), "spare 11 can be removed at start");
  assert(removeBlockedReason(start, 11) == null, "start has no blocked reason for 11");
}

{
  const start = createInitialState();
  const removed = deletePart(start, 11);
  assert(removed !== start, "Remove Part on a spare is accepted");
  assert(removed.flow === start.flow + 6, "spare removal is Flow +6");
  assert(removed.reliability === start.reliability - 8, "spare removal is Reliability −8");
  assert(removed.ap === start.ap - 1, "spare removal costs 1 Move");
  assert(removed.deletedParts.join(",") === "11", "spare 11 is removed");
  assert(
    removeBlockedReason(removed, 11) === "That part is already removed",
    "removed spare reports already removed",
  );
}

{
  const rud = deletePart(createInitialState(), 10);
  assert(rud.rud === true, "required injector removal starts a RUD");
  assert(rud.reliability === 0, "required removal sets Reliability 0");
  assert(restoreSpotlightOn(rud), "RUD turns the restore spotlight on");
  assert(
    RESTORE_BANNER_COPY ===
      "Kaboom! That was a real rocket test. Tap Restore Part and try again.",
    "restore banner copy is locked",
  );
  assert(
    removeBlockedReason(rud, 10) === "That part is already removed",
    "removed required part reports already removed",
  );
  assert(
    removeBlockedReason(rud, 11) === "Restore the part first",
    "other parts wait until Restore Part",
  );
  const restored = restorePart(rud);
  assert(restored.rud === false, "Restore Part clears the RUD");
  assert(restored.deletedParts.length === 0, "Restore Part puts the injector back");
  assert(restored.reliability === 15, "Restore Part after Reliability 0 adds +15");
  assert(!restoreSpotlightOn(restored), "restore spotlight turns off after Restore Part");
}

{
  const fragile: MotorWorksState = {
    ...createInitialState(),
    reliability: 39,
    progress: 40,
  };
  const rud = hotFire(fragile);
  assert(rud.rud === true, "Hot-Fire below the RUD line starts a RUD");
  assert(restoreSpotlightOn(rud), "Hot-Fire RUD turns the restore spotlight on");
  const restored = restorePart(rud);
  assert(restored.rud === false, "Restore Part clears a Hot-Fire RUD");
  assert(restored.reliability === rud.reliability + 15, "Restore Part Reliability +15");
}

{
  let spent = playSimplify(createInitialState());
  spent = playSimplify(spent);
  assert(spent.ap === 0, "two Simplify cards spend both Standard Moves");
  assert(
    removeBlockedReason(spent, 11) === "0 moves left — tap Hot-Fire",
    "0 Moves left uses the locked reason",
  );
  assert(!canInspectRemove(spent, 11), "Remove Part stays blocked with 0 Moves");
}

{
  let three = createInitialState();
  three = deletePart(three, 11);
  three = { ...three, ap: 2 };
  three = deletePart(three, 13);
  three = { ...three, ap: 2 };
  three = deletePart(three, 16);
  three = { ...three, ap: 2 };
  assert(three.deletedParts.length === 3, "three spare removals are allowed");
  assert(
    removeBlockedReason(three, 17) === "All 3 spare parts removed this era",
    "fourth spare uses the locked max-spare reason",
  );
}

{
  const pending: MotorWorksState = {
    ...createInitialState(),
    pendingEvent: { kind: "main", era: 1 },
  };
  assert(
    removeBlockedReason(pending, 11) === "Pick a factory choice first",
    "pending factory choice blocks removal",
  );
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works inspect tests passed");
