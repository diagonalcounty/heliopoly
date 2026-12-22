/**
 * Sound / haptics settings, mute, and safe no-op behavior (#360).
 * Run: npx tsx src/audio/audio.test.ts
 */

function fail(msg: string): never {
  throw new Error(`FAIL: ${msg}`);
}
const assert = {
  equal(a: unknown, b: unknown, msg = "") {
    if (a !== b) fail(`${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  },
  ok(v: unknown, msg = "") {
    if (!v) fail(msg || "expected truthy");
  },
  deepEqual(a: unknown, b: unknown, msg = "") {
    if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  },
  doesNotThrow(fn: () => void, msg = "") {
    try { fn(); } catch (e) { fail(`${msg} threw ${String(e)}`); }
  },
};

function setGlobal(key: string, value: unknown): void {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
function removeGlobal(key: string): void {
  Object.defineProperty(globalThis, key, { value: undefined, configurable: true, writable: true });
}

function fakeStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
  };
}

/** Minimal AudioContext fake that counts oscillators started. */
let oscStarts = 0;
class FakeAudioContext {
  state = "running";
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  createGain() {
    const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    return { gain: param, connect() {} };
  }
  createOscillator() {
    const f = { setValueAtTime() {}, linearRampToValueAtTime() {} };
    return { type: "sine", frequency: f, connect() {}, start() { oscStarts++; }, stop() {} };
  }
  createBuffer(_c: number, len: number) {
    return { getChannelData: () => new Float32Array(len) };
  }
  createBufferSource() {
    return { buffer: null, connect() {}, start() { oscStarts++; } };
  }
  resume() { return Promise.resolve(); }
}

async function main() {
  // Storage must exist before modules load: settings read it at import time.
  const store = fakeStorage();
  setGlobal("localStorage", store);
  const vibrations: Array<number | number[]> = [];
  setGlobal("navigator", { vibrate: (p: number | number[]) => (vibrations.push(p), true) });
  setGlobal("AudioContext", FakeAudioContext);

  const settings = await import("./settings");
  const sfx = await import("./sfx");
  const hap = await import("./haptics");
  const idx = await import("./index");

  // --- defaults ---
  assert.equal(settings.isSoundOn(), true, "sound defaults on");
  assert.equal(settings.isHapticsOn(), true, "haptics defaults on");
  assert.equal(settings.SOUND_KEY, "heliopoly-sound");
  assert.equal(settings.HAPTICS_KEY, "heliopoly-haptics");

  // --- persistence round-trip ---
  settings.setSoundOn(false);
  settings.setHapticsOn(false);
  assert.equal(store.data.get("heliopoly-sound"), "off");
  assert.equal(store.data.get("heliopoly-haptics"), "off");
  settings.reloadSettings();
  assert.equal(settings.isSoundOn(), false);
  assert.equal(settings.isHapticsOn(), false);
  settings.setSoundOn(true);
  settings.setHapticsOn(true);
  assert.equal(store.data.get("heliopoly-sound"), "on");
  assert.equal(store.data.get("heliopoly-haptics"), "on");
  settings.reloadSettings();
  assert.equal(settings.isSoundOn(), true);
  assert.equal(settings.isHapticsOn(), true);

  // --- reloadSettings re-reads externally changed values ---
  store.data.set("heliopoly-sound", "off");
  assert.equal(settings.isSoundOn(), true, "no change until reload");
  settings.reloadSettings();
  assert.equal(settings.isSoundOn(), false);
  assert.equal(settings.isHapticsOn(), true, "independent keys");
  store.data.set("heliopoly-sound", "garbage");
  settings.reloadSettings();
  assert.equal(settings.isSoundOn(), true, "unknown value falls back to on");
  store.data.clear();
  settings.reloadSettings();

  // --- sound plays when on and unlocked ---
  sfx.resetAudioForTests();
  sfx.playSfx("uiTap");
  assert.equal(oscStarts, 0, "locked audio is silent before a gesture");
  assert.equal(sfx.isAudioUnlocked(), false);
  sfx.unlockAudio();
  assert.equal(sfx.isAudioUnlocked(), true);
  sfx.playSfx("claim");
  assert.ok(oscStarts >= 3, "claim starts oscillators");
  const before = oscStarts;
  sfx.playSfx("diceRoll"); // includes noise source
  assert.ok(oscStarts > before);

  // --- mute blocks SFX ---
  settings.setSoundOn(false);
  const muted = oscStarts;
  for (const n of ["claim", "diceRoll", "gameWin", "uiTap"] as const) sfx.playSfx(n);
  assert.equal(oscStarts, muted, "muted SFX start nothing");
  settings.setSoundOn(true);
  sfx.playSfx("uiTap");
  assert.ok(oscStarts > muted, "unmuting restores SFX");

  // --- haptics on / mute ---
  hap.haptic("tap");
  assert.deepEqual(vibrations, [8]);
  hap.haptic("claim");
  assert.deepEqual(vibrations[1], [14, 30, 14]);
  settings.setHapticsOn(false);
  hap.haptic("win");
  assert.equal(vibrations.length, 2, "muted haptics do not vibrate");
  settings.setHapticsOn(true);

  // --- cue: sound and haptic share separate switches ---
  vibrations.length = 0;
  const s0 = oscStarts;
  idx.cue("hop", "hop");
  assert.ok(oscStarts > s0);
  assert.deepEqual(vibrations, [10]);
  settings.setSoundOn(false);
  const s1 = oscStarts;
  idx.cue("hop", "hop");
  assert.equal(oscStarts, s1, "sound muted, cue silent");
  assert.equal(vibrations.length, 2, "haptics still on");
  settings.setSoundOn(true);
  idx.cue("hop"); // no haptic arg
  assert.equal(vibrations.length, 2);

  // --- no-op: AudioContext missing ---
  sfx.resetAudioForTests();
  removeGlobal("AudioContext");
  removeGlobal("webkitAudioContext");
  sfx.unlockAudio();
  assert.equal(sfx.isAudioUnlocked(), false, "no context, not unlocked");
  assert.doesNotThrow(() => sfx.playSfx("claim"));

  // --- no-op: AudioContext constructor throws ---
  sfx.resetAudioForTests();
  setGlobal("AudioContext", class { constructor() { throw new Error("boom"); } });
  assert.doesNotThrow(() => { sfx.unlockAudio(); sfx.playSfx("claim"); });

  // --- no-op: context methods throw mid-play ---
  sfx.resetAudioForTests();
  setGlobal("AudioContext", class extends FakeAudioContext {
    createOscillator(): never { throw new Error("osc"); }
  });
  assert.doesNotThrow(() => { sfx.unlockAudio(); sfx.playSfx("claim"); });
  sfx.resetAudioForTests();
  setGlobal("AudioContext", FakeAudioContext);

  // --- installAudioUnlock wires gesture listeners and unlocks ---
  const listeners = new Map<string, () => void>();
  const target = { addEventListener: (ev: string, fn: () => void) => void listeners.set(ev, fn) } as unknown as EventTarget;
  sfx.resetAudioForTests();
  sfx.installAudioUnlock(target);
  assert.deepEqual([...listeners.keys()].sort(), ["keydown", "pointerdown", "touchend"]);
  listeners.get("pointerdown")!();
  assert.equal(sfx.isAudioUnlocked(), true);
  assert.doesNotThrow(() => sfx.installAudioUnlock({} as EventTarget));

  // --- no-op: navigator.vibrate missing / navigator missing / vibrate throws ---
  setGlobal("navigator", {});
  assert.doesNotThrow(() => hap.haptic("tap"));
  removeGlobal("navigator");
  assert.doesNotThrow(() => hap.haptic("tap"));
  setGlobal("navigator", { vibrate: () => { throw new Error("nope"); } });
  assert.doesNotThrow(() => hap.haptic("tap"));
  assert.doesNotThrow(() => idx.cue("claim", "claim"));

  // --- no-op: localStorage missing ---
  removeGlobal("localStorage");
  assert.doesNotThrow(() => {
    settings.setSoundOn(false);
    settings.setHapticsOn(false);
    settings.reloadSettings();
  });
  assert.equal(settings.isSoundOn(), true, "reload with no storage falls back to on");
  assert.equal(settings.isHapticsOn(), true);
  settings.setSoundOn(false);
  assert.equal(settings.isSoundOn(), false, "in-memory state still works without storage");

  // --- no-op: localStorage throws on access / read / write ---
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() { throw new Error("SecurityError"); },
  });
  assert.doesNotThrow(() => {
    settings.setSoundOn(true);
    settings.setHapticsOn(false);
    settings.reloadSettings();
  });
  setGlobal("localStorage", {
    getItem() { throw new Error("read"); },
    setItem() { throw new Error("write"); },
  });
  assert.doesNotThrow(() => {
    settings.setSoundOn(false);
    settings.reloadSettings();
  });
  assert.equal(settings.isSoundOn(), true);

  console.log("audio tests passed");
}

// Rejection fails the tsx process with a non-zero exit code.
void main();
