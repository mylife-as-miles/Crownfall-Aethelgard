import { PLAY_CARDS } from './content';
import { MENU_ASSETS } from './theme';
import { playCardArt } from './derived-assets';

/**
 * What the desktop boot screen waits for (U-05). The menu opens on Play, so only the Play cards' art (the
 * loading screen also draws one of them) gates it, with the fonts and the sorcerer. The
 * illustrated fallback loads behind the open menu, once boot has finished.
 */
export const BOOT_ARTWORK: readonly (readonly [url: string, name: string])[] = Object.freeze(
  PLAY_CARDS.map((card) => [playCardArt(card.artwork), `${card.label} artwork`] as const));

/** Fetched after the menu is shown. */
export const DEFERRED_ARTWORK: readonly string[] = Object.freeze([MENU_ASSETS.illustration]);
