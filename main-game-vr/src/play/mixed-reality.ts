/**
 * Mixed Reality in the Quest app: how its session is asked for, and how the menu stands in the player's room.
 *
 * The visit is VR or Mixed Reality from the moment the session starts (a WebXR session keeps its mode), and the match
 * inherits the menu's session (shared/play/xr-session-lease.ts), so the choice is made on the key art: Enter VR, or
 * Mixed Reality beside it where the headset offers `immersive-ar` (shared/play/xr-display-mode.ts remembers it).
 *
 * In Mixed Reality IWSDK already leaves out its sky dome and clears to transparent (its SceneAREnvironmentController).
 * What is left of the menu's backdrop stands down here: the atmosphere's 64 x 36 m warm wash and its spirit aura, and
 * the 2.8 m sorcerer, who stands below the floor line behind the panel (the dome hides that in VR; the real floor would
 * not). The panel, its light motes and the dialogs' veil stay: the menu floats in the room.
 *
 * Only types come from IWSDK here, so this module is tested under node.
 */
import type { XROptions } from '@iwsdk/core';
import { isMixedRealitySession, type XrDisplayMode } from '../../../shared/play/xr-display-mode';

/**
 * IWSDK's launch options for a visit: VR keeps the app's configured defaults (hand tracking required); Mixed Reality
 * asks for `immersive-ar` with hand tracking, hit-test, plane detection, anchors and depth sensing (GPU, float32: the
 * match's soft occlusion by real hands), all optional, so a headset without one of them (Quest 3S has no depth sensor),
 * or a player holding controllers, still opens it. IWSDK draws its own menu without depth occlusion.
 */
export function questLaunchOptions(mode: XrDisplayMode): Partial<XROptions> | undefined {
  if (mode !== 'mr') return undefined;
  return {
    sessionMode: 'immersive-ar' as XROptions['sessionMode'],
    features: { handTracking: true, hitTest: true, planeDetection: true, anchors: true, depthSensing: { usage: 'gpu-optimized', format: 'float32' } },
  };
}

/** The atmosphere asset's backdrop pieces (scene-assets/atmosphere.scene-asset.ts) that stand down over passthrough. */
export const MIXED_REALITY_HIDDEN_BACKDROP = ['Desktop Warm Wash', 'Desktop Spirit Aura'] as const;

interface Shown { visible: boolean }
interface Named { getObjectByName(name: string): Shown | undefined }

/** The menu's backdrop in Mixed Reality; `sync` runs each frame after the atmosphere's own update. */
export class QuestMixedRealityMenu {
  private readonly backdrop: Shown[];
  private mixed = false;

  constructor(atmosphere: Named) {
    this.backdrop = MIXED_REALITY_HIDDEN_BACKDROP.map(name => atmosphere.getObjectByName(name)).filter((part): part is Shown => !!part);
  }

  /** True while the session shows the player's room. */
  get active(): boolean { return this.mixed; }

  /**
   * Hides the backdrop and the sorcerer while `session` is Mixed Reality; on the way back to VR (a later session) the
   * wash returns at once and the aura with the atmosphere's next update.
   */
  sync(session: Pick<XRSession, 'environmentBlendMode'> | null | undefined, sorcerer?: Shown | null): boolean {
    const mixed = isMixedRealitySession(session);
    if (mixed) {
      for (const part of this.backdrop) part.visible = false;
      if (sorcerer) sorcerer.visible = false;
    } else if (this.mixed) {
      for (const part of this.backdrop) part.visible = true;
    }
    this.mixed = mixed;
    return mixed;
  }
}
