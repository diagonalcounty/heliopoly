/**
 * Rocket assembly orientation state (#398 / #411).
 * Run: npx tsx src/arcade/motor-works/assembly.test.ts
 */
import {
  ASSEMBLY_HINT,
  ASSEMBLY_PART_IDS,
  ASSEMBLY_STAGE_HINT,
  ASSEMBLY_SUMMARY,
  ASSEMBLY_WRONG_SOCKET,
  assemblyDropLabel,
  createAssembly,
  createAssemblyHint,
  dismissAssemblyHint,
  flowLitThrough,
  isAssemblyComplete,
  placePart,
  selectPart,
  type AssemblyPartId,
} from "./assembly";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

{
  const start = createAssembly();
  assert(start.selected === null, "a new assembly has no selected part");
  assert(
    ASSEMBLY_PART_IDS.every((id) => start.placed[id] === false),
    "a new assembly has 4 empty sockets",
  );
  assert(isAssemblyComplete(start) === false, "a new assembly is not complete");
}

{
  let state = createAssembly();
  state = selectPart(state, "turbopump");
  assert(state.selected === "turbopump", "selectPart remembers the tapped part");
  const next = placePart(state, "turbopump", "turbopump");
  assert(next.placed.turbopump === true, "correct placement snaps the turbopump");
  assert(next.placed.injector === false, "correct placement leaves other sockets empty");
  assert(next.selected === null, "a successful snap clears the selection");
  assert(next.lastPlaced === "turbopump", "a successful snap records the placed part");
  assert(next.rejected === false, "a successful snap is not a rejection");
  assert(isAssemblyComplete(next) === false, "one placed part does not complete assembly");
}

{
  let state = createAssembly();
  state = selectPart(state, "injector");
  const next = placePart(state, "injector", "nozzle");
  assert(next.placed.injector === false, "wrong socket does not place the injector");
  assert(next.placed.nozzle === false, "wrong socket leaves the nozzle empty");
  assert(next.rejected === true, "wrong socket is rejected");
  assert(next.selected === "injector", "wrong socket keeps the part selected");
  assert(
    ASSEMBLY_WRONG_SOCKET ===
      "That part goes in the glowing outline with the same name.",
    "wrong-socket hint stays the locked sentence",
  );
}

{
  const order: AssemblyPartId[] = ["nozzle", "chamber", "turbopump", "injector"];
  let state = createAssembly();
  for (const id of order) {
    state = placePart(state, id, id);
    assert(state.placed[id] === true, `any-order placement accepts ${id}`);
  }
  assert(isAssemblyComplete(state) === true, "any order completes when all 4 are placed");
  assert(
    ASSEMBLY_SUMMARY ===
      "Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust.",
    "summary line stays the locked sentence",
  );
}

{
  let state = createAssembly();
  state = placePart(state, "chamber", "chamber");
  const again = placePart(state, "chamber", "chamber");
  assert(again === state, "placing an already placed part is ignored");
  const wrongAgain = placePart(state, "chamber", "nozzle");
  assert(wrongAgain === state, "an already placed part stays ignored on a wrong socket");
  const selected = selectPart(state, "chamber");
  assert(selected === state, "selecting an already placed part is ignored");
}

{
  let state = createAssembly();
  state = placePart(state, "turbopump", "turbopump");
  state = placePart(state, "injector", "injector");
  state = placePart(state, "chamber", "chamber");
  assert(isAssemblyComplete(state) === false, "completion waits until all 4 parts are placed");
  state = placePart(state, "nozzle", "nozzle");
  assert(isAssemblyComplete(state) === true, "completion is true only when all 4 are placed");
}

{
  let state = createAssembly();
  assert(flowLitThrough(state, "turbopump") === false, "empty assembly lights no flow");
  state = placePart(state, "nozzle", "nozzle");
  assert(
    flowLitThrough(state, "nozzle") === false,
    "a later part alone does not light the path above it",
  );
  state = placePart(state, "turbopump", "turbopump");
  assert(flowLitThrough(state, "turbopump") === true, "the first placed step lights its own path");
  assert(flowLitThrough(state, "injector") === false, "the path stops at the first missing part");
}

{
  assert(
    assemblyDropLabel("turbopump") === "Drop Turbopump Here",
    "turbopump drop label is player-facing",
  );
  assert(
    assemblyDropLabel("injector") === "Drop Injector Here",
    "injector drop label is player-facing",
  );
  assert(
    assemblyDropLabel("chamber") === "Drop Chamber Here",
    "chamber drop label is player-facing",
  );
  assert(
    assemblyDropLabel("nozzle") === "Drop Nozzle Here",
    "nozzle drop label is player-facing",
  );
  assert(
    ASSEMBLY_HINT.startsWith("Drag a part"),
    "status hint leads with drag",
  );
  assert(
    ASSEMBLY_STAGE_HINT.includes("Drag each part"),
    "stage hint tells the player to drag",
  );
}

{
  const hint = createAssemblyHint();
  assert(hint.visible === true, "the first-load drag hint starts visible");
  const dismissed = dismissAssemblyHint(hint);
  assert(dismissed.visible === false, "touching a part dismisses the drag hint");
  assert(
    dismissAssemblyHint(dismissed) === dismissed,
    "dismissing an already hidden hint is a no-op",
  );
}

{
  let tap = createAssembly();
  for (const id of ASSEMBLY_PART_IDS) {
    tap = selectPart(tap, id);
    tap = placePart(tap, tap.selected!, id);
  }
  assert(isAssemblyComplete(tap) === true, "tap-to-place completes the intro");
}

{
  let drag = createAssembly();
  const order: AssemblyPartId[] = ["nozzle", "injector", "turbopump", "chamber"];
  for (const id of order) {
    drag = placePart(drag, id, id);
  }
  assert(isAssemblyComplete(drag) === true, "drag-and-drop completes the intro");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works assembly tests passed");
