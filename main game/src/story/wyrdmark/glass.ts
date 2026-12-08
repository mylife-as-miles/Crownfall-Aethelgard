// SPDX-License-Identifier: MIT
// Leaded stained glass, drawn once per window type with seeded randomness: small coloured quarries
// between dark lead cames, a jewelled border, and paler figure medallions. Used as the light-emitting
// face of the windows; the stone tracery in front of it is real geometry.

import * as THREE from "three";
import { Rng } from "../../../../shared/story/wyrdmark/rng";

type Kind = "apse" | "aisle" | "cler" | "rose" | "east";
// the east rose: pale violet, blue and pink, as in the interior target
const PALE: [string, number][] = [["#c9c2ea", 24], ["#a9b8ee", 22], ["#e6b9d6", 16], ["#f1eef6", 20], ["#8f9fe0", 10], ["#d99ab8", 8]];
const PALETTE: [string, number][] = [["#1b3fa8", 30], ["#2a5fd0", 14], ["#a8141c", 20], ["#d6402a", 6], ["#e9e2cf", 10], ["#f2c64a", 9], ["#6d2b8f", 6], ["#1f7a52", 5]];
const FIGURE: [string, number][] = [["#f1ead8", 34], ["#e8c9a0", 16], ["#c2222a", 16], ["#f0c040", 14], ["#3a6fd8", 12], ["#7b3fa0", 8]];

function pick(rng: Rng, table: [string, number][]): string {
  let total = 0; for (const [, w] of table) total += w;
  let r = rng.next() * total;
  for (const [c, w] of table) { r -= w; if (r <= 0) return c; }
  return table[0][0];
}
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const FIELD: [string, number][] = [["#16348f", 34], ["#1f46b4", 26], ["#2a5fd0", 12], ["#0f2670", 14], ["#7d1218", 6], ["#d9d2c0", 4], ["#c9a23a", 4]];
const GROUND: [string, number][] = [["#8f1219", 50], ["#a8141c", 26], ["#5c0c12", 16], ["#c9a23a", 8]];
const ROBE: [string, number][][] = [[["#e7e0cf", 60], ["#cfc7b4", 40]], [["#2a6b46", 60], ["#1f7a52", 40]], [["#6d2b8f", 55], ["#8a3fb0", 45]], [["#c9a23a", 60], ["#e2bd55", 40]]];

/** One lancet: a jewelled border, a blue diapered field, and stacked medallions each holding a robed, haloed figure. */
function lancet(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng, lights: number): void {
  ctx.fillStyle = "#050506"; ctx.fillRect(0, 0, w, h);
  const lw = w / lights, cell = 18;
  for (let l = 0; l < lights; l += 1) {
    const x0 = l * lw, count = Math.max(2, Math.round(h / (lw * 1.9))), medallions = Array.from({ length: count }, (_, i) => ({ cx: x0 + lw / 2, cy: h * ((i + 0.55) / count), rx: lw * 0.4, ry: (h / count) * 0.42, robe: ROBE[(i + l) % ROBE.length] }));
    for (let y = 0; y < h; y += cell) for (let x = x0; x < x0 + lw; x += cell) {
      const cx = x + cell / 2, cy = y + cell / 2, edge = Math.min(x - x0, x0 + lw - x - cell), border = edge < cell * 0.9;
      const med = medallions.find((m) => ((cx - m.cx) / m.rx) ** 2 + ((cy - m.cy) / m.ry) ** 2 < 1);
      let table = FIELD, k = rng.range(0.6, 1.1);
      if (border) table = (Math.floor(y / cell) % 2 ? [["#a8141c", 1]] : [["#c9a23a", 1]]) as [string, number][];
      else if (med) {
        const u = (cx - med.cx) / med.rx, v = (cy - med.cy) / med.ry;       // -1..1 inside the medallion
        const head = u * u + ((v + 0.52) / 0.6) ** 2 < 0.05, halo = !head && u * u + ((v + 0.52) / 0.6) ** 2 < 0.12, body = v > -0.38 && Math.abs(u) < 0.2 + (v + 0.38) * 0.42;
        table = head ? [["#e8c9a0", 1]] : halo ? [["#e2bd55", 1]] : body ? med.robe : GROUND;
        if (head || halo) k = rng.range(0.9, 1.1);
      }
      const colour = pick(rng, table), g = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, cell * 0.8);
      g.addColorStop(0, shade(colour, k * 1.1)); g.addColorStop(1, shade(colour, k * 0.82));
      ctx.fillStyle = g;
      if (med || border) ctx.fillRect(x + 1.2, y + 1.2, cell - 2.4, cell - 2.4);
      else { // diamond quarries with corner infill: the diaper of the field
        ctx.beginPath(); ctx.moveTo(cx, y + 1.2); ctx.lineTo(x + cell - 1.2, cy); ctx.lineTo(cx, y + cell - 1.2); ctx.lineTo(x + 1.2, cy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(pick(rng, FIELD), k * 0.62);
        for (const [ax, ay] of [[x + 1.2, y + 1.2], [x + cell - 1.2, y + 1.2], [x + 1.2, y + cell - 1.2], [x + cell - 1.2, y + cell - 1.2]]) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (ax < cx ? 1 : -1) * (cell / 2 - 2), ay); ctx.lineTo(ax, ay + (ay < cy ? 1 : -1) * (cell / 2 - 2)); ctx.closePath(); ctx.fill(); }
      }
    }
    ctx.fillStyle = "#040405";
    for (let y = cell * 6; y < h; y += cell * 6) ctx.fillRect(x0, y - 1.5, lw, 3);                     // saddle bars
    for (const m of medallions) { ctx.strokeStyle = "#050506"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(m.cx, m.cy, m.rx, m.ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = "#c9a23a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(m.cx, m.cy, m.rx - 4, m.ry - 4, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  // weathering: uneven dirt, darker towards the bottom
  const grime = ctx.createLinearGradient(0, 0, 0, h);
  grime.addColorStop(0, "rgba(0,0,0,0.04)"); grime.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.fillStyle = grime; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i += 1) { ctx.fillStyle = `rgba(0,0,0,${rng.range(0.04, 0.16)})`; ctx.beginPath(); ctx.ellipse(rng.range(0, w), rng.range(0, h), rng.range(8, 46), rng.range(8, 60), rng.range(0, 3), 0, Math.PI * 2); ctx.fill(); }
}

function rose(ctx: CanvasRenderingContext2D, n: number, rng: Rng, pale = false): void {
  ctx.fillStyle = "#060607"; ctx.fillRect(0, 0, n, n);
  const c = n / 2, rings = 13, sectors = 48;
  for (let r = rings - 1; r >= 0; r -= 1) for (let s = 0; s < sectors; s += 1) {
    const r0 = (r / rings) * c, r1 = ((r + 1) / rings) * c, a0 = ((s + (r % 2) * 0.5) / sectors) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / sectors;
    const light = r < 3 || (r > 6 && r < 9 && s % 4 < 2);
    ctx.fillStyle = pale ? shade(pick(rng, PALE), rng.range(0.78, 1.08)) : shade(pick(rng, light ? FIGURE : PALETTE), rng.range(0.65, 1.15));
    ctx.beginPath(); ctx.arc(c, c, r1 - 1.5, a0 + 0.006, a1 - 0.006); ctx.arc(c, c, r0 + 1.5, a1 - 0.006, a0 + 0.006, true); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 160; i += 1) { ctx.fillStyle = `rgba(0,0,0,${rng.range(0.03, 0.12)})`; ctx.beginPath(); ctx.arc(rng.range(0, n), rng.range(0, n), rng.range(8, 50), 0, Math.PI * 2); ctx.fill(); }
}

const cache = new Map<Kind, THREE.CanvasTexture>();
export function stainedGlassTexture(kind: Kind): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const canvas = document.createElement("canvas"), seed = { apse: 1201, aisle: 1307, cler: 1409, rose: 1511, east: 1613 }[kind];
  if (kind === "rose" || kind === "east") { canvas.width = canvas.height = 1024; rose(canvas.getContext("2d")!, 1024, new Rng(seed), kind === "east"); }
  else { canvas.width = kind === "apse" ? 384 : 512; canvas.height = kind === "apse" ? 2048 : 1024; lancet(canvas.getContext("2d")!, canvas.width, canvas.height, new Rng(seed), kind === "apse" ? 2 : 3); }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  cache.set(kind, t);
  return t;
}
