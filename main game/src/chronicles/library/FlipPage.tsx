// Adapted from Proofline (github.com/mylife-as-miles/proofline), original work by Osita Miles, MIT (licenses/Proofline-Contributions-MIT.txt).
//
// One leaf of the book whose leaves turn (Proofline's src/components/flip/FlipPage.tsx). The page-flip
// library takes the element over and moves it in 3D: it rewrites the inline style on every frame, so a
// leaf carries no inline style of its own (its margins are the book's --flip-pad, in Flip.css).
import { forwardRef, type ReactNode, type Ref } from "react";

export interface LeafProps {
  readonly children: ReactNode;
  readonly className?: string;
  /** A board (the cover and the end) turns stiffly; a leaf of paper curls. */
  readonly hard?: boolean;
  readonly label?: string;
}

/**
 * The library collects its leaves through a callback ref and keeps every element it is handed. React's
 * development checks attach a ref twice on mount, so the same element is passed on once per callback:
 * the library then never holds a leaf twice.
 */
function once<T>(target: Ref<T> | undefined) {
  return (node: T | null) => {
    if (!node || !target) return;
    const seen = handed.get(node as object);
    if (seen === target) return;
    handed.set(node as object, target);
    if (typeof target === "function") target(node);
    else (target as { current: T | null }).current = node;
  };
}
const handed = new WeakMap<object, unknown>();

export const Leaf = forwardRef<HTMLDivElement, LeafProps>(function Leaf({ children, className = "", hard, label }, ref) {
  return <div ref={once(ref)} className={`flip-page bk-page ${className}`} data-density={hard ? "hard" : "soft"} aria-label={label}>
    {children}
  </div>;
});
