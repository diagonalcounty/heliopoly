/**
 * Motor Works RUD / Hot-Fire FX copy, callouts, and markup (#410).
 * Run: npx tsx src/arcade/motor-works/fx.test.ts
 */
import { gaugeDeltas } from "./feedback";
import {
  HOT_FIRE_FX_MS,
  RUD_BOOM_MS,
  hotFireCallouts,
  hotFireCalloutsHtml,
  hotFireFxHtml,
  rudBoomHtml,
  rudCauseFromHotFire,
  rudCauseFromPart,
  rudLingerHtml,
  rudStageBannerHtml,
  rudStageCopy,
} from "./fx";
import { createInitialState, deletePart, hotFire, playResources } from "./sim";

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
  assert(RUD_BOOM_MS >= 1600, "RUD blast lasts long enough to read as a boom");
  assert(HOT_FIRE_FX_MS >= 1200, "Hot-Fire stand burn lasts long enough to notice");
}

{
  assert(
    rudStageCopy(rudCauseFromPart("combustion chamber")) ===
      "The combustion chamber blew up.",
    "required-part RUD names the blown part",
  );
  assert(
    rudStageCopy(rudCauseFromHotFire()) ===
      "The motor blew up on the stand.",
    "Hot-Fire RUD says the motor blew up on the stand",
  );
  assert(
    rudStageCopy(null).includes("blew up"),
    "fallback RUD copy still says the motor blew up",
  );
}

{
  const boom = rudBoomHtml();
  assert(boom.includes('id="mw-rud-fx"'), "boom markup keeps the RUD FX root");
  assert(boom.includes("mw-rud-flash"), "boom includes the ignition flash");
  assert(boom.includes("mw-rud-fireball-core"), "boom includes a core fireball");
  assert(boom.includes("mw-rud-fireball-mid"), "boom includes a mid fireball");
  assert(boom.includes("mw-rud-fireball-outer"), "boom includes an outer fireball");
  assert(boom.includes("mw-rud-shock"), "boom includes a shockwave ring");
  assert(boom.includes("mw-rud-debris"), "boom includes flying debris");
  assert(boom.includes("mw-rud-sparks"), "boom includes radial sparks");
}

{
  const linger = rudLingerHtml();
  assert(linger.includes('id="mw-rud-linger"'), "linger markup has a stable id");
  assert(linger.includes("mw-rud-scorch"), "linger includes a scorch mark");
  assert(linger.includes("mw-rud-smoke"), "linger includes rising smoke");
}

{
  const banner = rudStageBannerHtml(rudCauseFromPart("injector"), true);
  assert(banner.includes('id="mw-rud-stage-banner"'), "stage banner is on the motor");
  assert(banner.includes("The injector blew up"), "stage banner names the injector");
  assert(banner.includes('id="mw-restore-stage"'), "stage banner has Restore Part");
  assert(!banner.includes("disabled"), "Restore Part is enabled when restore is allowed");
  const blocked = rudStageBannerHtml(rudCauseFromHotFire(), false);
  assert(blocked.includes("disabled"), "Restore Part disables while a factory choice is open");
}

{
  const fire = hotFireFxHtml();
  assert(fire.includes('id="mw-hotfire-fx"'), "Hot-Fire FX root is present");
  assert(fire.includes("mw-hotfire-throat"), "Hot-Fire FX includes a glowing throat");
  assert(fire.includes("mw-hotfire-plume"), "Hot-Fire FX includes an exhaust plume");
  assert(fire.includes("mw-hotfire-diamond"), "Hot-Fire FX includes Mach diamonds");
  assert(fire.includes("mw-hotfire-steam"), "Hot-Fire FX includes exhaust steam");
}

{
  const before = createInitialState();
  const after = hotFire(before);
  const lines = hotFireCallouts(before, after, gaugeDeltas(before, after));
  assert(lines[0]?.text === "Hot-Fire passed", "successful Hot-Fire always reports a pass");
  assert(
    lines.some((line) => line.text.includes("Budget")),
    "successful Hot-Fire reports the Budget change",
  );
  assert(
    lines.some((line) => line.text === "Q2 2002"),
    "successful Hot-Fire reports the new date",
  );
  const html = hotFireCalloutsHtml(lines);
  assert(html.includes('id="mw-hotfire-callouts"'), "callout markup has a stable id");
  assert(html.includes("Hot-Fire passed"), "callout markup shows the pass line");
}

{
  const before = playResources(createInitialState());
  const after = hotFire(before);
  const lines = hotFireCallouts(before, after, gaugeDeltas(before, after));
  assert(
    !lines.some((line) => line.text.includes("Thrust")),
    "Hot-Fire does not invent a Thrust change",
  );
}

{
  const blown = deletePart(createInitialState(), 14);
  assert(blown.rud === true, "removing the combustion chamber starts a RUD");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works FX tests passed");
