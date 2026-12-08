/**
 * When a ragdoll takes a death over from its clip (sceneEngine.knockDown). The clip plays the buckle (the blow
 * landing, the knees giving, the trunk starting down) and physics takes the body for the drop, the landing and the
 * settle, carrying on at the speed the clip had: the fall reads as a man going down, not a coat let fall, and the
 * landing has the weight and the no-bounce settle only real contacts give.
 *
 * Pure, so the Node tests can pin it.
 */

/** How much of the clip's way to the floor it plays before physics takes the body. */
export const RAGDOLL_HANDOVER_SHARE = 0.62;
/** The blow given to a body physics takes on its way down: the clip has already moved it, so only a nudge is left. */
export const RAGDOLL_HANDOVER_POWER = 0.35;
/** A clip of no known landing (a figure's own one-shot death) plays this long at most first. */
export const RAGDOLL_HANDOVER_UNPLANNED = 0.28;

/**
 * Seconds from the start of the death to the handover, or 0 to hand over at once (a clip too short to show a buckle).
 *
 * @param plan the fight's death clip, with seconds from now to the body reaching the floor (PieceView.deathPlan).
 * @param death how long the death clip runs from now.
 */
export function ragdollHandover(plan: { land: number } | null, death: number): number {
  if (!(death > 0)) return 0;
  const land = plan ? Math.min(plan.land, death) : null;
  if (land === null) return Math.min(RAGDOLL_HANDOVER_UNPLANNED, death * 0.3);
  const at = land * RAGDOLL_HANDOVER_SHARE;
  return at >= 0.12 ? at : 0;
}
