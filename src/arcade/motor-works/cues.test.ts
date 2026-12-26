/**
 * Motor Works cue routing (#392): mute, reduced motion, teardown.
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
let closed = 0;
let suspended = 0;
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
    return { getChannelData: () => new Float32Array(len) };
  }
  createBufferSource() {
    return {
      buffer: null,
      connect() {},
      start() {
        oscStarts++;
      },
    };
  }
  resume() {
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
  });
  setGlobal("AudioContext", FakeAudioContext);
  setGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

  const settings = await import("../../audio/settings");
  const cues = await import("./cues");

  cues.playMotorCue("hotFire");
  assert.equal(oscStarts, 0, "locked Motor Works audio is silent before a gesture");

  cues.unlockMotorAudio();
  assert.ok(cues.isMotorAudioUnlocked(), "unlock starts the local context");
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

  cues.pauseMotorAudio();
  assert.ok(suspended >= 1, "pause suspends the local context");

  cues.teardownMotorAudio();
  assert.ok(closed >= 1, "teardown closes the local context");
  assert.equal(cues.isMotorAudioUnlocked(), false, "teardown locks audio again");
  assert.doesNotThrow(() => cues.teardownMotorAudio(), "second teardown is safe");
  assert.doesNotThrow(() => cues.playMotorCue("rud"), "cues after teardown stay silent");

  console.log("motor-works cue tests passed");
}

void main();
