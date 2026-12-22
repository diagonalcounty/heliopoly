/** Sound / haptics preferences, persisted in localStorage (#360). */
export const SOUND_KEY = "heliopoly-sound";
export const HAPTICS_KEY = "heliopoly-haptics";

type Store = Pick<Storage, "getItem" | "setItem">;

function store(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function read(key: string): boolean {
  try {
    const v = store()?.getItem(key);
    if (v === "off") return false;
  } catch {
    /* blocked storage */
  }
  return true;
}

function write(key: string, on: boolean): void {
  try {
    store()?.setItem(key, on ? "on" : "off");
  } catch {
    /* ignore */
  }
}

let soundOn = read(SOUND_KEY);
let hapticsOn = read(HAPTICS_KEY);

export function isSoundOn(): boolean {
  return soundOn;
}
export function isHapticsOn(): boolean {
  return hapticsOn;
}
export function setSoundOn(on: boolean): void {
  soundOn = on;
  write(SOUND_KEY, on);
}
export function setHapticsOn(on: boolean): void {
  hapticsOn = on;
  write(HAPTICS_KEY, on);
}
/** Re-read persisted values (used after storage changes and in tests). */
export function reloadSettings(): void {
  soundOn = read(SOUND_KEY);
  hapticsOn = read(HAPTICS_KEY);
}
