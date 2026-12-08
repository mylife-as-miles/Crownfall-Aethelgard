import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOK_IDS, ELEMENT_PAGE_IDS, SPELLBOOK, SPELL_IDS, chooseSpell, isElementPageId, type SpellId } from "../../web/src/scene/vfx/spells/spellbook";
import { ELEMENT_SPELL_IDS } from "../../web/src/scene/vfx/elements/looks";

const armies = ["empire", "kwind", "sun", "ivory"] as const;
const built = (id: SpellId) => (SPELL_IDS as readonly string[]).includes(id);

test("every kingdom's Bishop and Queen have a page, and nobody else casts", () => {
  for (const army of armies) {
    assert.deepEqual(Object.keys(SPELLBOOK[army]).sort(), ["b", "q"], army);
    for (const page of Object.values(SPELLBOOK[army])) {
      assert.ok(page.length >= 1);
      for (const choice of page) { assert.ok(BOOK_IDS.includes(choice.id)); assert.ok(choice.weight > 0); }
      assert.equal(new Set(page.map((choice) => choice.id)).size, page.length, "a page lists a spell once");
    }
    for (const kind of ["p", "n", "r", "k"] as const) assert.equal(chooseSpell(army, kind, 7), null);
  }
});

test("every spell the book names is on somebody's page", () => {
  const used = new Set(armies.flatMap((army) => Object.values(SPELLBOOK[army]).flatMap((page) => page.map((choice) => choice.id))));
  assert.deepEqual([...used].sort(), [...BOOK_IDS].sort());
});

test("the creator's table: each kingdom's element spells on its Bishop's and Queen's pages, beside the eight built", () => {
  const page = (army: (typeof armies)[number], kind: "b" | "q") => SPELLBOOK[army][kind]!.map((choice) => choice.id).filter(isElementPageId).sort();
  assert.deepEqual(page("empire", "b"), ["arcane-barrage", "portal", "rift"]);
  assert.deepEqual(page("empire", "q"), ["black-flame", "singularity", "starfall"]);
  assert.deepEqual(page("kwind", "b"), ["ball-lightning", "chain-arc", "corrosion-cloud", "toxic-bloom"]);
  assert.deepEqual(page("kwind", "q"), ["cyclone", "plague-swarm", "thunderstorm", "thunderstrike"]);
  assert.deepEqual(page("sun", "b"), ["ember-swarm", "fireball", "lava-geyser", "radiant-lance"]);
  assert.deepEqual(page("sun", "q"), ["fire-tornado", "inferno", "judgment", "phoenix", "solar-flare"]);
  assert.deepEqual(page("ivory", "b"), ["geyser", "glacial-spike", "tidal-lance"]);
  assert.deepEqual(page("ivory", "q"), ["absolute-zero", "frozen-lightning", "tsunami"]);
  // The built eight stay where they were.
  assert.deepEqual(SPELLBOOK.empire.b!.filter((choice) => built(choice.id)).map((choice) => choice.id), ["lance", "unmaking"]);
  assert.deepEqual(SPELLBOOK.ivory.q!.filter((choice) => built(choice.id)).map((choice) => choice.id), ["frost-line", "glacial-crown"]);
  // Every page id is one of the block's 39, and no spell is on two kingdoms' pages.
  for (const id of ELEMENT_PAGE_IDS) assert.ok((ELEMENT_SPELL_IDS as readonly string[]).includes(id), id);
  const owners = new Map<string, Set<string>>();
  for (const army of armies) for (const page of Object.values(SPELLBOOK[army])) for (const choice of page) if (isElementPageId(choice.id)) (owners.get(choice.id) ?? owners.set(choice.id, new Set()).get(choice.id)!).add(army);
  for (const [id, who] of owners) assert.equal(who.size, 1, `${id} belongs to one kingdom`);
  assert.equal(ELEMENT_PAGE_IDS.length, 29);
});

test("Solforiz's Queen draws the Phoenix only when she takes a Pawn, and it is her likeliest spell", () => {
  const counts = new Map<SpellId, number>();
  for (let seed = 0; seed < 6000; seed += 1) {
    assert.notEqual(chooseSpell("sun", "q", seed, { victim: "n" }), "phoenix");
    assert.notEqual(chooseSpell("sun", "q", seed), "phoenix", "no victim given: the Pawn-only choice is left out");
    assert.notEqual(chooseSpell("sun", "b", seed, { victim: "p" }), "phoenix");
    const id = chooseSpell("sun", "q", seed, { victim: "p" })!; counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const share = counts.get("phoenix")! / 6000;
  assert.ok(Math.abs(share - 6 / 18) < 0.03, `the Phoenix is a third of her Pawn captures (${share.toFixed(3)})`);
  for (const [id, n] of counts) if (id !== "phoenix") assert.ok(n < counts.get("phoenix")!, id);
  for (let seed = 0; seed < 300; seed += 1) assert.notEqual(chooseSpell("sun", "q", seed, { victim: "p", last: "phoenix" }), "phoenix", "never twice running");
});

test("the same seed draws the same spell, and different seeds cover the page by its weights", () => {
  assert.equal(chooseSpell("empire", "b", 1234), chooseSpell("empire", "b", 1234));
  const counts = new Map<SpellId, number>();
  for (let seed = 0; seed < 4000; seed += 1) { const id = chooseSpell("empire", "b", seed, { canMake: built })!; counts.set(id, (counts.get(id) ?? 0) + 1); }
  assert.deepEqual([...counts.keys()].sort(), ["lance", "unmaking"]);
  const share = counts.get("lance")! / 4000;
  assert.ok(Math.abs(share - 0.6) < 0.04, `with only the built spells, lance is drawn three times in five (${share.toFixed(3)})`);
  const all = new Map<SpellId, number>();
  for (let seed = 0; seed < 5500; seed += 1) { const id = chooseSpell("empire", "b", seed)!; all.set(id, (all.get(id) ?? 0) + 1); }
  assert.deepEqual([...all.keys()].sort(), ["arcane-barrage", "lance", "portal", "rift", "unmaking"]);
  assert.ok(Math.abs(all.get("lance")! / 5500 - 3 / 11) < 0.03, "lance keeps its weight beside the element spells");
});

test("a kingdom does not cast the same spell twice running while its page offers another", () => {
  for (let seed = 0; seed < 500; seed += 1) {
    assert.notEqual(chooseSpell("empire", "q", seed, { last: "lance" }), "lance");
    assert.notEqual(chooseSpell("kwind", "b", seed, { last: "storm-bolt" }), "storm-bolt");
    assert.notEqual(chooseSpell("ivory", "q", seed, { last: "frost-line" }), "frost-line", "Aethelgard has a second spell now");
    assert.notEqual(chooseSpell("kwind", "q", seed, { last: "thunderstorm" }), "thunderstorm");
  }
  assert.equal(chooseSpell("ivory", "b", 3, { last: "frost-line", canMake: (id) => id === "frost-line" }), "frost-line", "a page with one spell built repeats it");
});

test("a spell that cannot be made is never drawn, and a page with nothing made gives the plain bolt", () => {
  const made = new Set<SpellId>(["unmaking"]);
  for (let seed = 0; seed < 200; seed += 1) assert.equal(chooseSpell("empire", "q", seed, { canMake: (id) => made.has(id) }), "unmaking");
  assert.equal(chooseSpell("sun", "b", 5, { canMake: () => false }), null);
  assert.equal(chooseSpell("empire", "q", 5, { last: "unmaking", canMake: (id) => made.has(id) }), "unmaking");
  // The element runtime cold (or off): the built spells alone, as before it.
  for (let seed = 0; seed < 300; seed += 1) assert.ok(built(chooseSpell("sun", "q", seed, { victim: "p", canMake: built })!));
});
