/** Light haptics via navigator.vibrate where available; otherwise no-op (#360). */
import { isHapticsOn } from "./settings";

export type HapticName = "tap" | "hop" | "claim" | "clash" | "win" | "lose" | "bad";

const PATTERNS: Record<HapticName, number | number[]> = {
  tap: 8,
  hop: 10,
  claim: [14, 30, 14],
  clash: 24,
  win: [16, 40, 16, 40, 30],
  lose: [30, 50, 18],
  bad: 18,
};

export function haptic(name: HapticName): void {
  try {
    if (!isHapticsOn()) return;
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
    if (typeof nav.vibrate !== "function") return;
    nav.vibrate(PATTERNS[name]);
  } catch {
    /* never throw */
  }
}
