/** The duel's hit by where and how hard a blow lands (web/src/scene/combat/deathWeight.ts, hitReaction). */
import assert from "node:assert/strict";
import test from "node:test";
import { hitReaction } from "../../web/src/scene/combat/deathWeight";

const all = () => true;
test("a blow from the front is read by its height and its weight", () => {
  assert.equal(hitReaction("front", "hit.front", { height: 0.3, power: 1 }, all), "hit.head", "a blow at the head snaps it back");
  assert.equal(hitReaction("front", "hit.front", { height: 0.1, power: 1.4 }, all), "hit.stagger-heavy", "a heavy blow staggers");
  assert.equal(hitReaction("front", "hit.front", { height: 0.1, power: 0.85 }, all), "hit.stagger-light", "a light one rocks");
  assert.equal(hitReaction("front", "hit.front", { height: 0.1, power: 1.1 }, all), "hit.front");
  // the head wins over the weight: a heavy blow at the head is still a blow at the head
  assert.equal(hitReaction("front", "hit.front", { height: 0.4, power: 1.5 }, all), "hit.head");
});
test("a blow from the side or behind keeps its side's hit, and a rig without the clip keeps what it had", () => {
  for (const side of ["left", "right", "back"] as const) assert.equal(hitReaction(side, `hit.${side}`, { height: 0.4, power: 1.5 }, all), `hit.${side}`);
  assert.equal(hitReaction("front", "hit.front", { height: 0.4, power: 1.5 }, () => false), "hit.front");
});
