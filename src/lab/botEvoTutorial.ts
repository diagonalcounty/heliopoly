/**
 * Wordless visual tutorial beats for Bot Evolution stage cards (#358).
 * Pure HTML builders; motion lives in src/style.css and is gated on
 * prefers-reduced-motion (base styles are each beat's final frame).
 */
import {
  SHELL_FILL,
  connectorKind,
  eggTokenSvg,
  type BotStage,
  type PieceId,
} from "./botEvolution";
import { botFaceSvg, type BotFacePaint } from "./botevoFaces";

export const CONNECT_DEMO_LABEL =
  "Two sad bots look at each other, slide together, connect, and smile.";

export function boardGrowLabel(n: BotStage): string {
  return `The board grows to ${n} columns wide.`;
}

export function joinRowLabel(n: BotStage): string {
  return `${n} joined bots become one bigger bot.`;
}

let seq = 0;

function bot(piece: PieceId, paint: BotFacePaint): string {
  seq += 1;
  const fill = SHELL_FILL[connectorKind(piece)];
  return (
    `<span class="botevo-tut-shell">${eggTokenSvg(piece)}</span>` +
    `<span class="botevo-tut-face">${botFaceSvg(fill, paint, `tut${seq}`)}</span>`
  );
}

function layer(cls: string, piece: PieceId, paint: BotFacePaint): string {
  seq += 1;
  const fill = SHELL_FILL[connectorKind(piece)];
  return `<span class="botevo-tut-face ${cls}">${botFaceSvg(fill, paint, `tut${seq}`)}</span>`;
}

function demoBot(side: "l" | "r"): string {
  const look = side === "l" ? "e" : "w";
  return (
    `<span class="botevo-tut-bot is-${side}">` +
    `<span class="botevo-tut-shell">${eggTokenSvg("dash")}</span>` +
    layer("f-sad", "dash", { look: "c", mouth: "frown", blink: false }) +
    layer("f-hope", "dash", { look, mouth: "hope", blink: false }) +
    layer("f-glad", "dash", { look: "c", mouth: "smile", blink: false }) +
    `</span>`
  );
}

/** Beat 1: frown apart, eyes turn, slide + snap + smile, ghost tap. */
export function connectDemoHtml(): string {
  return (
    `<div class="botevo-tut botevo-tut-connect" role="img" aria-label="${CONNECT_DEMO_LABEL}">` +
    `<div class="botevo-tut-stage" aria-hidden="true">` +
    `<span class="botevo-tut-glow"></span>` +
    `<span class="botevo-tut-col"></span>` +
    demoBot("l") +
    demoBot("r") +
    `<svg class="botevo-tut-hand" viewBox="0 0 40 48" aria-hidden="true">` +
    `<circle class="botevo-tut-ring" cx="20" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2.5"/>` +
    `<rect x="14" y="12" width="12" height="30" rx="6" fill="#fff" stroke="#1a1410" stroke-width="2"/>` +
    `</svg>` +
    `</div></div>`
  );
}

/** Beat 2: mini board grows 3 → n columns; bots stay the same size. */
export function boardGrowHtml(n: BotStage): string {
  let cols = "";
  for (let i = 0; i < n; i++) {
    const isNew = i >= 3;
    const cls = isNew ? ` is-new${i === n - 1 ? " is-latest" : ""}` : "";
    const style = isNew ? ` style="--i:${i - 3}"` : "";
    const piece: PieceId = i === 1 ? "plus" : "dash";
    cols +=
      `<span class="botevo-tut-bcol${cls}"${style}>` +
      `<span class="botevo-tut-mini">${bot(piece, { look: "c", mouth: "smile", blink: false })}</span>` +
      `</span>`;
  }
  return (
    `<div class="botevo-tut botevo-tut-board" role="img" aria-label="${boardGrowLabel(n)}">` +
    `<div class="botevo-tut-boardrow" aria-hidden="true" style="--extra:${n - 3}">${cols}</div></div>`
  );
}

/** Beat 3: n joined bots → one bigger bot, one extra bot per stage. */
export function joinRowHtml(n: BotStage): string {
  let row = "";
  for (let i = 0; i < n; i++) {
    const extra = i >= 3 ? " is-extra" : "";
    row +=
      `<span class="botevo-tut-mini botevo-tut-pop${extra}" style="--i:${i}">` +
      bot("dash", { look: "c", mouth: "smile", blink: false }) +
      `</span>`;
  }
  return (
    `<div class="botevo-tut botevo-tut-join" role="img" aria-label="${joinRowLabel(n)}">` +
    `<div class="botevo-tut-joinrow" aria-hidden="true">` +
    `<span class="botevo-tut-chain" style="--n:${n}">${row}</span>` +
    `<span class="botevo-tut-arrow">&rarr;</span>` +
    `<span class="botevo-tut-big" style="--n:${n}">${bot("plus", { look: "c", mouth: "smile", blink: false })}</span>` +
    `</div></div>`
  );
}
