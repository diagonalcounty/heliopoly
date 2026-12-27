/**
 * Motor Works synthesized cues (#392 / #410).
 * Routes mute through src/audio/settings and haptics through src/audio/haptics.
 * Owns a local AudioContext so exit can close it without touching other games.
 * iOS Safari / WKWebView: unlock synchronously on a real gesture, play a
 * 1-sample silent buffer, and resume suspended or interrupted contexts.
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
let silentKicked = false;
let unlockAbort: AbortController | null = null;

const HAPTIC_FOR: Record<MotorHaptic, HapticName> = {
  partDelete: "tap",
  hotFire: "clash",
  qualify: "win",
};

const UNLOCK_EVENTS = [
  "pointerdown",
  "pointerup",
  "touchstart",
  "touchend",
  "click",
  "keydown",
] as const;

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

function contextState(c: Ctx): string {
  try {
    return String(c.state);
  } catch {
    return "closed";
  }
}

function needsResume(c: Ctx): boolean {
  const state = contextState(c);
  return state === "suspended" || state === "interrupted";
}

function preferPlaybackSession(): void {
  try {
    const nav = globalThis.navigator as unknown as {
      audioSession?: { type?: string };
    };
    if (nav?.audioSession) nav.audioSession.type = "playback";
  } catch {
    /* ignore */
  }
}

function connectMaster(c: Ctx, gain: GainNode): void {
  try {
    const compressor = c.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 10;
    compressor.ratio.value = 10;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.16;
    gain.connect(compressor);
    compressor.connect(c.destination);
  } catch {
    gain.connect(c.destination);
  }
}

function ensureCtx(): Ctx | null {
  if (ctx) return ctx;
  const C = ctor();
  if (!C) return null;
  try {
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.9;
    connectMaster(ctx, master);
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

function resume(c: Ctx): void {
  try {
    if (needsResume(c) || contextState(c) !== "running") {
      void c.resume().catch(() => {});
    }
  } catch {
    /* ignore */
  }
}

/** iOS WebKit stays mute until a gesture starts a source, even after resume(). */
function playSilentUnlock(c: Ctx): void {
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
    silentKicked = true;
  } catch {
    /* ignore */
  }
}

/** Create / resume the Motor Works context. Call only from a user gesture. */
export function unlockMotorAudio(): void {
  unlocked = true;
  preferPlaybackSession();
  unlockAudio();
  const c = ensureCtx();
  if (!c) return;
  resume(c);
  playSilentUnlock(c);
}

export function installMotorAudioUnlock(target: EventTarget): void {
  unlockAbort?.abort();
  unlockAbort = new AbortController();
  const { signal } = unlockAbort;
  const handler = () => unlockMotorAudio();
  for (const ev of UNLOCK_EVENTS) {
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
  dest: AudioNode,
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
  const peak = opts.gain ?? 0.18;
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
  dest: AudioNode,
  at: number,
  dur: number,
  gain: number,
  filter?: { type: BiquadFilterType; freq: number; q?: number },
): void {
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = noiseBuffer(c, dur);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (filter) {
    try {
      const biquad = c.createBiquadFilter();
      biquad.type = filter.type;
      biquad.frequency.setValueAtTime(filter.freq, at);
      if (filter.q != null) biquad.Q.setValueAtTime(filter.q, at);
      src.connect(biquad);
      biquad.connect(g);
    } catch {
      src.connect(g);
    }
  } else {
    src.connect(g);
  }
  g.connect(dest);
  src.start(at);
}

function playRud(c: Ctx, dest: AudioNode, t0: number): void {
  tone(c, dest, { at: t0, freq: 52, dur: 0.7, type: "sine", gain: 0.55, to: 28 });
  tone(c, dest, { at: t0, freq: 90, dur: 0.42, type: "triangle", gain: 0.28, to: 40 });
  noise(c, dest, t0, 0.38, 0.42, { type: "lowpass", freq: 900, q: 0.7 });
  noise(c, dest, t0 + 0.08, 0.55, 0.22, { type: "bandpass", freq: 1800, q: 0.8 });
  noise(c, dest, t0 + 0.18, 0.7, 0.16, { type: "highpass", freq: 2400 });
  tone(c, dest, { at: t0 + 0.12, freq: 220, dur: 0.18, type: "square", gain: 0.08, to: 70 });
}

function playHotFire(c: Ctx, dest: AudioNode, t0: number): void {
  tone(c, dest, { at: t0, freq: 180, dur: 0.06, type: "square", gain: 0.16, to: 90 });
  noise(c, dest, t0, 0.08, 0.2, { type: "highpass", freq: 1200 });
  tone(c, dest, { at: t0 + 0.04, freq: 48, dur: 1.15, type: "sawtooth", gain: 0.22, to: 36 });
  tone(c, dest, { at: t0 + 0.04, freq: 72, dur: 1.05, type: "triangle", gain: 0.12, to: 50 });
  noise(c, dest, t0 + 0.05, 1.2, 0.28, { type: "bandpass", freq: 700, q: 0.6 });
  noise(c, dest, t0 + 0.05, 1.15, 0.16, { type: "lowpass", freq: 280 });
}

function playPartSnap(c: Ctx, dest: AudioNode, t0: number): void {
  tone(c, dest, { at: t0, freq: 1680, dur: 0.035, type: "square", gain: 0.14, to: 980 });
  tone(c, dest, { at: t0 + 0.018, freq: 420, dur: 0.07, type: "triangle", gain: 0.16, to: 180 });
  noise(c, dest, t0, 0.045, 0.12, { type: "bandpass", freq: 2200, q: 1.1 });
}

/** Play a Motor Works cue. Silent when muted, locked, or Web Audio is missing. */
export function playMotorCue(name: MotorCue): void {
  try {
    if (!isSoundOn() || !unlocked) return;
    const c = ensureCtx();
    if (!c || !master) return;
    resume(c);
    if (needsResume(c) || !silentKicked) playSilentUnlock(c);
    const t0 = c.currentTime + 0.01;
    if (name === "hotFire") {
      playHotFire(c, master, t0);
    } else if (name === "partDelete") {
      playPartSnap(c, master, t0);
    } else if (name === "qualify") {
      tone(c, master, { at: t0, freq: 523, dur: 0.12, gain: 0.16 });
      tone(c, master, { at: t0 + 0.1, freq: 659, dur: 0.12, gain: 0.16 });
      tone(c, master, { at: t0 + 0.2, freq: 784, dur: 0.22, gain: 0.18 });
    } else {
      playRud(c, master, t0);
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
  if (!c) return;
  resume(c);
  playSilentUnlock(c);
}

/** Close the local context and drop gesture listeners. Safe to call twice. */
export function teardownMotorAudio(): void {
  unlockAbort?.abort();
  unlockAbort = null;
  const c = ctx;
  ctx = null;
  master = null;
  unlocked = false;
  silentKicked = false;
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

/** Test hook: current context state, or null when no context exists. */
export function motorAudioContextStateForTests(): string | null {
  return ctx ? contextState(ctx) : null;
}

/** Test hook: force a WebKit-style interrupted state. */
export function interruptMotorAudioForTests(): void {
  if (!ctx) return;
  try {
    (ctx as unknown as { state: string }).state = "interrupted";
  } catch {
    /* ignore */
  }
}
