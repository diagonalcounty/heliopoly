/**
 * Motor Works synthesized cues (#392).
 * Routes mute through src/audio/settings and haptics through src/audio/haptics.
 * Owns a local AudioContext so exit can close it without touching other games.
 */
import { haptic, type HapticName } from "../../audio/haptics";
import { isSoundOn } from "../../audio/settings";
import { unlockAudio } from "../../audio/sfx";

export type MotorCue = "hotFire" | "partDelete" | "qualify" | "rud";
export type MotorHaptic = "partDelete" | "hotFire" | "qualify";

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let unlocked = false;
let unlockAbort: AbortController | null = null;

const HAPTIC_FOR: Record<MotorHaptic, HapticName> = {
  partDelete: "tap",
  hotFire: "clash",
  qualify: "win",
};

function reducedMotion(): boolean {
  try {
    return !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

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
    master.gain.value = 0.45;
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

/** Create / resume the Motor Works context. Call only from a user gesture. */
export function unlockMotorAudio(): void {
  unlocked = true;
  unlockAudio();
  const c = ensureCtx();
  if (c) resume(c);
}

export function installMotorAudioUnlock(target: EventTarget): void {
  unlockAbort?.abort();
  unlockAbort = new AbortController();
  const { signal } = unlockAbort;
  const handler = () => unlockMotorAudio();
  for (const ev of ["pointerdown", "keydown", "touchend"]) {
    target.addEventListener(ev, handler, { passive: true, signal } as AddEventListenerOptions);
  }
}

export function isMotorAudioUnlocked(): boolean {
  return unlocked && ctx !== null;
}

function noiseBuffer(c: Ctx, dur: number): AudioBuffer {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(
  c: Ctx,
  dest: GainNode,
  opts: {
    at: number;
    freq: number;
    dur: number;
    type?: OscillatorType;
    gain?: number;
    to?: number;
  },
): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  const peak = opts.gain ?? 0.08;
  const s = opts.at;
  const e = s + opts.dur;
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.freq, s);
  if (opts.to) osc.frequency.linearRampToValueAtTime(opts.to, e);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(peak, s + Math.min(0.02, opts.dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, e);
  osc.connect(g);
  g.connect(dest);
  osc.start(s);
  osc.stop(e + 0.02);
}

function noise(
  c: Ctx,
  dest: GainNode,
  at: number,
  dur: number,
  gain: number,
): void {
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = noiseBuffer(c, dur);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(g);
  g.connect(dest);
  src.start(at);
}

/** Play a Motor Works cue. Silent when muted, locked, or Web Audio is missing. */
export function playMotorCue(name: MotorCue): void {
  try {
    if (!isSoundOn() || !unlocked) return;
    const c = ensureCtx();
    if (!c || !master) return;
    resume(c);
    const t0 = c.currentTime + 0.01;
    if (name === "hotFire") {
      tone(c, master, { at: t0, freq: 58, dur: 0.55, type: "sawtooth", gain: 0.07, to: 42 });
      tone(c, master, { at: t0, freq: 92, dur: 0.4, type: "triangle", gain: 0.04, to: 70 });
      noise(c, master, t0, 0.5, 0.045);
    } else if (name === "partDelete") {
      tone(c, master, { at: t0, freq: 1480, dur: 0.05, type: "square", gain: 0.035, to: 920 });
      tone(c, master, { at: t0 + 0.02, freq: 620, dur: 0.06, type: "triangle", gain: 0.04 });
      noise(c, master, t0, 0.04, 0.03);
    } else if (name === "qualify") {
      tone(c, master, { at: t0, freq: 523, dur: 0.12, gain: 0.06 });
      tone(c, master, { at: t0 + 0.1, freq: 659, dur: 0.12, gain: 0.06 });
      tone(c, master, { at: t0 + 0.2, freq: 784, dur: 0.22, gain: 0.07 });
    } else {
      tone(c, master, { at: t0, freq: 140, dur: 0.28, type: "triangle", gain: 0.09, to: 55 });
      noise(c, master, t0, 0.18, 0.05);
    }
  } catch {
    /* never throw */
  }
}

export function motorHaptic(kind: MotorHaptic): void {
  if (reducedMotion()) return;
  haptic(HAPTIC_FOR[kind]);
}

export function pauseMotorAudio(): void {
  try {
    if (ctx && ctx.state === "running") void ctx.suspend().catch(() => {});
  } catch {
    /* ignore */
  }
}

export function resumeMotorAudio(): void {
  if (!unlocked) return;
  const c = ctx;
  if (c) resume(c);
}

/** Close the local context and drop gesture listeners. Safe to call twice. */
export function teardownMotorAudio(): void {
  unlockAbort?.abort();
  unlockAbort = null;
  const c = ctx;
  ctx = null;
  master = null;
  unlocked = false;
  if (!c) return;
  try {
    void c.close().catch(() => {
      try {
        void c.suspend().catch(() => {});
      } catch {
        /* ignore */
      }
    });
  } catch {
    try {
      void c.suspend().catch(() => {});
    } catch {
      /* ignore */
    }
  }
}

/** Test hook. */
export function resetMotorAudioForTests(): void {
  teardownMotorAudio();
}
