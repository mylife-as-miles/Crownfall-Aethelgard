// camfit: fit the int_hero pose to pixel anchors read off the target (1920x1080). No rendering.
const W = 1920, H = 1080;
function project(p, c) { // c: {x,y,z,yaw,pitch,fov} yaw>0 = left (towards -Z), pitch>0 = down
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  const f = [cp * cy, -sp, -cp * sy], r = [sy, 0, cy], u = [sp * cy, cp, -sp * sy];
  const d = [p[0] - c.x, p[1] - c.y, p[2] - c.z], dep = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], F = (H / 2) / Math.tan((c.fov * Math.PI) / 360);
  return [W / 2 + c.sx * W + (F * (d[0] * r[0] + d[2] * r[2])) / dep, H / 2 + c.sy * H - (F * (d[0] * u[0] + d[1] * u[1] + d[2] * u[2])) / dep, dep];
}
const stairFootX = Number(process.argv[2] ?? -13.12);
function err(c, show) {
  const A = [
    [[54, c.roseY, 0], [1165, 255], 2], [[54, c.roseY + c.roseR, 0], [1165, 173], 2],
    [[-8.8, 0.3, -8.8], [560, 885], 1], [[-8.8, 0.3, 8.8], [1340, 885], 1],
    [[33.2, 0, -8.8], [990, 572], 0.5], [[33.2, 0, 8.8], [1200, 572], 0.5],
    [[stairFootX, -2, -4], [700, 1070], 0.6],
  ];
  let e = 0;
  for (const [p, t, w] of A) { const q = project(p, c); if (q[2] < 0.5) return 1e9; e += w * ((q[0] - t[0]) ** 2 + (q[1] - t[1]) ** 2); if (show) console.log(p.join(","), "->", q[0].toFixed(0), q[1].toFixed(0), "want", t.join(",")); }
  return e;
}
let s = 12345; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
let best = { x: -22, y: 9.9, z: 5.4, yaw: 0.33, pitch: 0.15, fov: 76, roseY: 30, roseR: 7.6, sx: 0.1, sy: 0 }, be = err(best);
const lim = { x: [-33, -15], y: [5, 16], z: [-3, 9], yaw: [-0.02, 0.02], sx: [-0.2, 0.3], sy: [-0.25, 0.25], pitch: [-0.1, 0.17], fov: [50, 85], roseY: [24, 33], roseR: [5.6, 8.6] };
for (let it = 0; it < 400000; it += 1) {
  const k = Math.max(0.02, 1 - it / 300000), c = { ...best };
  for (const key of Object.keys(lim)) if (rnd() < 0.5) c[key] = Math.min(lim[key][1], Math.max(lim[key][0], c[key] + (rnd() - 0.5) * (lim[key][1] - lim[key][0]) * 0.3 * k));
  const e = err(c); if (e < be) { be = e; best = c; }
}
console.log(JSON.stringify(best), "rms", Math.sqrt(be / 7).toFixed(1)); err(best, true);
const cy = Math.cos(best.yaw), sy = Math.sin(best.yaw), cp = Math.cos(best.pitch), sp = Math.sin(best.pitch);
console.log("pose", [best.x, best.y, best.z, best.x + 50 * cp * cy, best.y - 50 * sp, best.z - 50 * cp * sy, best.fov, best.sx, best.sy].map((v) => v.toFixed(2)).join(","));
