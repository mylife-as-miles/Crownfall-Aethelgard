// The hall's light. Its fittings (the lanterns either side of the doors, an iron chandelier in every bay, bracket
// lanterns on the piers above the gallery's walk, brass candle sconces on the cases' posts, 2.25 m above the hall's
// floor and 2.3 m above the gallery's, the candlestick on the reading table) and their flames light it through one
// clustered array of light uniforms (hall-candles.ts), so dozens of flames cost no real lights. The real lights are
// few: a hemisphere fill (cool sky over warm stone), a cool moonlight key over the front from the upper left, the
// light pouring out of the doors, one key spot that lights the doors from above and in front while the visitor is
// outside and the section asked for once inside (the moon and the last two with shadows, updated only while the
// doors move), and one accent spot without shadows:
// outside a narrow warm grazing light from below on the lintel's gilded name, inside the violet-indigo light of the
// rose window raking down the hall onto the runner.
import * as THREE from "three";
import { at, bracketLantern, box, chandelier, endZ, HALL, lantern, merge, metres, ribZ, rod, span } from "./hall-geometry";
import { bayCentre, CASE_HALF, CHANDELIER_Y, FLOOR, ROSE_Y } from "./hall-layout";
import type { CandleLights } from "./hall-candles";
import type { Flames } from "./hall-flames";

/** The key light on the doors: above the steps and in front, a little to the left. */
export const DOOR_KEY = { position: new THREE.Vector3(-1.2, FLOOR + 6.4, 4.6), target: new THREE.Vector3(0, FLOOR + 2.3, -0.3) } as const;
/** The lintel's grazing light: low in front of the doors, raking up across the frieze and its gilded name. */
export const LINTEL_GRAZE = { position: new THREE.Vector3(0, 6.12, 0.98), target: new THREE.Vector3(0, 7.2, 0.22) } as const;
/** Where the rose window's light lands: raking down the hall onto the runner, about the third bay. */
export const ROSE_POOL = { position: new THREE.Vector3(0, ROSE_Y, endZ() + 0.4), target: new THREE.Vector3(0, FLOOR, endZ() + 11.5) } as const;
/** The rose window's colour, violet-indigo (the game's eclipse), for its light and the shaft in the air. */
export const ROSE_LIGHT = "#6b52c8";
/** The candle sconces on the cases' inner posts: the flame this far above the hall's floor, and the gallery's. */
export const SCONCE = { floor: 2.25, gallery: 2.3 } as const;

/** A candle-like light: position, reach, intensity, and the lamp (bay) it belongs to: -1 always lit, -2 the lanterns outside. */
export interface CandleSource { position: THREE.Vector3; reach: number; intensity: number; lamp: number }

export interface FittingParts {
  iron: THREE.BufferGeometry[];
  wax: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  /** The sconces' brass, drawn with the hall's bronze. */
  brass: THREE.BufferGeometry[];
  flames: THREE.Vector3[];
  flameLamps: number[];
  flameStrength: number[];
  lights: CandleSource[];
}

/** A candle sconce on a post, built for the left wall (+x toward the aisle), its back on the post's face: brass and wax. */
function sconce(height: number): { brass: THREE.BufferGeometry; wax: THREE.BufferGeometry; flame: THREE.Vector3 } {
  const reach = 0.16, cup = 0.03;
  const curl = new THREE.CatmullRomCurve3([new THREE.Vector3(0.01, 0.07, 0), new THREE.Vector3(0.05, -0.02, 0), new THREE.Vector3(0.11, -0.05, 0), new THREE.Vector3(reach, -0.012, 0)]);
  const brass = merge([
    // The backplate: a tall shield with a bead at its foot.
    metres(new THREE.CylinderGeometry(0.035, 0.03, 0.012, 16, 1).rotateZ(Math.PI / 2).scale(1, 2.6, 1), 0.2, 0.2),
    at(new THREE.SphereGeometry(0.012, 8, 6), 0.008, -0.09, 0),
    metres(new THREE.TubeGeometry(curl, 12, 0.007, 6), 0.3, 0.05),
    at(metres(new THREE.CylinderGeometry(0.046, 0.03, 0.01, 18), 0.3, 0.01), reach, -0.008, 0),
    at(metres(new THREE.CylinderGeometry(0.021, 0.017, cup, 14), 0.15, cup), reach, cup / 2, 0),
  ]);
  const wax = at(metres(new THREE.CylinderGeometry(0.015, 0.017, height, 10), 0.1, height), reach, cup + height / 2, 0);
  return { brass, wax, flame: new THREE.Vector3(reach, cup + height, 0) };
}

/** The fittings' geometry and their flames: the lanterns outside, the chandeliers, the pier lanterns, the cases' sconces. */
export function fittings(): FittingParts {
  const out: FittingParts = { iron: [], wax: [], glass: [], brass: [], flames: [], flameLamps: [], flameStrength: [], lights: [] };
  const { iron, wax, glass, brass, flames, flameLamps, flameStrength, lights } = out;
  const outside = lantern();
  for (const side of [-1, 1]) {
    const x = side * 4.05;
    iron.push(at(outside.frame.clone(), x, 3.38, 0.62));
    iron.push(merge([span(-0.11, -0.16, -0.02, 0.11, 0.16, 0.03, "y"), at(box(0.035, 0.035, 0.62, "z"), 0, 0.14, 0.32),
      at(rod(0.013, 0.42, 6), 0, -0.04, 0.17, -0.95), at(rod(0.01, 0.12, 6), 0, 0.08, 0.6)]).translate(x, 3.76, 0));
    glass.push(at(outside.glass.clone(), x, 3.38, 0.62));
    // Kept below the doors' own light, so the eye goes to the doors and the name over them, not the lanterns.
    lights.push({ position: new THREE.Vector3(x, 3.38, 0.95), reach: 5, intensity: 7.7, lamp: -2 });
  }
  const hanging = chandelier();
  for (let k = 0; k < HALL.bays; k++) {
    const zc = bayCentre(k);
    const crown = FLOOR + HALL.springing + HALL.half - 0.05;
    iron.push(at(hanging.iron.clone(), 0, CHANDELIER_Y, zc), at(rod(0.012, crown - CHANDELIER_Y - 0.8, 5), 0, (crown + CHANDELIER_Y + 0.8) / 2, zc));
    wax.push(at(hanging.candles.clone(), 0, CHANDELIER_Y, zc));
    for (const f of hanging.flames) { flames.push(f.clone().add(new THREE.Vector3(0, CHANDELIER_Y, zc))); flameLamps.push(k); flameStrength.push(6); }
  }
  // Pier lanterns, high enough to walk under on the gallery.
  const pier = bracketLantern();
  for (let k = 1; k < HALL.bays; k++) for (const side of [-1, 1]) {
    const piece = pier.iron.clone(), pane = pier.glass.clone();
    if (side > 0) { piece.rotateY(Math.PI); pane.rotateY(Math.PI); }
    const x = side * (HALL.half - 0.62), y = HALL.gallery + FLOOR + 2.15;
    iron.push(at(piece, x, y, ribZ(k)));
    glass.push(at(pane, x, y, ribZ(k)));
    lights.push({ position: new THREE.Vector3(x - side * 0.3, y - 0.05, ribZ(k)), reach: 5, intensity: 6, lamp: k - 1 });
  }
  // Candle sconces on the cases' two inner posts in every bay, on the hall's floor and on the gallery: they light the
  // shelves beside them and stand clear above the eye (the rolling ladder's bay keeps its left posts clear).
  for (let k = 0; k < HALL.bays; k++) for (const side of [-1, 1]) for (const z of [-CASE_HALF / 3, CASE_HALF / 3]) for (const level of [0, HALL.gallery]) {
    if (k === 0 && side < 0 && level === 0) continue;
    const height = 0.12 + ((k * 7 + (side + 1) * 3 + Math.round(z * 10) + level) % 4) * 0.012;
    const piece = sconce(height);
    const flameAbove = level ? SCONCE.gallery : SCONCE.floor;
    const y = FLOOR + level + flameAbove - piece.flame.y;
    const x = side * (HALL.caseFront - 0.02), zz = bayCentre(k) + z;
    for (const geometry of [piece.brass, piece.wax]) { if (side > 0) geometry.rotateY(Math.PI); geometry.translate(x, y, zz); }
    brass.push(piece.brass);
    wax.push(piece.wax);
    flames.push(new THREE.Vector3(x - side * piece.flame.x, y + piece.flame.y, zz));
    flameLamps.push(k);
    flameStrength.push(level ? 1.6 : 1.8);
  }
  return out;
}

export interface HallLighting {
  readonly fill: THREE.HemisphereLight;
  readonly moon: THREE.DirectionalLight;
  readonly spill: THREE.SpotLight;
  /** Lights the doors from above and in front outside; the section asked for inside. */
  readonly key: THREE.SpotLight;
  /** Candles, lanterns and their flames for a moment: `lamp(k)` is bay k's level, `outside` the lanterns'. */
  light(time: number, lamp: (k: number) => number, outsideLevel: number): void;
  /** Aims the key light at the doors (outside) or a section (inside). */
  aim(target: "doors" | { x: number; z: number; side: number }): void;
  /** The accent: the lintel's grazing light while outside (with the lanterns' `level`), the rose window's light inside. */
  accent(inside: number, level: number): void;
}

export interface LightingInputs {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  readonly quality: "low" | "medium" | "high";
  readonly candles: CandleLights;
  readonly flames: Flames;
  readonly flamePoints: readonly THREE.Vector3[];
  readonly flameLamps: readonly number[];
  readonly flameStrength: readonly number[];
  readonly sources: readonly CandleSource[];
  readonly lanternHalos: readonly THREE.Sprite[];
  readonly glass: THREE.MeshBasicMaterial;
  readonly doorSource: THREE.Vector3;
}

const smooth01 = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export function createLighting(input: LightingInputs): HallLighting {
  const { scene, renderer, quality, candles, flames, flamePoints, flameLamps, flameStrength, sources, lanternHalos, glass } = input;
  const fill = new THREE.HemisphereLight(0x3a3f4a, 0x1c130b, 0.2);
  scene.add(fill);
  // Moonlight, about 7000 K and bluer for the night, the front's key from the upper left.
  const moon = new THREE.DirectionalLight(0x8aa3da, 0);
  moon.position.set(-9, 15, 10);
  moon.target.position.set(0, 3, 0);
  const shadowSize = quality === "high" ? 2048 : 1024;
  // Shadowed, so the front's own stone keeps it out of the hall: only the doorway lets a little of it in.
  moon.castShadow = quality !== "low";
  moon.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 64 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -0.0006;
  // Drawn once, when the hall is built (the front's stone does not move): the doors' swing redraws only the other two.
  moon.shadow.autoUpdate = false;
  moon.shadow.needsUpdate = true;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);
  const spill = new THREE.SpotLight(0xffb36b, 0, 0, 0.62, 0.65, 2);
  spill.position.copy(input.doorSource);
  spill.target.position.set(0, 0, 9);
  spill.castShadow = quality !== "low";
  spill.shadow.mapSize.set(shadowSize, shadowSize);
  spill.shadow.bias = -0.0004;
  spill.shadow.normalBias = 0.02;
  spill.shadow.camera.near = 2;
  spill.shadow.camera.far = 40;
  scene.add(spill, spill.target);
  const key = new THREE.SpotLight(0xffc68a, 0, 0, 0.5, 0.75, 2);
  key.castShadow = quality !== "low";
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.015;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 14;
  scene.add(key, key.target);
  const accent = new THREE.SpotLight(0xffb46b, 0, 0, 0.42, 0.7, 2);
  accent.castShadow = false;
  scene.add(accent, accent.target);
  const graze = new THREE.Color(0xffb46b), rose = new THREE.Color(ROSE_LIGHT);
  let accentAt = "";

  const flicker = (index: number, time: number) => 0.88 + 0.07 * Math.sin(time * 7.3 + index * 1.7) + 0.05 * Math.sin(time * 12.1 + index * 4.1);
  const point = new THREE.Vector3();
  let aimed = "";
  return {
    fill, moon, spill, key,
    light(time, lamp, outsideLevel) {
      const levelOf = (k: number) => (k === -2 ? outsideLevel : k === -1 ? 1 : lamp(k));
      flamePoints.forEach((flame, index) => {
        const level = levelOf(flameLamps[index]);
        flames.setLevel(index, level);
        candles.set(index, point.copy(flame).setY(flame.y + 0.085), flameStrength[index] * level * (0.94 + 0.045 * Math.sin(time * 7.1 + index) + 0.025 * Math.sin(time * 13.7 + index)));
      });
      const offset = flamePoints.length;
      sources.forEach((source, index) => {
        candles.set(offset + index, source.position, source.intensity * levelOf(source.lamp) * flicker(index, time));
      });
      candles.update();
      flames.update(time);
      for (const sprite of lanternHalos) (sprite.material as THREE.SpriteMaterial).opacity = 0.07 * outsideLevel * flicker(3, time);
      const glow = Math.max(0.15, outsideLevel) * 0.8;
      glass.color.setRGB(1.15 * glow, 0.78 * glow, 0.4 * glow);
    },
    accent(inside, level) {
      // Crossed over at the threshold: out to nothing, re-aimed, then in.
      const out = 1 - smooth01(inside / 0.5), within = smooth01((inside - 0.5) / 0.5);
      const at = inside < 0.5 ? "lintel" : "rose";
      if (at !== accentAt) {
        accentAt = at;
        const place = at === "lintel" ? LINTEL_GRAZE : ROSE_POOL;
        accent.position.copy(place.position);
        accent.target.position.copy(place.target);
        accent.target.updateMatrixWorld();
        // Close under the entablature and wide, so no edge of a cone shows: only the architrave, the frieze with its
        // name and the cornice's soffit face it, brightest at the middle.
        accent.angle = at === "lintel" ? 1.35 : 0.16;
        accent.penumbra = at === "lintel" ? 1 : 0.8;
        accent.color.copy(at === "lintel" ? graze : rose);
      }
      accent.intensity = at === "lintel" ? 20 * out * Math.max(0.3, level) : 900 * within;
    },
    aim(target) {
      const name = target === "doors" ? "doors" : `${target.x},${target.z},${target.side}`;
      if (name === aimed) return;
      aimed = name;
      if (target === "doors") {
        // Above and in front of the doors, a little to the left, so the panels and the medallions model.
        key.color.set(0xffe2bc);
        key.angle = 0.42;
        key.penumbra = 0.8;
        key.position.copy(DOOR_KEY.position);
        key.target.position.copy(DOOR_KEY.target);
      } else {
        key.color.set(0xffd2a0);
        // Narrow enough to leave the bay's piers to the candles: the section's books are the brightest thing in view.
        key.angle = 0.38;
        key.penumbra = 0.9;
        key.position.set(-target.side * 0.6, FLOOR + 4.1, target.z + 1.4);
        key.target.position.set(target.side * HALL.caseFront, FLOOR + 1.4, target.z);
      }
      key.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    },
  };
}
