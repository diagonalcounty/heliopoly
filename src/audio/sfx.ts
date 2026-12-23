/** Tiny Web Audio synthesizer — soft, short, kid-friendly sounds; no audio files (#360). */
import { isSoundOn } from "./settings";

export type SfxName =
  | "diceRoll" | "hop" | "claim" | "duelClash" | "duelWin" | "gameWin" | "gameLoss"
  | "botDrop" | "botJoin" | "botEvolve" | "botUpgrade" | "puzzleTap" | "puzzleSolve"
  | "urpOk" | "urpBad" | "uiTap"
  | "whoosh" | "diceSettle" | "chipGain" | "chipLoss" | "monopolySting" | "rotationChime";

type Note = {
  /** start offset seconds */ at: number;
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  /** end frequency for a glide */ to?: number;
};

const MASTER = 0.5;
const DEFAULT_GAIN = 0.1;

const n = (at: number, freq: number, dur: number, extra: Partial<Note> = {}): Note => ({
  at, freq, dur, ...extra,
});

const SOUNDS: Record<SfxName, { notes: Note[]; noise?: { at: number; dur: number; gain: number } }> = {
  diceRoll: {
    notes: [n(0, 300, 0.05, { type: "triangle", gain: 0.05 }), n(0.07, 380, 0.05, { type: "triangle", gain: 0.05 }), n(0.14, 340, 0.05, { type: "triangle", gain: 0.05 })],
    noise: { at: 0, dur: 0.18, gain: 0.025 },
  },
  hop: { notes: [n(0, 420, 0.08, { to: 560, gain: 0.07 })] },
  claim: { notes: [n(0, 523, 0.12), n(0.09, 659, 0.12), n(0.18, 784, 0.22)] },
  duelClash: { notes: [n(0, 220, 0.14, { type: "triangle", to: 160 })], noise: { at: 0, dur: 0.08, gain: 0.04 } },
  duelWin: { notes: [n(0, 523, 0.1), n(0.1, 659, 0.1), n(0.2, 784, 0.18)] },
  gameWin: { notes: [n(0, 523, 0.14), n(0.14, 659, 0.14), n(0.28, 784, 0.14), n(0.42, 1047, 0.4)] },
  gameLoss: { notes: [n(0, 392, 0.2, { type: "triangle" }), n(0.2, 330, 0.2, { type: "triangle" }), n(0.4, 262, 0.35, { type: "triangle" })] },
  botDrop: { notes: [n(0, 600, 0.18, { to: 300, type: "triangle" })] },
  botJoin: { notes: [n(0, 440, 0.09), n(0.09, 587, 0.14)] },
  botEvolve: { notes: [n(0, 392, 0.1), n(0.1, 494, 0.1), n(0.2, 587, 0.1), n(0.3, 784, 0.25)] },
  // #369: fired at spark impact. Rising extrusion glide (~400 ms) then a crisp lock-in chime.
  botUpgrade: {
    notes: [
      n(0, 440, 0.38, { type: "triangle", to: 880, gain: 0.05 }),
      n(0.39, 1046, 0.16, { gain: 0.06 }),
      n(0.39, 2093, 0.04, { type: "triangle", gain: 0.025 }),
    ],
  },
  puzzleTap: { notes: [n(0, 500, 0.04, { type: "triangle", gain: 0.06 })] },
  puzzleSolve: { notes: [n(0, 523, 0.1), n(0.1, 659, 0.1), n(0.2, 784, 0.1), n(0.3, 1047, 0.3)] },
  urpOk: { notes: [n(0, 600, 0.07, { gain: 0.07 }), n(0.07, 800, 0.1, { gain: 0.07 })] },
  urpBad: { notes: [n(0, 220, 0.16, { type: "triangle", to: 170, gain: 0.08 })] },
  uiTap: { notes: [n(0, 480, 0.03, { type: "triangle", gain: 0.035 })] },
  // #376 Journey Enhanced Board cues: soft, short, synthesized.
  whoosh: { notes: [n(0, 260, 0.22, { type: "triangle", to: 420, gain: 0.022 })], noise: { at: 0, dur: 0.2, gain: 0.014 } },
  diceSettle: { notes: [n(0, 330, 0.05, { type: "triangle", gain: 0.05 }), n(0.06, 247, 0.07, { type: "triangle", gain: 0.04 })] },
  chipGain: { notes: [n(0, 784, 0.07, { gain: 0.05 }), n(0.07, 1047, 0.12, { gain: 0.05 })] },
  chipLoss: { notes: [n(0, 392, 0.09, { type: "triangle", gain: 0.05 }), n(0.09, 294, 0.14, { type: "triangle", gain: 0.05 })] },
  monopolySting: { notes: [n(0, 523, 0.08), n(0.08, 659, 0.08), n(0.16, 784, 0.08), n(0.24, 1047, 0.24, { gain: 0.09 })] },
  rotationChime: { notes: [n(0, 880, 0.3, { gain: 0.06 }), n(0.12, 1319, 0.34, { gain: 0.045 }), n(0.26, 1760, 0.4, { type: "triangle", gain: 0.03 })] },
};

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode | null = null;
let unlocked = false;

function ctor(): (new () => Ctx) | null {
  const g = globalThis as unknown as {
    AudioContext?: new () => Ctx;
    webkitAudioContext?: new () => Ctx;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function ensureCtx(): Ctx | null {
  if (ctx) return ctx;
  const C = ctor();
  if (!C) return null;
  try {
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = MASTER;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

function resume(c: Ctx): void {
  try {
    if (c.state === "suspended") void c.resume().catch(() => {});
  } catch {
    /* ignore */
  }
}

/** Create / resume the context. Only call from a user gesture. */
export function unlockAudio(): void {
  unlocked = true;
  const c = ensureCtx();
  if (c) resume(c);
}

/** Attach one-shot-ish gesture listeners that unlock audio lazily. */
export function installAudioUnlock(target: EventTarget = globalThis): void {
  if (typeof target.addEventListener !== "function") return;
  const handler = () => unlockAudio();
  for (const ev of ["pointerdown", "keydown", "touchend"]) {
    target.addEventListener(ev, handler, { passive: true } as AddEventListenerOptions);
  }
}

export function isAudioUnlocked(): boolean {
  return unlocked && ctx !== null;
}

function noiseBuffer(c: Ctx, dur: number): AudioBuffer {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Play a named sound. Silent no-op when muted, locked, or Web Audio is missing. */
export function playSfx(name: SfxName): void {
  try {
    if (!isSoundOn() || !unlocked) return;
    const c = ensureCtx();
    if (!c || !master) return;
    resume(c);
    const def = SOUNDS[name];
    const t0 = c.currentTime + 0.01;
    for (const note of def.notes) {
      const osc = c.createOscillator();
      const g = c.createGain();
      const peak = note.gain ?? DEFAULT_GAIN;
      const s = t0 + note.at;
      const e = s + note.dur;
      osc.type = note.type ?? "sine";
      osc.frequency.setValueAtTime(note.freq, s);
      if (note.to) osc.frequency.linearRampToValueAtTime(note.to, e);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(peak, s + Math.min(0.015, note.dur / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, e);
      osc.connect(g);
      g.connect(master);
      osc.start(s);
      osc.stop(e + 0.02);
    }
    if (def.noise) {
      const src = c.createBufferSource();
      const g = c.createGain();
      const s = t0 + def.noise.at;
      src.buffer = noiseBuffer(c, def.noise.dur);
      g.gain.setValueAtTime(def.noise.gain, s);
      g.gain.exponentialRampToValueAtTime(0.0001, s + def.noise.dur);
      src.connect(g);
      g.connect(master);
      src.start(s);
    }
  } catch {
    /* never throw */
  }
}

/** Test hook: drop the cached context. */
export function resetAudioForTests(): void {
  ctx = null;
  master = null;
  unlocked = false;
}
