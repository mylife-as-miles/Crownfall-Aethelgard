/**
 * Lighter copies of supplied menu assets, generated from the originals in `main game/public` by
 * scripts/generate-light-assets.ts and recorded with both hashes in `main game/public/derived-assets.json`
 * (check:sync fails when a copy is missing or its original changed). The originals stay the source of truth.
 *
 * The desktop menu uses WOFF2 fonts, resized Play cards, and a sorcerer model with its Idle animation.
 */

export const DERIVED_ASSETS_MANIFEST = 'derived-assets.json';

export type PlayCardArtwork = 'new' | 'resume' | 'load' | 'browse';
export const PLAY_CARD_ARTWORK: readonly PlayCardArtwork[] = ['new', 'resume', 'load', 'browse'];
/** The supplied card art is 2048x1143; the Play card shows it about 800 CSS pixels wide (cover-cropped), so
 * 1600 pixels covers a 2x display. */
export const PLAY_CARD_ART_WIDTH = 1600;
export const playCardArtSource = (artwork: PlayCardArtwork): string => `/assets/environments/card-${artwork}.webp`;
export const playCardArt = (artwork: PlayCardArtwork): string => `/assets/environments/card-${artwork}-${PLAY_CARD_ART_WIDTH}.webp`;

/** The desktop menu's sorcerer: Idle only (the menu plays nothing else), normal and roughness maps at 1024. */
export const MENU_SORCERER_MODEL = 'models/crownfall-sorcerer-menu.glb';
export const SORCERER_SOURCE_MODEL = 'models/crownfall-sorcerer.glb';
export const SORCERER_KEPT_CLIPS: readonly string[] = ['Idle'];

/** Fonts the desktop menu declares (main game/src/fonts.css), each with a generated WOFF2 copy beside it. */
export const MENU_TTF_FONTS: readonly string[] = Object.freeze([
  'fonts/7cHqv4kjgoGqM7E3p-kc4A.ttf', 'fonts/7cHpv4kjgoGqM7EPCw.ttf', 'fonts/7cHqv4kjgoGqM7E3_-gc4A.ttf', 'fonts/7cHqv4kjgoGqM7E30-8c4A.ttf',
  'fonts/HTxwL3I-JCGChYJ8VI-L6OO_au7B47rx_3E.ttf', 'fonts/HTx3L3I-JCGChYJ8VI-L6OO_au7B2xY.ttf', 'fonts/HTxwL3I-JCGChYJ8VI-L6OO_au7B4-Lw_3E.ttf',
]);
export const woff2Copy = (ttf: string): string => ttf.replace(/\.ttf$/u, '.woff2');

export interface DerivedAssetRecord {
  /** Relative to the public root. */
  readonly path: string;
  readonly app: 'desktop';
  /** The original it was made from, relative to the public root. */
  readonly source: string;
  readonly sourceSha256: string;
  readonly sha256: string;
  readonly bytes: number;
  /** How it was made, for the record (sizes, quality, codec). */
  readonly settings: Readonly<Record<string, unknown>>;
}
export interface DerivedAssetManifest {
  readonly version: 1;
  readonly generator: 'scripts/generate-light-assets.ts';
  readonly files: readonly DerivedAssetRecord[];
}

/** Every path the generator writes, in a fixed order. */
export function derivedAssetPlan(): readonly { path: string; app: 'desktop'; source: string; kind: 'woff2' | 'image' | 'model' }[] {
  return [
    ...MENU_TTF_FONTS.map((ttf) => ({ path: woff2Copy(ttf), app: 'desktop' as const, source: ttf, kind: 'woff2' as const })),
    ...PLAY_CARD_ARTWORK.map((artwork) => ({ path: playCardArt(artwork).slice(1), app: 'desktop' as const, source: playCardArtSource(artwork).slice(1), kind: 'image' as const })),
    { path: MENU_SORCERER_MODEL, app: 'desktop', source: SORCERER_SOURCE_MODEL, kind: 'model' },
  ];
}
