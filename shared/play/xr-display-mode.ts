/**
 * How a headset visit is shown: VR (`immersive-vr`, Crownfall's own world all round) or Mixed Reality (`immersive-ar`,
 * the player's room through passthrough, the miniature board on a real table). The mode is chosen at launch, because
 * a WebXR session keeps its mode for its whole life, and the match inherits the menu's session
 * (shared/play/xr-session-lease.ts); the last choice is remembered on this browser.
 *
 * The signal every part reads once a session runs is the session's own `environmentBlendMode`: `'opaque'` in VR,
 * `'alpha-blend'` in Mixed Reality (`isMixedRealitySession`).
 */
import type { Locale } from '../menu/localization';

export type XrDisplayMode = 'vr' | 'mr';

export const XR_DISPLAY_MODE_KEY = 'crownfall.xr.display-mode';

/** The WebXR session mode a display mode asks for. */
export function xrSessionModeFor(mode: XrDisplayMode): 'immersive-vr' | 'immersive-ar' {
  return mode === 'mr' ? 'immersive-ar' : 'immersive-vr';
}

/** What a stored value means: only `'mr'` chooses Mixed Reality; anything else (nothing, junk) is VR. */
export function normalizeXrDisplayMode(value: unknown): XrDisplayMode {
  return value === 'mr' ? 'mr' : 'vr';
}

type ModeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The remembered choice, VR where nothing (or nothing readable) is stored. */
export function readXrDisplayMode(storage: ModeStorage | null | undefined): XrDisplayMode {
  try { return normalizeXrDisplayMode(storage?.getItem(XR_DISPLAY_MODE_KEY)); } catch { return 'vr'; }
}

/** Remembers the choice; false when the browser refuses to store it (the choice still holds for this launch). */
export function saveXrDisplayMode(storage: ModeStorage | null | undefined, mode: XrDisplayMode): boolean {
  try { storage?.setItem(XR_DISPLAY_MODE_KEY, mode); return !!storage; } catch { return false; }
}

/** The mode a launch actually uses: Mixed Reality only where the headset offers `immersive-ar`. */
export function resolveXrDisplayMode(preferred: XrDisplayMode, arSupported: boolean): XrDisplayMode {
  return preferred === 'mr' && arSupported ? 'mr' : 'vr';
}

/** True for a session drawn over the player's room (passthrough): its blend mode is `alpha-blend` (or `additive`). */
export function isMixedRealitySession(session: Pick<XRSession, 'environmentBlendMode'> | null | undefined): boolean {
  const mode = session?.environmentBlendMode;
  return mode === 'alpha-blend' || mode === 'additive';
}

/**
 * The optional features a Mixed Reality session asks for, by their WebXR names: hand tracking (controllers work
 * without it), hit-test (the board's placement on a real surface), plane detection (the table's bounds and height) and
 * anchors (the board stays put when the player recentres). All optional: a headset without one still opens MR.
 */
export const MIXED_REALITY_OPTIONAL_FEATURES = ['local-floor', 'hand-tracking', 'hit-test', 'plane-detection', 'anchors', 'depth-sensing'] as const;

/**
 * Depth sensing for the room's occlusion of the board (real hands in front hide it): GPU depth as float32, the form the
 * match's occlusion pass reads (web/src/scene/xr/mixed-reality/depth-occlusion.ts). Optional: without it (Quest 3S has
 * no depth sensor, or another format is granted) the board is drawn over the room unoccluded.
 */
export const MIXED_REALITY_DEPTH_SENSING = { usagePreference: ['gpu-optimized'], dataFormatPreference: ['float32'] } as const;

/** The words Mixed Reality adds, in the six languages of the menu. */
export interface MixedRealityCopy {
  /** The launch choice beside Enter VR. */
  readonly mixedReality: string;
  readonly enterMr: string;
  readonly exitMr: string;
  /** Places the board again (the HUD button and the hand menu action). */
  readonly moveBoard: string;
  /** Under the placement ghost: where a surface was found. */
  readonly pinchToPlace: string;
  /** Under the placement ghost while no real surface is found: it then sits in front at table height. */
  readonly noSurface: string;
  /** The ghost's size line: `{size}` is the board's width across, in metres. */
  readonly across: string;
}

const COPY: Readonly<Record<Locale, MixedRealityCopy>> = {
  en: { mixedReality: 'Mixed Reality', enterMr: 'Enter MR', exitMr: 'Exit MR', moveBoard: 'Move board', pinchToPlace: 'Pinch or pull the trigger to place the board', noSurface: 'No table found: the board will stand here', across: '{size} m across' },
  es: { mixedReality: 'Realidad mixta', enterMr: 'Entrar en RM', exitMr: 'Salir de RM', moveBoard: 'Mover tablero', pinchToPlace: 'Pellizca o pulsa el gatillo para colocar el tablero', noSurface: 'No se encontró una mesa: el tablero quedará aquí', across: '{size} m de ancho' },
  fr: { mixedReality: 'Réalité mixte', enterMr: 'Entrer en RM', exitMr: 'Quitter la RM', moveBoard: 'Déplacer le plateau', pinchToPlace: 'Pincez ou pressez la gâchette pour poser le plateau', noSurface: 'Aucune table trouvée : le plateau se tiendra ici', across: '{size} m de côté' },
  'zh-CN': { mixedReality: '混合现实', enterMr: '进入混合现实', exitMr: '退出混合现实', moveBoard: '移动棋盘', pinchToPlace: '捏合或扣动扳机放置棋盘', noSurface: '未找到桌面：棋盘将放在这里', across: '宽 {size} 米' },
  ja: { mixedReality: '複合現実', enterMr: 'MRで入る', exitMr: 'MRを終了', moveBoard: '盤を動かす', pinchToPlace: 'ピンチするかトリガーを引いて盤を置く', noSurface: 'テーブルが見つかりません：盤はここに置かれます', across: '幅 {size} m' },
  pcm: { mixedReality: 'Mixed Reality', enterMr: 'Enter MR', exitMr: 'Comot MR', moveBoard: 'Move di board', pinchToPlace: 'Pinch or press trigger make you put di board', noSurface: 'No table dey: di board go stand here', across: '{size} m across' },
};

export function mixedRealityCopy(locale: Locale): MixedRealityCopy {
  return COPY[locale] ?? COPY.en;
}

/** The ghost's size line, to the centimetre: `0.80 m across`. */
export function formatBoardWidth(copy: Pick<MixedRealityCopy, 'across'>, metres: number): string {
  return copy.across.replace('{size}', (Math.round(metres * 100) / 100).toFixed(2));
}
