import { haptic, type HapticName } from "./haptics";
import { playSfx, type SfxName } from "./sfx";

/** Play a sound and its matching haptic together. */
export function cue(sfx: SfxName, hap?: HapticName): void {
  playSfx(sfx);
  if (hap) haptic(hap);
}
