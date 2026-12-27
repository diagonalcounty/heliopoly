/**
 * Motor Works test-stand FX (#410).
 * Pure copy, timings, and markup helpers. No AudioContext, no sim mutation.
 * ui.ts mounts the markup on the motor cutaway and owns the timers.
 */
import { signedDeltaLabel, type GaugeDeltas } from "./feedback";
import { formatQuarter, type MotorWorksState } from "./sim";

/** Multi-stage RUD blast on the cutaway before the linger smoke remains. */
export const RUD_BOOM_MS = 1800;

/** Successful Hot-Fire plume, rumble, and motor-side callouts. */
export const HOT_FIRE_FX_MS = 1600;

export const RUD_STAGE_KICKER = "RUD";

export type RudCause =
  | { kind: "part"; name: string }
  | { kind: "hotFire" };

export interface HotFireCallout {
  text: string;
  ariaLabel: string;
  tone: "pass" | "gain" | "loss";
}

/** Stage banner copy: which required part blew, or a Hot-Fire stand failure. */
export function rudStageCopy(cause: RudCause | null): string {
  if (cause?.kind === "part") {
    return `The ${cause.name} blew up.`;
  }
  return "The motor blew up on the stand.";
}

export function rudCauseFromPart(name: string): RudCause {
  return { kind: "part", name };
}

export function rudCauseFromHotFire(): RudCause {
  return { kind: "hotFire" };
}

function pushDelta(
  out: HotFireCallout[],
  delta: number,
  label: string,
): void {
  if (delta === 0) return;
  const text = signedDeltaLabel(delta, label);
  out.push({
    text,
    ariaLabel: text,
    tone: delta > 0 ? "gain" : "loss",
  });
}

/**
 * Motor-side Hot-Fire result lines. Always includes a pass line so the
 * player can see the stand actually fired, then any real gauge/budget change.
 */
export function hotFireCallouts(
  before: MotorWorksState,
  after: MotorWorksState,
  deltas: GaugeDeltas,
): HotFireCallout[] {
  const lines: HotFireCallout[] = [
    {
      text: "Hot-Fire passed",
      ariaLabel: "Hot-Fire passed",
      tone: "pass",
    },
  ];
  pushDelta(lines, deltas.thrust, "Thrust");
  pushDelta(lines, deltas.flow, "Flow");
  pushDelta(lines, deltas.reliability, "Reliability");
  pushDelta(lines, deltas.build, "Build");
  pushDelta(lines, deltas.budget, "Budget");
  if (after.era !== before.era) {
    lines.push({
      text: "Engine qualified",
      ariaLabel: "Engine qualified",
      tone: "pass",
    });
  } else if (after.quarterIndex !== before.quarterIndex) {
    const date = formatQuarter(after.quarterIndex);
    lines.push({
      text: date,
      ariaLabel: `Date ${date}`,
      tone: "pass",
    });
  }
  return lines;
}

const SPARK_RAYS: Array<[number, number, number, number]> = [
  [50, 48, 36, 18],
  [50, 48, 66, 14],
  [50, 48, 82, 34],
  [50, 48, 86, 56],
  [50, 48, 72, 80],
  [50, 48, 28, 78],
  [50, 48, 14, 54],
  [50, 48, 18, 28],
  [50, 48, 50, 12],
  [50, 48, 58, 88],
];

const SPARK_DOTS: Array<[number, number, number]> = [
  [34, 26, 1.2],
  [70, 20, 1],
  [80, 48, 1.3],
  [64, 74, 1.1],
  [28, 68, 0.9],
  [20, 38, 1],
  [52, 16, 0.8],
  [44, 82, 1],
];

const DEBRIS: Array<{ x: number; y: number; dx: number; dy: number; r: number }> = [
  { x: 48, y: 46, dx: -22, dy: -18, r: 2.4 },
  { x: 52, y: 50, dx: 24, dy: -14, r: 1.8 },
  { x: 50, y: 52, dx: 18, dy: 20, r: 2.1 },
  { x: 47, y: 49, dx: -20, dy: 16, r: 1.6 },
  { x: 53, y: 47, dx: 8, dy: -26, r: 1.4 },
  { x: 49, y: 54, dx: -6, dy: 24, r: 1.7 },
];

/** Blast overlay: flash, layered fireball, shockwave, debris, sparks. */
export function rudBoomHtml(): string {
  const rays = SPARK_RAYS.map(
    ([x1, y1, x2, y2]) => `<path d="M${x1} ${y1} L${x2} ${y2}"/>`,
  ).join("");
  const dots = SPARK_DOTS.map(
    ([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`,
  ).join("");
  const debris = DEBRIS.map(
    (bit, i) =>
      `<span class="mw-rud-debris" style="--dx:${bit.dx}%;--dy:${bit.dy}%;--r:${bit.r}%;--d:${i * 40}ms;left:${bit.x}%;top:${bit.y}%"></span>`,
  ).join("");
  return `<div class="mw-rud-fx" id="mw-rud-fx" aria-hidden="true">
      <div class="mw-rud-flash"></div>
      <div class="mw-rud-fireball mw-rud-fireball-core"></div>
      <div class="mw-rud-fireball mw-rud-fireball-mid"></div>
      <div class="mw-rud-fireball mw-rud-fireball-outer"></div>
      <div class="mw-rud-shock"></div>
      <div class="mw-rud-shock mw-rud-shock-late"></div>
      ${debris}
      <svg class="mw-rud-sparks" viewBox="0 0 100 100" preserveAspectRatio="none">
        <g fill="none" stroke="#ffe7a8" stroke-width="0.7">${rays}</g>
        <g fill="#ffb347">${dots}</g>
      </svg>
    </div>`;
}

/** Scorch + smoke that stay on the broken motor until Restore Part. */
export function rudLingerHtml(): string {
  return `<div class="mw-rud-linger" id="mw-rud-linger" aria-hidden="true">
      <div class="mw-rud-scorch"></div>
      <div class="mw-rud-smoke mw-rud-smoke-a"></div>
      <div class="mw-rud-smoke mw-rud-smoke-b"></div>
      <div class="mw-rud-smoke mw-rud-smoke-c"></div>
    </div>`;
}

export function rudStageBannerHtml(cause: RudCause | null, canRestore: boolean): string {
  const copy = rudStageCopy(cause);
  return `<div class="mw-rud-stage-banner" id="mw-rud-stage-banner" role="status">
      <p class="mw-rud-stage-kicker">${RUD_STAGE_KICKER}</p>
      <p class="mw-rud-stage-copy">${copy}</p>
      <button type="button" class="mw-primary mw-restore-stage" id="mw-restore-stage" ${
        canRestore ? "" : "disabled"
      }>Restore Part</button>
    </div>`;
}

export function hotFireFxHtml(): string {
  return `<div class="mw-hotfire-fx" id="mw-hotfire-fx" aria-hidden="true">
      <div class="mw-hotfire-throat"></div>
      <div class="mw-hotfire-plume"></div>
      <div class="mw-hotfire-diamond mw-hotfire-diamond-a"></div>
      <div class="mw-hotfire-diamond mw-hotfire-diamond-b"></div>
      <div class="mw-hotfire-diamond mw-hotfire-diamond-c"></div>
      <div class="mw-hotfire-steam mw-hotfire-steam-a"></div>
      <div class="mw-hotfire-steam mw-hotfire-steam-b"></div>
    </div>`;
}

export function hotFireCalloutsHtml(lines: HotFireCallout[]): string {
  if (lines.length === 0) return "";
  const items = lines
    .map(
      (line) =>
        `<span class="mw-hotfire-callout is-${line.tone}" aria-label="${line.ariaLabel}">${line.text}</span>`,
    )
    .join("");
  return `<div class="mw-hotfire-callouts" id="mw-hotfire-callouts" role="status">${items}</div>`;
}
