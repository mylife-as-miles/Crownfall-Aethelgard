// SPDX-License-Identifier: MIT
// Contract checks of the graveyard zone: the night's practical lights exist and stand on the ground (the floater
// check asked for before every hand-back), the fog's obstacle footprints are filled by the build, the moon is the
// shared key, and the objects the script needs are named.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { SKY, buildWyrdmark } from "../../index";
import { MOON_DIR, NIGHT, yardHeight } from "./plan";
import { FOOTPRINTS, GRAVEYARD_NAMED } from "./yard";

const built = buildWyrdmark((key) => { const m = new THREE.MeshBasicMaterial(); m.name = key; return m; }, ["graveyard"]);

test("the moon is the shared key direction", () => { assert.deepEqual([...MOON_DIR], [...SKY.keyDir]); assert.equal(NIGHT, true); });

test("night practicals: grave candles and lanterns exist and none floats or is buried", () => {
  const candles = built.candles.filter((c) => c.sector === "yard"), lamps = built.lights.filter((l) => l.sector === "yard");
  assert.ok(candles.length >= 60, `only ${candles.length} grave candles`);
  assert.ok(lamps.length >= 6, `only ${lamps.length} lanterns`);
  // a flame sits one candle height (0.1 to 0.3 m, plus the wick) above the terrain at its foot
  for (const c of candles) { const h = c.y - yardHeight(c.x, c.z); assert.ok(h > 0.08 && h < 0.42, `candle flame at (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) is ${h.toFixed(2)} m above the ground`); }
  // a lantern's light is on the ground (0.14 m) or on a post of at most 2.7 m
  for (const l of lamps) { const h = l.position[1] - yardHeight(l.position[0], l.position[2]); assert.ok(h > 0.05 && h < 2.9, `lantern at (${l.position[0].toFixed(1)}, ${l.position[2].toFixed(1)}) is ${h.toFixed(2)} m above the ground`); }
});

test("fog obstacles and named script objects", () => {
  assert.ok(FOOTPRINTS.length > 40, `only ${FOOTPRINTS.length} footprints`);
  for (const [x, z, r] of FOOTPRINTS) assert.ok(Number.isFinite(x) && Number.isFinite(z) && r > 0.2 && r < 3);
  for (const name of Object.values(GRAVEYARD_NAMED)) assert.ok(built.root.getObjectByName(name), `missing ${name}`);
});
