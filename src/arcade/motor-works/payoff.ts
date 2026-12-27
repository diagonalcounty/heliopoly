/**
 * Motor Works visual payoff helpers (#415).
 * Pure labels and stage routing. Animation markup lives in ui.ts.
 */
import type { ActionCardId } from "./sim";

export type PayoffKind = ActionCardId | "spareYank";
export type PayoffStage = "cutaway" | "factory";

export const PAYOFF_MS = 900;
export const LIGHTER_CALLOUT = "Lighter!";
export const KABOOM_CALLOUT = "Kaboom!";

export function kaboomLogLabel(count: number): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return `Kabooms: ${n}`;
}

export function cardPayoffKind(card: ActionCardId): PayoffKind {
  return card;
}

export function payoffStage(kind: PayoffKind): PayoffStage {
  if (kind === "factory" || kind === "accelerate" || kind === "automate") {
    return "factory";
  }
  return "cutaway";
}

export function payoffCueLabel(kind: PayoffKind): string {
  switch (kind) {
    case "resources":
      return "Crew rolling a part in";
    case "question":
      return "Checking if we need this";
    case "simplify":
      return "Cutting the extra steps";
    case "spareYank":
      return LIGHTER_CALLOUT;
    case "factory":
      return "Unjamming the line";
    case "accelerate":
      return "Full throttle down the line";
    case "automate":
      return "Robots snapping in";
  }
}

export function spareYankStatus(partName: string): string {
  return `${LIGHTER_CALLOUT} The ${partName} is in the scrap bin.`;
}

export function requiredKaboomStatus(partName: string): string {
  return `${KABOOM_CALLOUT} The ${partName} had to stay. Restore Part and try again.`;
}

export function hotFireKaboomStatus(): string {
  return `${KABOOM_CALLOUT} The motor blew on the stand. Restore Part and fire again.`;
}

export interface SpareYankPose {
  partId: number;
  x: number;
  y: number;
}

/** Patent-art overlay for a card move or a spare-part yank. */
export function payoffMarkup(
  kind: PayoffKind,
  yank?: SpareYankPose | null,
): string {
  if (kind === "resources") {
    return `<div class="mw-payoff mw-payoff-crew" id="mw-payoff" data-payoff="resources" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        <g class="mw-payoff-crew-figure" fill="none" stroke="#d7e4ff" stroke-width="1.1">
          <circle cx="18" cy="62" r="3.2" fill="#1a2744"/>
          <path d="M18 65.4 V78"/>
          <path d="M18 70 L12 74"/>
          <path d="M18 70 L24 73"/>
          <path d="M18 78 L14 88"/>
          <path d="M18 78 L23 88"/>
        </g>
        <g class="mw-payoff-crate">
          <rect x="28" y="70" width="12" height="9" rx="0.6" fill="#c9a227" stroke="#ffe7a8" stroke-width="0.7"/>
          <path d="M28 74.5 H40" stroke="#1a1404" stroke-width="0.5"/>
        </g>
      </svg>
    </div>`;
  }
  if (kind === "question") {
    return `<div class="mw-payoff mw-payoff-question" id="mw-payoff" data-payoff="question" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <g fill="none" stroke="#6ec8ff" stroke-width="1.2">
          <circle class="mw-payoff-caliper" cx="50" cy="46" r="22"/>
          <path d="M28 46 H18"/>
          <path d="M72 46 H82"/>
          <path d="M50 24 V14"/>
          <path d="M50 68 V78"/>
        </g>
        <text x="50" y="50" text-anchor="middle" fill="#ffe7a8" font-size="11" font-family="ui-monospace, monospace">?</text>
      </svg>
    </div>`;
  }
  if (kind === "simplify") {
    return `<div class="mw-payoff mw-payoff-snip" id="mw-payoff" data-payoff="simplify" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path class="mw-payoff-extra" d="M22 38 H78" fill="none" stroke="#ffc857" stroke-width="0.8" stroke-dasharray="2 2"/>
        <path class="mw-payoff-extra" d="M26 58 H74" fill="none" stroke="#ffc857" stroke-width="0.8" stroke-dasharray="2 2"/>
        <g class="mw-payoff-shears" fill="none" stroke="#e8eefc" stroke-width="1.1">
          <circle cx="46" cy="48" r="2.2"/>
          <path d="M48 47 L62 36"/>
          <path d="M48 49 L62 60"/>
        </g>
      </svg>
    </div>`;
  }
  if (kind === "spareYank" && yank) {
    return `<div class="mw-payoff mw-payoff-yank" id="mw-payoff" data-payoff="spareYank" aria-hidden="true">
      <span class="mw-yank-part" style="left:${yank.x}%;top:${yank.y}%">${yank.partId}</span>
    </div>`;
  }
  if (kind === "factory") {
    return `<div class="mw-payoff mw-payoff-unjam" id="mw-payoff" data-payoff="factory" aria-hidden="true">
      <span class="mw-jam-block"></span>
      <svg class="mw-unjam-tool" viewBox="0 0 40 16" aria-hidden="true">
        <path d="M4 8 H28" stroke="#d7e4ff" stroke-width="1.6"/>
        <path d="M28 4 L36 8 L28 12 Z" fill="#ffc857"/>
      </svg>
    </div>`;
  }
  if (kind === "accelerate") {
    return `<div class="mw-payoff mw-payoff-throttle" id="mw-payoff" data-payoff="accelerate" aria-hidden="true">
      <i></i><i></i><i></i><i></i>
    </div>`;
  }
  if (kind === "automate") {
    return `<div class="mw-payoff mw-payoff-robots" id="mw-payoff" data-payoff="automate" aria-hidden="true">
      <svg viewBox="0 0 100 28" preserveAspectRatio="none">
        <g class="mw-robot-arm mw-robot-arm-a" fill="none" stroke="#6ec8ff" stroke-width="1.4">
          <path d="M8 4 V14 H22"/>
          <rect x="20" y="11" width="6" height="6" fill="#1a2744"/>
        </g>
        <g class="mw-robot-arm mw-robot-arm-b" fill="none" stroke="#6ec8ff" stroke-width="1.4">
          <path d="M92 4 V14 H78"/>
          <rect x="74" y="11" width="6" height="6" fill="#1a2744"/>
        </g>
      </svg>
    </div>`;
  }
  return "";
}
