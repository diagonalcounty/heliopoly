/**
 * Era patent-plate selector (#392). Pure paths only — no DOM.
 */
import type { EraId } from "./sim";

export const ERA_PLATE_FALLBACK = "/arcade/motor-works/motor-patent-cutaway.jpg";

export const ERA_PLATE_SRC: Record<EraId, string> = {
  1: "/arcade/motor-works/fig1-merlin1a.jpg",
  2: "/arcade/motor-works/fig2-merlin1d.jpg",
  3: "/arcade/motor-works/fig3-raptor1.jpg",
  4: "/arcade/motor-works/fig4-raptor2.jpg",
  5: "/arcade/motor-works/fig5-raptor3.jpg",
};

export const ERA_PLATE_SRCS: readonly string[] = [
  ERA_PLATE_SRC[1],
  ERA_PLATE_SRC[2],
  ERA_PLATE_SRC[3],
  ERA_PLATE_SRC[4],
  ERA_PLATE_SRC[5],
];

/** Public URL for the Test Stand plate of `era`. Unknown eras use the v1 cutaway. */
export function eraPlateSrc(era: number): string {
  if (era === 1 || era === 2 || era === 3 || era === 4 || era === 5) {
    return ERA_PLATE_SRC[era];
  }
  return ERA_PLATE_FALLBACK;
}
