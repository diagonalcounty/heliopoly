/**
 * Motor Works cue routing (#392) and iOS unlock/resume (#410).
 * Run: npx tsx src/arcade/motor-works/cues.test.ts
 */
export {};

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
  doesNotThrow(fn: () => void, msg = "") {
    try {
      fn();
    } catch (e) {
      fail(`${msg} threw ${String(e)}`);
    }
  },
};

function setGlobal(key: string, value: unknown): void {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

let oscStarts = 0;
let silentStarts = 0;
let resumeCalls = 0;
let closed = 0;
let suspended = 0;
let compressors = 0;
class FakeAudioContext {
  state = "running";
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  createGain() {
    const param = {
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    };
    return { gain: param, connect() {} };
  }
  createOscillator() {
    const f = { setValueAtTime() {}, linearRampToValueAtTime() {} };
    return {
      type: "sine",
      frequency: f,
      connect() {},
      start() {
        oscStarts++;
      },
      stop() {},
    };
  }
  createBuffer(_c: number, len: number) {
    return {
      length: len,
      getChannelData: () => new Float32Array(len),
    };
  }
  createBufferSource() {
    let buffer: { length?: number } | null = null;
    return {
      get buffer() {
        return buffer;
      },
      set buffer(value: { length?: number } | null) {
        buffer = value;
      },
      connect() {},
      start() {
        oscStarts++;
        if ((buffer?.length ?? 0) <= 1) silentStarts++;
      },
    };
  }
  createBiquadFilter() {
    return {
      type: "lowpass",
      frequency: { setValueAtTime() {} },
      Q: { setValueAtTime() {} },
      connect() {},
    };
  }
  createDynamicsCompressor() {
    compressors++;
    return {
      threshold: { value: 0 },
      knee: { value: 0 },
      ratio: { value: 0 },
      attack: { value: 0 },
      release: { value: 0 },
      connect() {},
    };
  }
  resume() {
    resumeCalls++;
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    suspended++;
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    closed++;
    this.state = "closed";
    return Promise.resolve();
  }
}

async function main() {
  const store = {
    data: new Map<string, string>(),
    getItem(k: string) {
      return this.data.has(k) ? this.data.get(k)! : null;
    },
    setItem(k: string, v: string) {
      this.data.set(k, String(v));
    },
  };
  setGlobal("localStorage", store);
  const vibrations: Array<number | number[]> = [];
  setGlobal("navigator", {
    vibrate: (p: number | number[]) => (vibrations.push(p), true),
    audioSession: { type: "auto" },
  });
  setGlobal("AudioContext", FakeAudioContext);
  setGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

  const settings = await import("../../audio/settings");
  const cues = await import("./cues");

  cues.playMotorCue("hotFire");
  assert.equal(oscStarts, 0, "locked Motor Works audio is silent before a gesture");

  const listeners = new Map<string, EventListener>();
  const target = {
    addEventListener: (ev: string, fn: EventListener) => void listeners.set(ev, fn),
  } as unknown as EventTarget;
  cues.installMotorAudioUnlock(target);
  for (const ev of ["pointerdown", "touchstart", "click", "touchend", "pointerup", "keydown"]) {
    assert.ok(listeners.has(ev), `unlock listens for ${ev}`);
  }

  cues.unlockMotorAudio();
  assert.ok(cues.isMotorAudioUnlocked(), "unlock starts the local context");
  assert.ok(silentStarts >= 1, "unlock plays a 1-sample silent iOS buffer");
  assert.ok(compressors >= 1, "unlock wires a master compressor");
  assert.equal(
    (globalThis.navigator as unknown as { audioSession: { type: string } }).audioSession.type,
    "playback",
    "unlock asks iOS for a playback audio session",
  );

  cues.playMotorCue("hotFire");
  assert.ok(oscStarts > 0, "hot-fire rumble starts oscillators");
  const afterFire = oscStarts;
  cues.playMotorCue("partDelete");
  cues.playMotorCue("qualify");
  cues.playMotorCue("rud");
  assert.ok(oscStarts > afterFire, "delete, qualify, and RUD cues also synthesize");

  settings.setSoundOn(false);
  const muted = oscStarts;
  cues.playMotorCue("hotFire");
  cues.playMotorCue("partDelete");
  cues.playMotorCue("qualify");
  cues.playMotorCue("rud");
  assert.equal(oscStarts, muted, "global mute silences every Motor Works cue");
  settings.setSoundOn(true);

  cues.pauseMotorAudio();
  assert.ok(suspended >= 1, "pause suspends the local context");
  assert.equal(cues.motorAudioContextStateForTests(), "suspended", "paused context reports suspended");
  const beforeResume = resumeCalls;
  cues.playMotorCue("rud");
  assert.ok(resumeCalls > beforeResume, "a cue re-resumes a suspended context");
  assert.equal(cues.motorAudioContextStateForTests(), "running", "resume returns the context to running");

  cues.interruptMotorAudioForTests();
  assert.equal(
    cues.motorAudioContextStateForTests(),
    "interrupted",
    "test hook can mark the context interrupted",
  );
  const interruptedResumes = resumeCalls;
  cues.playMotorCue("hotFire");
  assert.ok(resumeCalls > interruptedResumes, "a cue re-resumes an interrupted iOS context");
  assert.equal(
    cues.motorAudioContextStateForTests(),
    "running",
    "interrupted resume returns the context to running",
  );

  vibrations.length = 0;
  cues.motorHaptic("partDelete");
  cues.motorHaptic("hotFire");
  cues.motorHaptic("qualify");
  assert.equal(vibrations.length, 3, "haptics fire for delete, Hot-Fire, and qualification");

  setGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const beforeReduce = vibrations.length;
  cues.motorHaptic("partDelete");
  cues.motorHaptic("hotFire");
  cues.motorHaptic("qualify");
  assert.equal(vibrations.length, beforeReduce, "prefers-reduced-motion disables Motor Works haptics");

  cues.teardownMotorAudio();
  assert.ok(closed >= 1, "teardown closes the local context");
  assert.equal(cues.isMotorAudioUnlocked(), false, "teardown locks audio again");
  assert.doesNotThrow(() => cues.teardownMotorAudio(), "second teardown is safe");
  assert.doesNotThrow(() => cues.playMotorCue("rud"), "cues after teardown stay silent");

  console.log("motor-works cue tests passed");
}

void main();
