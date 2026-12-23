/**
 * Journey Enhanced Board (Beta) handoff banner + vignette DOM (#375).
 * Both are pointer-events: none, aria-hidden, and have no focusable children,
 * so they can never block Roll / Book / End, board taps or clerk buttons.
 * Presentation only; Classic never creates them.
 */
import { type Rect, placeDice } from "./travelDice";
import { type HandoffPlan } from "./turnSpotlight";

export const BANNER_BOX = { w: 190, h: 34 } as const;

export interface BannerPlace {
  stage: { w: number; h: number };
  rocket: { x: number; y: number } | null;
  scale: number;
  rockets: number;
  phonePortrait: boolean;
  avoid: Rect[];
}

export interface TurnOverlaysDeps {
  stage: HTMLElement;
  place: () => BannerPlace | null;
}

export interface TurnOverlays {
  showBanner(text: string, color: string, playerId: string, plan: HandoffPlan): void;
  /** Re-place a visible banner (camera moved). */
  reposition(): void;
  bannerActive(): boolean;
  setVignette(on: boolean, fadeMs: number): void;
  /** Toggle-off / New Game / restart: remove everything now. */
  clear(): void;
}

export function createTurnOverlays(deps: TurnOverlaysDeps): TurnOverlays {
  const { stage, place } = deps;
  let banner: HTMLElement | null = null;
  let timer = 0;
  let vignette: HTMLElement | null = null;

  function placeBanner(): void {
    if (!banner) return;
    const p = place();
    if (!p) return;
    const r = placeDice({ ...p, box: BANNER_BOX });
    banner.style.left = `${Math.round(r.x)}px`;
    banner.style.top = `${Math.round(r.y)}px`;
  }

  function removeBanner(): void {
    if (timer) window.clearTimeout(timer);
    timer = 0;
    banner?.remove();
    banner = null;
  }

  return {
    showBanner(text, color, playerId, plan) {
      removeBanner();
      if (!plan.show) return;
      const el = document.createElement("div");
      el.className = "turn-banner";
      el.setAttribute("aria-hidden", "true");
      el.dataset.player = playerId;
      el.textContent = text;
      el.style.setProperty("--turn-color", color);
      el.style.setProperty("--turn-fade", `${plan.fadeMs}ms`);
      el.style.setProperty("--turn-hold", `${plan.holdMs}ms`);
      stage.appendChild(el);
      banner = el;
      placeBanner();
      timer = window.setTimeout(removeBanner, plan.holdMs);
    },
    reposition: placeBanner,
    bannerActive: () => banner !== null,
    setVignette(on, fadeMs) {
      if (!on) {
        vignette?.remove();
        vignette = null;
        return;
      }
      if (vignette) return;
      const el = document.createElement("div");
      el.className = "turn-vignette";
      el.setAttribute("aria-hidden", "true");
      el.style.setProperty("--turn-fade", `${fadeMs}ms`);
      stage.appendChild(el);
      vignette = el;
    },
    clear() {
      removeBanner();
      vignette?.remove();
      vignette = null;
    },
  };
}
