// The spell registry. Every module under src/spells (and its subfolders) whose default export
// has a create() is a spell; nothing to edit here when adding one (CONTRIBUTING.md).
// A module belongs to `element` (defaults to its own id, for the ten founding elements) and
// sorts by `order`, then name. Each of its `forms` is one entry in the spell browser.
export const ELEMENTS = [
  { id: 'lightning', name: 'Lightning', hue: '#7fb4ff', key: '1' },
  { id: 'fire', name: 'Fire', hue: '#ff7a1a', key: '2' },
  { id: 'water', name: 'Water', hue: '#2fa8ff', key: '3' },
  { id: 'ice', name: 'Ice', hue: '#9ff0ff', key: '4' },
  { id: 'earth', name: 'Earth', hue: '#c08a4a', key: '5' },
  { id: 'wind', name: 'Wind', hue: '#c8f5e4', key: '6' },
  { id: 'void', name: 'Void', hue: '#8a3dff', key: '7' },
  { id: 'light', name: 'Light', hue: '#ffe08a', key: '8' },
  { id: 'acid', name: 'Acid', hue: '#8aff3c', key: '9' },
  { id: 'arcane', name: 'Arcane', hue: '#ff4fd8', key: '0' },
  { id: 'hybrid', name: 'Hybrid', hue: '#ffffff', key: 'h' },
];

// Crownfall: the modules listed by hand in place of Vite's import.meta.glob, so the registry loads the same in Crownfall's
// Vite build and in node. The same 29 modules the glob found (every *.js and */*.js with a create(), not *.glsl.js).
import macid from './acid.js';
import macid_plague_swarm from './acid/plague-swarm.js';
import marcane from './arcane.js';
import marcane_starfall from './arcane/starfall.js';
import mearth from './earth.js';
import mearth_fissure from './earth/fissure.js';
import mearth_lava_geyser from './earth/lava-geyser.js';
import mfire from './fire.js';
import mfire_ember_swarm from './fire/ember-swarm.js';
import mfire_phoenix from './fire/phoenix.js';
import mhybrid_black_flame from './hybrid/black-flame.js';
import mhybrid_fire_tornado from './hybrid/fire-tornado.js';
import mhybrid_frozen_lightning from './hybrid/frozen-lightning.js';
import mice from './ice.js';
import mice_absolute_zero from './ice/absolute-zero.js';
import mice_blizzard from './ice/blizzard.js';
import mlight from './light.js';
import mlight_aurora_veil from './light/aurora-veil.js';
import mlight_solar_flare from './light/solar-flare.js';
import mlight_supernova from './light/supernova.js';
import mlightning from './lightning.js';
import mlightning_ball_lightning from './lightning/ball-lightning.js';
import mlightning_thunderstorm from './lightning/thunderstorm.js';
import mvoid from './void.js';
import mvoid_portal from './void/portal.js';
import mwater from './water.js';
import mwater_tsunami from './water/tsunami.js';
import mwind from './wind.js';
import mwind_dust_devils from './wind/dust-devils.js';
const modules = [macid, macid_plague_swarm, marcane, marcane_starfall, mearth, mearth_fissure, mearth_lava_geyser, mfire, mfire_ember_swarm, mfire_phoenix, mhybrid_black_flame, mhybrid_fire_tornado, mhybrid_frozen_lightning, mice, mice_absolute_zero, mice_blizzard, mlight, mlight_aurora_veil, mlight_solar_flare, mlight_supernova, mlightning, mlightning_ball_lightning, mlightning_thunderstorm, mvoid, mvoid_portal, mwater, mwater_tsunami, mwind, mwind_dust_devils].map((m) => ({ default: m }));
const rank = Object.fromEntries(ELEMENTS.map((e, i) => [e.id, i]));

export const SPELLS = Object.values(modules)
  .map((m) => m.default)
  .filter((s) => s && typeof s.create === 'function')
  .map((s) => { s.element ??= s.id; return s; })
  .filter((s) => s.element in rank)
  .sort((a, b) => rank[a.element] - rank[b.element] || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));

// one browser entry per (module, form)
export const ENTRIES = SPELLS.flatMap((s) => (s.forms?.length ? s.forms : [s.name]).map((form) => ({
  spell: s, form: s.forms?.length ? form : '', name: s.forms?.length ? form : s.name, element: s.element, key: `${s.id}:${form}`,
})));
