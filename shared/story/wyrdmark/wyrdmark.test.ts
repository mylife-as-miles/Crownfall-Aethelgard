// SPDX-License-Identifier: MIT
// Contract tests for the Wyrdmark world: layout invariants, zone registry rules, and a deterministic build.
// Run: node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs --test shared/story/wyrdmark/*.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { BOARD_HALF, FRONT, NAMED, NAVE, SQ, UNDER, YARD, ZONE_MODULES, buildWyrdmark, squareCentre, squareIsDark, squareName, encodeModelPack, wyrdmarkCameras, wyrdmarkLook, wyrdmarkModels, wyrdmarkSurfaces } from "./index";

test("board: 64 squares, a at the north, rank 1 at the west, e5 is a dark square", () => {
  assert.equal(squareName(0, 0), "a1"); assert.equal(squareName(4, 4), "e5"); assert.equal(squareName(7, 7), "h8");
  assert.ok(squareIsDark(0, 0)); assert.ok(squareIsDark(4, 4)); assert.ok(!squareIsDark(3, 2));
  const a1 = squareCentre(0, 0), h8 = squareCentre(7, 7), e5 = squareCentre(4, 4);
  assert.ok(a1.z < 0 && a1.x < 0, "a1 is north-west"); assert.ok(h8.z > 0 && h8.x > 0, "h8 is south-east");
  assert.ok(Math.abs(e5.x - SQ / 2) < 1e-9 && Math.abs(e5.z - SQ / 2) < 1e-9);
  assert.ok(SQ >= 2.2 && SQ <= 2.6); assert.equal(BOARD_HALF, SQ * 4);
});

test("layout: the two zones meet where the contract says", () => {
  assert.equal(UNDER.x0, YARD.wallInX, "the under-cathedral starts at the retaining wall's inner face");
  assert.equal(UNDER.floorY, YARD.groundY, "the road walks straight into the under-cathedral");
  assert.ok(YARD.wallOutX < YARD.wallInX && YARD.wallInX < NAVE.westOut && NAVE.westOut < NAVE.westIn);
  assert.ok(FRONT.roseY + FRONT.roseOuterR < NAVE.crownY, "the rose fits under the vault");
  assert.equal(NAVE.eastIn - NAVE.westIn, 8 * NAVE.bay, "eight bays from the west wall to the east wall");
  assert.ok(FRONT.doorH < FRONT.roseY - FRONT.roseOuterR);
  assert.ok(YARD.breachZ0 < YARD.breachZ1 && UNDER.floorY + YARD.breachH < 0);
});

test("zones: unique ids and camera names, prefixed surfaces, one look per family", () => {
  const ids = ZONE_MODULES.map((z) => z.id);
  assert.equal(new Set(ids).size, ids.length);
  const names = wyrdmarkCameras().map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of ["int_hero", "door", "int_pier", "int_altar", "int_board", "int_over", "int_west", "ext_hero", "ext_road_low", "ext_breach"]) assert.ok(names.includes(required), required);
  assert.deepEqual(wyrdmarkCameras(["cathedral"]).filter((c) => c.name.startsWith("ext_")), []);
  assert.ok(Object.keys(wyrdmarkSurfaces()).length > 10);
  assert.ok(wyrdmarkLook("interior").exposure > 0 && wyrdmarkLook("exterior").exposure > 0);
});

test("build: deterministic, named objects present, the cathedral builds alone", () => {
  const used = new Set<string>(), surfaces = wyrdmarkSurfaces();
  const materialFor = (key: string) => { used.add(key); const m = new THREE.MeshBasicMaterial(); m.name = key; return m; };
  const count = (root: THREE.Object3D) => { let v = 0, t = 0; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { v += m.geometry.attributes.position.count; t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } }); return { v, t }; };
  // a one-triangle stand-in for each model pack the zone lists
  const packs = Object.fromEntries(wyrdmarkModels(["cathedral"]).map((path) => [path, encodeModelPack(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), new Float32Array(6), new Uint32Array([0, 1, 2]))]));
  const first = buildWyrdmark(materialFor, ["cathedral"], packs), second = buildWyrdmark(materialFor, ["cathedral"], packs);
  assert.deepEqual(count(first.root), count(second.root));
  for (const key of used) assert.ok(surfaces[key], `surface ${key} is declared`);
  assert.equal(first.sectors.yard.children.length, 0); assert.equal(first.sectors.facade.children.length, 0);
  assert.ok(first.sectors.front.getObjectByName(NAMED.doors), "the west wall, doors and west rose are in the front sector");
  const statues = first.root.getObjectByName("wyrdmark.nave.statues") as THREE.InstancedMesh;
  assert.ok(statues.isInstancedMesh && statues.count > 10 && statues.userData.giInstanced === true);
  for (const name of [NAMED.altarStone, NAMED.pews, NAMED.stairs, NAMED.pinPier, NAMED.flames, NAMED.altar, NAMED.doors, NAMED.drop]) assert.ok(first.root.getObjectByName(name), name);
  let slabs = 0;
  first.root.traverse((o) => { if (o.name.startsWith(`${NAMED.board}.`) && (o as THREE.Mesh).isMesh) slabs += 1; });
  assert.equal(slabs, 64);
  const e5 = first.root.getObjectByName(NAMED.altarStone)!;
  assert.equal(e5.userData.altarStone, true); assert.equal(e5.userData.dark, true);
  assert.ok(first.candles.length > 100, "candles registered for flames and the bake");
  assert.ok(count(first.root).t < 1_500_000, "interior stays within the triangle budget");
});
