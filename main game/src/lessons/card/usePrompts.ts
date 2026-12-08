/**
 * The lesson card's prompt row, answered from the keyboard and the pad as well as the pointer: Next or Continue (Enter,
 * pad A), Hear it again (H, pad Y), Skip step (N, pad X) and Skip lesson (pad B; the pointer too). Only the actions the
 * card offers at that moment are taken: A and Enter belong to the screen while the player is doing the step, and to the
 * card once the step is done. The pad buttons taken are claimed (pad-claim.ts), so the screen beneath does not also
 * act on them; the keys are stopped before the page sees them. A press already held when an action appears does not
 * count: it must be a fresh press.
 */
import { useEffect, useRef } from "react";
import { connectedGamepads } from "../../gamepads";
import { PAD_BUTTON, setPadClaims } from "./pad-claim";

export type PromptAction = "next" | "hear" | "skip" | "leave";
export type PromptHandlers = Partial<Record<PromptAction, () => void>>;

const PAD_OF: Readonly<Record<PromptAction, number>> = { next: PAD_BUTTON.A, hear: PAD_BUTTON.Y, skip: PAD_BUTTON.X, leave: PAD_BUTTON.B };
const KEY_OF: Readonly<Partial<Record<PromptAction, string>>> = { next: "Enter", hear: "KeyH", skip: "KeyN" };

const typing = (target: EventTarget | null): boolean => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Answers `handlers` from the pad and the keyboard while `enabled`. `owner` names the claim (one per card). */
export function usePrompts(owner: string, handlers: PromptHandlers, enabled: boolean): void {
  const live = useRef(handlers);
  live.current = handlers;
  const offered = (Object.keys(handlers) as PromptAction[]).filter(action => !!handlers[action]).sort().join(",");

  useEffect(() => {
    if (!enabled || !offered) { setPadClaims(owner, []); return; }
    const actions = offered.split(",") as PromptAction[];
    setPadClaims(owner, actions.map(action => PAD_OF[action]));
    const pad = () => Array.from(connectedGamepads()).find(item => item?.connected) ?? null;
    // A button already down when the action appears waits to be let go.
    const was = new Map<number, boolean>();
    const first = pad();
    for (const action of actions) was.set(PAD_OF[action], !!first?.buttons[PAD_OF[action]]?.pressed);
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const current = pad();
      if (!current || document.hidden) return;
      for (const action of actions) {
        const index = PAD_OF[action], down = !!current.buttons[index]?.pressed;
        if (down && !was.get(index)) live.current[action]?.();
        was.set(index, down);
      }
    };
    frame = requestAnimationFrame(tick);
    const key = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || typing(event.target)) return;
      const action = actions.find(item => KEY_OF[item] === event.code || (item === "next" && event.code === "NumpadEnter"));
      if (!action) return;
      event.preventDefault(); event.stopImmediatePropagation();
      live.current[action]?.();
    };
    window.addEventListener("keydown", key, true);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", key, true); setPadClaims(owner, []); };
  }, [owner, offered, enabled]);
}
