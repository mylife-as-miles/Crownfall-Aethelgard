// The arenas' light shafts and film grades (web/src/scene/godRays.ts, arenaGrade.ts): every arena look carries valid
// data for both, the grades stay subtle, the committed .cube files are what the parameters give, and the quality tiers
// switch them as documented (README.md, "Post-processing").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ARENA_LOOKS, ARENA_ORDER, type GodRayLook } from "../../web/src/scene/arena";
import { buildLut, CUBE_SIZE, gradeColour, lutToCube, type GradeLut } from "../../web/src/scene/arenaGrade";
import { QUALITY_ORDER, QUALITY_SETTINGS } from "../../web/src/scene/quality";
import { LOOK_SETTINGS } from "../../main game/src/play/arena-look-settings";
import { arenaCubes } from "../../scripts/arena-cubes";

const finite = (value: number) => typeof value === "number" && Number.isFinite(value);
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Every arena look by name: the hall's four and the arena look's two panorama settings. */
const ARENAS: [string, GodRayLook, GradeLut][] = [
  ...ARENA_ORDER.map((id): [string, GodRayLook, GradeLut] => [`hall ${id}`, ARENA_LOOKS[id].godRays, ARENA_LOOKS[id].filmGrade]),
  ["look setting 1", LOOK_SETTINGS[1].rays, LOOK_SETTINGS[1].grade],
  ["look setting 2", LOOK_SETTINGS[2].rays, LOOK_SETTINGS[2].grade],
];

test("every arena look has light shafts with a colour, a strength, a reach, a decay, a haze and a pillar share", () => {
  for (const [name, rays] of ARENAS) {
    assert.ok(Number.isInteger(rays.color) && rays.color >= 0 && rays.color <= 0xffffff, `${name}: colour`);
    assert.ok(finite(rays.strength) && rays.strength > 0 && rays.strength <= 1.5, `${name}: strength ${rays.strength}`);
    assert.ok(finite(rays.density) && rays.density > 0 && rays.density <= 1, `${name}: density ${rays.density}`);
    assert.ok(finite(rays.decay) && rays.decay >= 0.85 && rays.decay < 1, `${name}: decay ${rays.decay}`);
    assert.ok(finite(rays.haze) && rays.haze > 0, `${name}: haze ${rays.haze}`);
    assert.ok(finite(rays.pillar) && rays.pillar >= 0 && rays.pillar <= 2, `${name}: pillar ${rays.pillar}`);
  }
  for (const setting of [1, 2] as const) assert.ok(LOOK_SETTINGS[setting].rays.spread > 1, `setting ${setting}: the glow is wider than the eclipse`);
});

test("every arena look has a film grade with sane parameters", () => {
  for (const [name, , grade] of ARENAS) {
    for (const key of ["temperature", "tint", "balance", "contrast", "pivot", "saturation", "amount"] as const) assert.ok(finite(grade[key]), `${name}: ${key}`);
    assert.ok(Math.abs(grade.temperature) <= 0.3 && Math.abs(grade.tint) <= 0.2, `${name}: white balance`);
    assert.ok(grade.contrast >= 0 && grade.contrast <= 0.2 && grade.pivot >= 0.15 && grade.pivot <= 0.6, `${name}: contrast`);
    assert.ok(grade.saturation >= 0.8 && grade.saturation <= 1.2, `${name}: saturation`);
    assert.ok(grade.amount > 0 && grade.amount <= 1, `${name}: amount`);
    for (const tint of [grade.shadows, grade.highlights]) assert.ok(finite(tint.hue) && tint.amount >= 0 && tint.amount <= 0.15, `${name}: split tone`);
    for (const move of grade.hues) {
      assert.ok(finite(move.hue) && move.width > 0 && Math.abs(move.shift) <= 20 && Math.abs(move.saturation) <= 0.2, `${name}: hue move ${JSON.stringify(move)}`);
    }
  }
});

test("each grade is subtle: it refines the split tone, never repaints the frame", () => {
  for (const [name, , grade] of ARENAS) {
    const lut = buildLut(grade, CUBE_SIZE), n = CUBE_SIZE - 1;
    // The fully saturated corners move most under any hue or saturation move; what a lit scene holds (colours short of
    // full saturation) is held to a smaller change.
    let max = 0, held = 0, sum = 0, i = 0;
    for (let b = 0; b <= n; b++) for (let g = 0; g <= n; g++) for (let r = 0; r <= n; r++, i += 3) {
      const d = Math.max(Math.abs(lut[i] - r / n), Math.abs(lut[i + 1] - g / n), Math.abs(lut[i + 2] - b / n));
      const top = Math.max(r, g, b), saturation = top ? (top - Math.min(r, g, b)) / top : 0;
      max = Math.max(max, d); sum += d;
      if (saturation < 0.7) held = Math.max(held, d);
    }
    const mean = sum / (lut.length / 3);
    assert.ok(max < 0.25, `${name}: largest change ${max.toFixed(3)}`);
    assert.ok(held < 0.18, `${name}: largest change short of full saturation ${held.toFixed(3)}`);
    assert.ok(mean < 0.055, `${name}: mean change ${mean.toFixed(3)}`);
  }
});

test("each grade keeps black black, white near white, and the grey ramp in order", () => {
  for (const [name, , grade] of ARENAS) {
    const black = gradeColour(grade, 0, 0, 0), white = gradeColour(grade, 1, 1, 1);
    assert.ok(Math.max(...black) < 0.01, `${name}: black ${black.map((v) => v.toFixed(3))}`);
    assert.ok(luma(...white) > 0.95, `${name}: white ${white.map((v) => v.toFixed(3))}`);
    let last = -1;
    for (let step = 0; step <= 32; step++) {
      const v = step / 32, y = luma(...gradeColour(grade, v, v, v));
      assert.ok(y > last - 1e-6, `${name}: grey ${v} went down`);
      assert.ok(Math.abs(y - v) < 0.08, `${name}: grey ${v} moved to ${y.toFixed(3)}`);
      last = y;
    }
  }
});

test("the grades differ: each arena has its own", () => {
  const probe = (grade: GradeLut) => [0.2, 0.5, 0.8].flatMap((v) => gradeColour(grade, v * 0.9, v, v * 1.1)).map((x) => x.toFixed(3)).join();
  const seen = new Set(ARENAS.map(([, , grade]) => probe(grade)));
  assert.equal(seen.size, ARENAS.length);
});

test("the committed .cube files are what the arenas' parameters give", () => {
  const cubes = arenaCubes();
  assert.equal(cubes.length, ARENAS.length);
  for (const cube of cubes) {
    const committed = readFileSync(new URL(`../../web/src/scene/luts/${cube.file}`, import.meta.url), "utf8");
    assert.equal(committed, cube.text, `${cube.file} is stale: run npm run luts:arena`);
    assert.equal(committed, lutToCube(cube.grade, cube.title));
    assert.match(committed, new RegExp(`^LUT_3D_SIZE ${CUBE_SIZE}$`, "m"));
    assert.equal(committed.trim().split("\n").filter((line) => /^[\d.]+ [\d.]+ [\d.]+$/.test(line)).length, CUBE_SIZE ** 3);
  }
});

test("the hall's tiers: the film grade from Medium up, the light shafts from High up", () => {
  for (const preset of QUALITY_ORDER) {
    const settings = QUALITY_SETTINGS[preset];
    assert.equal(settings.lut, preset !== "low", `${preset}: lut`);
    assert.equal(settings.godRays > 0, preset === "high" || preset === "ultra", `${preset}: shafts`);
    if (settings.lut) assert.ok(settings.postFx && settings.grade, `${preset}: the LUT rides the chain's output pass`);
  }
  assert.ok(QUALITY_SETTINGS.ultra.godRays >= QUALITY_SETTINGS.high.godRays);
});

test("the arena look's tiers switch them the same way", () => {
  const look = readFileSync(new URL("../../main game/src/play/battlefield-look.ts", import.meta.url), "utf8");
  const tier = (name: string) => {
    const line = look.split("\n").find((row) => row.trim().startsWith(`${name}: { scale:`));
    assert.ok(line, `no ${name} tier`);
    return { rays: Number(/rays: (\d+)/.exec(line!)?.[1]), lut: /lut: true/.test(line!) };
  };
  assert.deepEqual(tier("low"), { rays: 0, lut: false });
  assert.deepEqual(tier("medium"), { rays: 0, lut: true });
  assert.ok(tier("high").rays > 0 && tier("high").lut);
  assert.ok(tier("ultra").rays >= tier("high").rays && tier("ultra").lut);
  // The shafts stay out of the headset's stereo grade; the moments' colour work comes after the film grade.
  assert.match(look, /perEye = new Set\(\[[^\]]*'uRayOn'/);
  assert.ok(look.indexOf("tFilmLut, (clamp(disp") < look.indexOf("disp = moGrade(disp, vUv)"));
});
