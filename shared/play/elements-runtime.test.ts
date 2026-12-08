import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_SCALE, BOARD_TILE, ELEMENT_SPELL_IDS, elementSpellInfo, flightSeconds, insideLibrary, isElementSpellId,
  libraryToBoardMatrix, planElementCast, toBoard, toLibrary,
  EVERY_KINGDOM_SPELLS, chooseCopy, colourKey, elementCopies, warmOrder,
  COLOUR_SETTINGS, ELEMENT_COST_MS, POWER_SETTINGS, SIZE_SETTINGS, elementSettings, libraryTier, modulesFor, shakeFor, withinBudget,
} from "./elements-runtime";

test("the 39 spells of the block, each once, each with its library module", () => {
  assert.equal(ELEMENT_SPELL_IDS.length, 39);
  assert.equal(new Set(ELEMENT_SPELL_IDS).size, 39);
  const modules = new Set<string>();
  for (const id of ELEMENT_SPELL_IDS) {
    const info = elementSpellInfo(id);
    assert.equal(info.id, id);
    assert.ok(info.name.length > 0 && info.module.length > 0, id);
    assert.ok(info.timing.charge > 0 && info.timing.impact > 0 && info.timing.linger > 0, id);
    assert.ok(info.blowIntoImpact >= 0 && info.blowIntoImpact <= info.timing.impact, `${id}: the blow lands inside its impact`);
    modules.add(info.module);
  }
  assert.equal(modules.size, 29, "upstream's 29 modules");
  assert.ok(isElementSpellId("aegis") && !isElementSpellId("lance"));
});

test("a library metre is half a board unit: a dummy stands as tall as a piece, and the board fits inside the wall", () => {
  assert.ok(1.9 * BOARD_SCALE > 0.78 && 1.9 * BOARD_SCALE < 1.2);
  const corner = toLibrary({ x: 4 * BOARD_TILE, y: 0, z: 4 * BOARD_TILE });
  assert.ok(insideLibrary(corner, 2), "a corner square has room for a spell");
  const p = { x: 1.53, y: 0.62, z: -2.04 };
  const back = toBoard(toLibrary(p, 0.1), 0.1);
  for (const k of ["x", "y", "z"] as const) assert.ok(Math.abs(back[k] - p[k]) < 1e-9);
  const m = libraryToBoardMatrix(0.1);
  const lib = toLibrary(p, 0.1);
  // column-major: board = M * lib
  assert.ok(Math.abs(m[0] * lib.x + m[12] - p.x) < 1e-9 && Math.abs(m[5] * lib.y + m[13] - p.y) < 1e-9 && Math.abs(m[10] * lib.z + m[14] - p.z) < 1e-9);
});

test("the blow lands on the plan's clock: charge, then the flight or the held beam", () => {
  const strike = planElementCast("thunderstrike", { to: { x: 0, y: 0, z: 0 } });
  assert.equal(strike.blowAt, 0.6);
  const from = { x: 0, y: 2, z: 6 }, to = { x: 0, y: 1.2, z: -4 };
  const fireball = planElementCast("fireball", { from, to });
  assert.ok(Math.abs(fireball.blowAt - (0.7 + flightSeconds(elementSpellInfo("fireball"), from, to))) < 1e-9);
  assert.ok(fireball.blowAt > 0.7 && fireball.blowAt < 2);
  const beam = planElementCast("tidal-lance", { from, to });
  assert.equal(beam.blowAt, 0.6 + 1.4);
  const fast = planElementCast("fireball", { from, to, speed: 2 });
  assert.ok(Math.abs(fast.blowAt - fireball.blowAt / 2) < 1e-9);
  const held = planElementCast("aegis", { to, held: true });
  assert.equal(held.duration, Infinity);
  assert.ok(held.fade > 0 && Number.isFinite(held.fade));
  for (const id of ELEMENT_SPELL_IDS) {
    const plan = planElementCast(id, { from, to });
    assert.ok(plan.blowAt > 0 && plan.blowAt < plan.duration && plan.duration < 20, id);
  }
});

test("the block's controls become each module's own settings, kept to their ranges (tuning.js)", () => {
  const fire = { id: "fire", defaults: { size: 1, intensity: 1, embers: 1, speed: 18, smoke: 1, tint: "#ffffff" }, ranges: { size: [0.3, 3, 0.01], intensity: [0, 3, 0.01], embers: [0, 3, 0.01], speed: [4, 40, 0.1], smoke: [0, 3, 0.01] }, presets: { hellfire: { tint: "#ff2200", intensity: 1.4 }, blue: { tint: "#3366ff" }, soul: { tint: "#66ffcc" } } };
  const out = elementSettings(fire, { size: 2, intensity: 2.5, tune: { flight: 2.5, smoke: 0.25 }, color: { main: "#123456", second: "#abcdef" } });
  assert.equal(out.size, 2);
  assert.equal(out.intensity, 2.5);
  assert.equal(out.embers, 2.5);
  assert.equal(out.speed, 40, "18 x 2.5 is clamped to the range");
  assert.equal(out.smoke, 0.25);
  assert.equal(out.tint, "#123456");
  const look = elementSettings(fire, { look: "first", intensity: 2 });
  assert.equal(look.tint, "#ff2200");
  assert.equal(look.intensity, 2.8);
  assert.equal(elementSettings(fire, { look: "third" }).tint, "#66ffcc");
  assert.equal(elementSettings(fire, { params: { speed: 7 } }).speed, 7, "params apply last, as given");
  for (const table of [SIZE_SETTINGS, POWER_SETTINGS, COLOUR_SETTINGS]) assert.equal(Object.keys(table).length, 29);
});

test("tiers: Low draws none, each tier builds the library tier below, and the budget drops the heaviest at Medium", () => {
  assert.equal(libraryTier("low"), null);
  assert.equal(libraryTier("medium"), "low");
  assert.equal(libraryTier("ultra"), "high");
  for (const id of ELEMENT_SPELL_IDS) {
    assert.equal(withinBudget(id, "low"), false);
    assert.equal(withinBudget(id, "high"), true, id);
    assert.ok(ELEMENT_COST_MS[id] > 0);
  }
  assert.equal(withinBudget("thunderstorm", "medium"), false);
  assert.equal(withinBudget("aegis", "medium"), true);
  assert.equal(withinBudget("tidal-lance", "medium"), false, "the fluid's beams stay off Medium");
  assert.equal(withinBudget("tidal-lance", "high"), true);
  assert.deepEqual(modulesFor(["thunderstrike", "chain-arc", "aegis"]), ["lightning", "arcane"]);
});

test("shake: none in the reduced form, scaled by the control, never more than the match takes", () => {
  assert.equal(shakeFor(0.8, 1, true), 0);
  assert.equal(shakeFor(0, 1), 0);
  assert.ok(shakeFor(0.5, 2) > shakeFor(0.5, 1));
  assert.ok(shakeFor(1, 2) <= 0.6);
});

test("the plan's blow against the library's own clock, measured in the bench (a Queen's cast up the d-file, six ranks)", () => {
  // when each cast reached its impact phase, in a live run of the library (runtime proof, bench m1/m2 logs), at 20 fps
  const MEASURED: Partial<Record<(typeof ELEMENT_SPELL_IDS)[number], number>> = {
    thunderstrike: 0.6, "chain-arc": 0.6, "ball-lightning": 4.35, thunderstorm: 1.6, fireball: 1.35, inferno: 0.75, phoenix: 3.25,
    "ember-swarm": 2.65, "tidal-lance": 2, geyser: 2, tsunami: 1, "glacial-spike": 1.25, "ice-wall": 1.1, "absolute-zero": 1.3,
    blizzard: 1, upheaval: 0.6, meteor: 2.4, fissure: 0.9, "lava-geyser": 1.1, cyclone: 3.85, "wind-slash": 1.15, "dust-devils": 0.9,
    singularity: 2.95, rift: 3.25, portal: 1.2, judgment: 1.3, "radiant-lance": 2.5, "solar-flare": 2.35, "aurora-veil": 1.2,
    supernova: 1.8, "toxic-bloom": 1.8, "corrosion-cloud": 1.8, "plague-swarm": 2, "arcane-barrage": 1.65, aegis: 0.5, starfall: 1.1,
    "frozen-lightning": 0.8, "fire-tornado": 1, "black-flame": 1,
  };
  const from = toLibrary({ x: -0.51, y: 1.0, z: 3.57 }), to = toLibrary({ x: -0.51, y: 0.62, z: -2.55 });
  for (const id of ELEMENT_SPELL_IDS) {
    const impact = MEASURED[id];
    assert.ok(impact !== undefined, `${id} measured`);
    const plan = planElementCast(id, { from, to });
    const expected = impact + elementSpellInfo(id).blowIntoImpact;
    // within two frames of the measurement (it was taken in 1/20 s steps), and the ball's surge a little more
    assert.ok(Math.abs(plan.blowAt - expected) <= (id === "ball-lightning" || id === "phoenix" || id === "cyclone" ? 0.25 : 0.16), `${id}: plan ${plan.blowAt.toFixed(2)} vs measured ${expected.toFixed(2)}`);
  }
});

test("the modules both sides cast are built twice, the rest once", () => {
  for (const id of EVERY_KINGDOM_SPELLS) assert.equal(elementCopies(elementSpellInfo(id).module), 2, id);
  assert.deepEqual(["arcane", "aurora-veil", "wind", "dust-devils", "earth", "fissure"].map(elementCopies), [2, 2, 2, 2, 2, 2]);
  for (const m of ["fire", "ice", "void", "lightning", "water", "acid", "starfall", "light"]) assert.equal(elementCopies(m), 1, m);
});

test("each colour keeps its own copy; a third takes the free one, then the least recently cast", () => {
  const white = colourKey({ main: "#B43CFF", second: "#3a0f7a" }), black = colourKey({ main: "#7fe6ff", second: "#f2feff" });
  assert.equal(white, "#b43cff #3a0f7a");
  assert.equal(chooseCopy(white, [null, null], [false, false], [0, 0]), 0);
  assert.equal(chooseCopy(black, [white, null], [true, false], [5, 0]), 1, "a second kingdom gets the other copy, not the first's");
  assert.equal(chooseCopy(white, [white, black], [true, true], [5, 6]), 0, "a kingdom keeps its copy while it plays");
  assert.equal(chooseCopy(black, [white, black], [true, false], [5, 6]), 1);
  const third = colourKey(undefined);
  assert.equal(chooseCopy(third, [white, black], [false, true], [5, 6]), 0, "a free copy before a busy one");
  assert.equal(chooseCopy(third, [white, black], [true, true], [5, 6]), 0, "all busy: the least recently cast");
  assert.equal(chooseCopy(white, [white], [true], [3]), 0, "one copy: shared, as before");
});

test("warm-up: the moments' spells first, then the flourishes, then the pages", () => {
  assert.deepEqual(warmOrder(["fireball", "judgment", "meteor", "aegis", "ice-wall", "radiant-lance", "aurora-veil"]), ["arcane", "aurora-veil", "ice", "earth", "fire", "light"]);
  assert.deepEqual(warmOrder(["thunderstrike", "chain-arc"]), ["lightning"]);
});
