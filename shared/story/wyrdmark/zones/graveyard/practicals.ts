// SPDX-License-Identifier: MIT
// Which of the graveyard's warm practicals are drawn as real-time point lights (kept after g3-ab-2-fore won). A baked per-vertex light
// cannot make a tight pool on coarse geometry (a candle cluster lit a whole tomb face evenly orange), so the clusters
// and lanterns the hero cameras see are taken OUT of the bake and lit per pixel instead, with the same inverse-square
// falloff and window as the bake. The selection is a pure function of the built kit, so the bake tool (Node) and the
// desktop zone (browser) agree on it exactly.

import type { BakedLight, Candle } from "../../kit";
import { HERO, NIGHT_LIGHT } from "./plan";

/** A real-time warm light: position, radiant intensity in the bake's units (irradiance / PI at 1 m) and its range. */
export interface LivePractical { position: [number, number, number]; color: [number, number, number]; range: number; kind: "candles" | "lantern" | "door"; sector: "yard" | "facade" }
export interface LiveSelection { lights: LivePractical[]; candles: Set<number>; baked: Set<number> }

/** How many candle clusters become lights, how far from the hero eye they may be, and the ranges. */
export const LIVE = { clusters: 10, clusterRadius: 1.5, reach: 42, candleRange: 5.5, lanternRange: 11, doorRange: 22 };

export function livePracticals(candles: readonly Candle[], lights: readonly BakedLight[]): LiveSelection {
  const eye = HERO.eye, dist = (x: number, z: number) => Math.hypot(x - eye[0], z - eye[2]);
  const order = candles.map((c, i) => i).filter((i) => candles[i].sector === "yard" && dist(candles[i].x, candles[i].z) < LIVE.reach)
    .sort((a, b) => dist(candles[a].x, candles[a].z) - dist(candles[b].x, candles[b].z) || a - b);
  const used = new Set<number>(), out: LivePractical[] = [], NL = NIGHT_LIGHT;
  for (const i of order) {
    if (used.has(i) || out.length >= LIVE.clusters) continue;
    const members = order.filter((j) => !used.has(j) && Math.hypot(candles[j].x - candles[i].x, candles[j].z - candles[i].z) < LIVE.clusterRadius);
    let w = 0, x = 0, z = 0, y = -Infinity;
    for (const j of members) { const c = candles[j]; used.add(j); w += c.power; x += c.x * c.power; z += c.z * c.power; y = Math.max(y, c.y); }
    const k = NL.candle * w;
    out.push({ position: [x / w, y + 0.06, z / w], color: [NL.candleTint[0] * k, NL.candleTint[1] * k, NL.candleTint[2] * k], range: LIVE.candleRange, kind: "candles", sector: "yard" });
  }
  const baked = new Set<number>();
  lights.forEach((l, i) => {
    const near = l.sector === "yard" && dist(l.position[0], l.position[2]) < LIVE.reach, facade = l.sector === "facade";
    if (!near && !facade) return;
    baked.add(i);
    const door = facade && l.color[0] <= 1.01 && l.color[1] < 0.6;   // the glow of the main door left ajar
    out.push({ position: [...l.position], color: [...l.color], range: door ? LIVE.doorRange : Math.min(l.radius ?? LIVE.lanternRange, LIVE.lanternRange), kind: door ? "door" : "lantern", sector: facade ? "facade" : "yard" });
  });
  return { lights: out, candles: used, baked };
}
