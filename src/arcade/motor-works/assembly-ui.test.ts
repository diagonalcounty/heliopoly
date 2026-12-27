/**
 * Rocket assembly intro markup and affordances (#411).
 * Run: npx tsx src/arcade/motor-works/assembly-ui.test.ts
 */
import {
  ASSEMBLY_HINT,
  ASSEMBLY_PART_IDS,
  createAssembly,
  createAssemblyHint,
  dismissAssemblyHint,
  isAssemblyComplete,
  placePart,
  selectPart,
} from "./assembly";
import { assemblyDragHintMarkup, assemblyScreenHtml } from "./assembly-ui";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

const startHtml = assemblyScreenHtml({
  assembly: createAssembly(),
  status: ASSEMBLY_HINT,
  doneLabel: "Start Turn 1",
  hintVisible: createAssemblyHint().visible,
});

{
  assert(
    startHtml.includes('id="mw-assembly-drag-hint"'),
    "initial drag hint renders on first load",
  );
  assert(
    /mw-socket-turbopump[^"]*is-target/.test(startHtml),
    "the first-load hint brightens the matching turbopump outline",
  );
  assert(
    !/mw-socket-injector[^"]*is-target/.test(startHtml),
    "the first-load hint does not brighten unmatched outlines",
  );
  assert(
    startHtml.includes("mw-assembly-drag-hint-ghost"),
    "initial drag hint includes a ghost part cue",
  );
  assert(
    assemblyDragHintMarkup(true).includes("Turbopump"),
    "the ghost cue names the part it glides",
  );
}

{
  for (const id of ASSEMBLY_PART_IDS) {
    const label =
      id === "chamber" ? "Drop Chamber Here" : `Drop ${id[0]!.toUpperCase()}${id.slice(1)} Here`;
    assert(startHtml.includes(label), `empty ${id} socket shows ${label}`);
    assert(
      startHtml.includes(`data-socket="${id}"`),
      `empty ${id} socket stays tappable`,
    );
  }
  assert(
    (startHtml.match(/mw-assembly-grip/g) ?? []).length >= 4,
    "each unplaced part card shows a grip handle",
  );
  assert(startHtml.includes("⋮⋮"), "grip handle uses the grab-dot mark");
}

{
  const dismissed = dismissAssemblyHint(createAssemblyHint());
  const html = assemblyScreenHtml({
    assembly: createAssembly(),
    status: ASSEMBLY_HINT,
    doneLabel: "Start Turn 1",
    hintVisible: dismissed.visible,
  });
  assert(
    !html.includes('id="mw-assembly-drag-hint"'),
    "drag hint markup is gone after interaction dismisses it",
  );
  assert(
    html.includes("Drop Turbopump Here"),
    "drop zones stay visible after the hint dismisses",
  );
}

{
  let tap = createAssembly();
  for (const id of ASSEMBLY_PART_IDS) {
    tap = selectPart(tap, id);
    tap = placePart(tap, id, id);
  }
  const html = assemblyScreenHtml({
    assembly: tap,
    status: "The nozzle aims the hot gas down, and that push is thrust.",
    doneLabel: "Start Turn 1",
    hintVisible: false,
  });
  assert(isAssemblyComplete(tap) === true, "tap placement completes the intro");
  assert(html.includes('id="mw-assembly-summary"'), "tap completion shows the summary");
  assert(html.includes('id="mw-assembly-done"'), "tap completion shows Start Turn 1");
  assert(!html.includes("Drop Turbopump Here"), "placed sockets hide drop labels");
  assert(!html.includes('id="mw-assembly-drag-hint"'), "completed intro hides the drag hint");
}

{
  let drag = createAssembly();
  for (const id of ["chamber", "nozzle", "turbopump", "injector"] as const) {
    drag = placePart(drag, id, id);
  }
  const html = assemblyScreenHtml({
    assembly: drag,
    status: "The injector sprays that fuel into the chamber.",
    doneLabel: "Start Turn 1",
    hintVisible: false,
  });
  assert(isAssemblyComplete(drag) === true, "drag-and-drop placement completes the intro");
  assert(html.includes('id="mw-assembly-done"'), "drag completion shows Start Turn 1");
  assert(
    html.includes("Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust."),
    "drag completion shows the locked summary",
  );
}

{
  let selected = createAssembly();
  selected = selectPart(selected, "injector");
  const html = assemblyScreenHtml({
    assembly: selected,
    status: "Selected Injector. Tap the outline with the same name.",
    doneLabel: "Start Turn 1",
    hintVisible: false,
  });
  assert(
    /mw-socket-injector[^"]*is-target/.test(html),
    "selecting a part brightens only the matching outline",
  );
  assert(
    !/mw-socket-nozzle[^"]*is-target/.test(html),
    "selecting a part leaves unmatched outlines unhighlighted",
  );
}

{
  let snapped = createAssembly();
  snapped = placePart(snapped, "injector", "injector");
  const html = assemblyScreenHtml({
    assembly: snapped,
    status: "The injector sprays that fuel into the chamber.",
    doneLabel: "Start Turn 1",
    hintVisible: false,
  });
  assert(
    /mw-socket-injector[^"]*is-placed[^"]*is-snapped/.test(html),
    "a snapped part keeps the magnetic snap class",
  );
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works assembly UI tests passed");
