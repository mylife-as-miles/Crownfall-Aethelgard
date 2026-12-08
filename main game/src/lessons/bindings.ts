/**
 * What the lessons' names mean on the desktop app's screens (shared/lessons/registry.ts holds the lessons as data): which
 * area is on screen, what each gate's signal is (read from the screen's own state, its data- attributes and classes, or
 * from the player's own events: a click, a key, a drag), and which control a step's spotlight and ghost pointer go to.
 * Nothing here touches the screens' code: a screen is read as the page shows it, so the bindings only name selectors.
 *
 * The same page runs inside the Quest app (the embedded desktop screens: Play setup, Chapters, Chronicles, Settings), so
 * these bindings serve those screens there too.
 */
import type { LessonArea } from "../../../shared/lessons/registry";

/** How a signal is read. Each is evaluated against the page while its step waits. */
export type Probe =
  /** A visible element matches. */
  | { readonly present: string }
  /** No visible element matches. */
  | { readonly absent: string }
  /** The player clicked (or pressed Enter or Space on) a matching element, or inside one, during the step. */
  | { readonly click: string }
  /** The player pressed one of these keys (`shift`: with Shift held). */
  | { readonly key: readonly string[]; readonly shift?: boolean }
  /** The first visible match's attribute (`attr`), or which element it is, differs from when the step began. */
  | { readonly changed: string; readonly attr?: string }
  /** More visible elements match than when the step began. */
  | { readonly grows: string }
  /** The player dragged over a matching element (pointer moved 24 px or more while pressed). */
  | { readonly drag: string }
  /** The pointer moved over a matching element. */
  | { readonly hover: string }
  /** The wheel turned over a matching element. */
  | { readonly wheel: string }
  /** A gamepad's right stick was pushed. */
  | { readonly stick: "right" }
  /** The first, and then the second, in that order (the second may follow at once). */
  | { readonly sequence: readonly [Probe, Probe] }
  | { readonly any: readonly Probe[] }
  | { readonly all: readonly Probe[] }
  /** Only an emitted signal opens it, optionally after an earlier action in the same step. */
  | { readonly emitted: true; readonly after?: string };

/** The areas, most specific first: the first whose probe holds is where the player is (several may hold). */
export const DESKTOP_AREAS: readonly { readonly area: LessonArea; readonly probe: Probe }[] = [
  // A match on its battlefield, not the First Lesson's (its card is up), not the replay theatre.
  { area: "match", probe: { all: [{ present: ".match-experience .hud-controls" }, { absent: ".match-experience .lesson-card, .match-experience .match-result" }] } },
  { area: "play-setup", probe: { present: ".match-setup" } },
  { area: "legacy-ealdholt", probe: { present: ".legacy-layer.is-active .ealdholt-preview[data-ealdholt-mode='inherited'][data-ealdholt-step='village'][data-ealdholt-world='ready']" } },
  { area: "chapters", probe: { present: ".chapters-screen" } },
  { area: "chronicles", probe: { present: ".chronicles-screen[data-load='ready'], .chronicles-screen:not([data-load])" } },
  { area: "showcase", probe: { present: ".showcase-screen[data-showcase-view='overview']" } },
  // The menu: Home, Play, the Settings tiles, and the General page (Welcome ends there).
  { area: "menu", probe: { present: ".home-grid, .game-cards, .settings-grid, .settings-detail--general" } },
  { area: "settings", probe: { present: ".settings-grid" } },
];

/** While any of these holds, no lesson is offered and a running lesson's card steps aside. */
export const DESKTOP_BLOCKERS: readonly string[] = [
  "main.menu-shell:not([data-boot-state='ready'])",
  "main.menu-shell:not([data-opening-film='closed'])",
  "main.menu-shell:not([data-credits-film='closed'])",
  "dialog[open]",
  ".match-experience .match-loading",
  ".ealdholt-preview[data-ealdholt-mode='inherited'][data-ealdholt-paused='true']",
];

/** Each gate's signal, as the page shows it. */
export const DESKTOP_SIGNALS: Readonly<Record<string, Probe>> = {
  // Welcome
  "menu.home": { present: ".home-grid" },
  // My Legacy is selected by default: pointing at it, or moving along the tiles, is the player's own doing.
  "menu.home.legacy": { any: [{ hover: ".home-tile--feature" }, { key: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] }] },
  "menu.play": { present: ".game-cards" },
  "menu.settings": { present: ".settings-grid" },
  "menu.settings.general": { present: ".settings-detail--general" },
  // House Ealdholt (AethelgardPreview, observer/ObserverHud, eagle/EagleMinimap)
  "ealdholt.time": { emitted: true },
  "ealdholt.weather": { emitted: true },
  "ealdholt.follow": { emitted: true },
  "ealdholt.overview": { click: "[data-ealdholt-view='overview']:enabled" },
  "ealdholt.eagle-return": { emitted: true, after: "ealdholt.eagle-enter" },
  "ealdholt.map": { emitted: true },
  // Play setup (MatchSetup)
  "setup.field": { click: ".setup-battlefield" },
  "setup.clock": { click: ".setup-clock-options label, .setup-clock-options input" },
  "setup.strength": { click: ".setup-strength-options label, .setup-strength-options input" },
  "setup.rival": { click: ".setup-rival-group label, .setup-rival-group input" },
  "setup.armies": { click: ".setup-army-group label, .setup-army-group input" },
  "setup.start": { any: [{ click: ".setup-start" }, { absent: ".match-setup" }] },
  // In the match (MatchHud, MatchPause)
  "match.view": { any: [{ drag: ".match-experience canvas" }, { wheel: ".match-experience canvas" }, { key: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], shift: true }, { key: ["Equal", "Minus", "NumpadAdd", "NumpadSubtract"] }, { stick: "right" }] },
  "match.moved": { grows: ".match-ledger .hud-ply" },
  "match.flip": { any: [{ click: ".hud-tile[aria-keyshortcuts='F']" }, { key: ["KeyF"] }] },
  "match.paused": { present: ".match-pause" },
  "match.resumed": { sequence: [{ present: ".match-pause" }, { absent: ".match-pause" }] },
  // Chapters, Chronicles, Showcase, Settings
  "chapters.browse": { changed: ".chapter-tile.is-selected", attr: "data-chapter-id" },
  "chapters.left": { any: [{ absent: ".chapters-screen" }, { present: "main.menu-shell:not([data-opening-film='closed'])" }] },
  "chronicles.browse": { changed: ".chronicles-screen", attr: "data-focus" },
  "chronicles.record": { present: ".chronicles-record" },
  "chronicles.left": { absent: ".chronicles-screen" },
  "showcase.browse": { changed: ".showcase-tile.is-selected", attr: "data-control" },
  "showcase.opened": { present: ".showcase-screen:not([data-showcase-view='overview'])" },
  "settings.general": { present: ".settings-detail--general" },
  "settings.language": { any: [{ present: ".settings-row.is-selected[data-setting='language']" }, { click: "[data-setting='language']" }] },
  "settings.left": { absent: ".settings-detail" },
};

/** Each target, as a list of selectors: the first that matches a visible element is the one spotlit. A multi-part step
 * (open a drawer, then choose in it) lists the inner control first, so the light moves on as the drawer opens. */
export const DESKTOP_TARGETS: Readonly<Record<string, readonly string[]>> = {
  // The tabs by place, not label (their labels are translated): Home, Play, Showcase, Settings.
  "menu.tab.home": [".nav-links > button.nav-item:nth-of-type(1)"],
  "menu.home.legacy": [".home-tile--feature"],
  "menu.tab.play": [".nav-links > button.nav-item:nth-of-type(2)"],
  "menu.tab.settings": [".nav-links > button.nav-item:nth-of-type(4)"],
  "menu.settings.general": [".settings-tile:first-child"],
  "ealdholt.time": ["[data-observer-time]"],
  "ealdholt.weather": ["[data-observer-sky-group]"],
  "ealdholt.watch": ["[data-observer-panel='watch'] [data-observer-watch]", "[data-ealdholt-tool='watch']", "[data-observer-open-watch]"],
  "ealdholt.views": ["[data-ealdholt-view='overview']", "[data-ealdholt-tool='views']"],
  "ealdholt.eagle": ["[data-ealdholt-tool='eagle']"],
  "ealdholt.map": ["[data-ealdholt-minimap] button[aria-label='Large map (M)']"],
  "setup.fields": [".setup-battlefield-grid"],
  "setup.clock": [".setup-clock-options"],
  "setup.strength": [".setup-strength-options"],
  "setup.rival": [".setup-rival-group .setup-side-options"],
  "setup.armies": [".setup-army-group"],
  "setup.start": [".setup-start"],
  "match.view": [".hud-view-hints"],
  "match.flip": [".hud-tile[aria-keyshortcuts='F']"],
  "match.pause": [".hud-tile--pause"],
  "match.resume": ["[data-pause-entry='resume']"],
  "chapters.grid": [".chapters-grid"],
  "chapters.back": [".chapters-back"],
  "chronicles.timeline": [".chronicles-timeline", ".chronicles-tabs"],
  "chronicles.records": [".chronicles-articles", ".chronicles-record-slot"],
  "chronicles.back": [".chronicles-footer-button[aria-label='Back']", ".chronicles-footer"],
  "showcase.categories": [".showcase-overview"],
  "settings.general": [".settings-tile:first-child"],
  "settings.language": ["[data-setting='language']"],
  "settings.back": [".settings-detail-footer .settings-footer-button:first-child", ".settings-detail-footer"],
};

/** The probes a signal is read through, flattened (for listening to the right events). */
export function probeKinds(probe: Probe, into = new Set<string>()): Set<string> {
  if ("any" in probe) for (const inner of probe.any) probeKinds(inner, into);
  else if ("all" in probe) for (const inner of probe.all) probeKinds(inner, into);
  else if ("sequence" in probe) for (const inner of probe.sequence) probeKinds(inner, into);
  else into.add(Object.keys(probe)[0]!);
  return into;
}
