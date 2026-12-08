// A small geometry writer for the library: plain arrays (no Three), a local placement, a tint and an
// occlusion per vertex, and the bake that lights every vertex once. The library is drawn unlit like the
// archive: each vertex carries its static light in `color` and, in `light`, how much it takes from the
// lanterns (x), from the lamplight spilling out of the doorway (y), and from the hall's lamps (w) with the
// lamp it hangs nearest to (z), so a shader can light the lamps bay by bay with no real-time lights.

export type V3 = readonly [number, number, number];

export type LightChannel = 'static' | 'lantern' | 'spill' | 'bay';
export interface BakeLight {
  position: V3;
  /** Linear colour times strength. Channelled lights use a scalar weight; their colour lives in a uniform. */
  color: V3;
  channel: LightChannel;
  /** Distance where the light falls to half, and where it ends. */
  half: number;
  range: number;
  /** A lamp's place in the order of lighting (bay channel). */
  lamp?: number;
  /** A light shining one way (the doorway's spill): its axis; behind it nothing is lit. */
  axis?: V3;
  /** Lambert wrap: 0 is hard, 1 lights even faces turned away a little. */
  wrap?: number;
  /** Which points the light can reach (a wall between stands in for a shadow). */
  clip?(position: V3): boolean;
}

export interface BakeSpec {
  lights: readonly BakeLight[];
  /** Static light from everything else (sky, bounce), by position and normal. */
  ambient(position: V3, normal: V3): V3;
  /** Extra occlusion (0..1) by position and normal: niches, corners, the vault's height. */
  occlusion?(position: V3, normal: V3): number;
}

export interface BakedMesh {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  color: Float32Array;
  light: Float32Array;
  index: Uint32Array;
  vertices: number;
  triangles: number;
}

export class MeshWriter {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly tints: number[] = [];
  readonly occlusions: number[] = [];
  readonly indices: number[] = [];
  /** Tint (linear) and occlusion applied to the vertices written from now on. */
  tint: V3 = [1, 1, 1];
  ao = 1;
  /** The placement of what is written: a rotation (row-major 3 x 3) and a translation. */
  private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private t: [number, number, number] = [0, 0, 0];

  get vertexCount(): number { return this.positions.length / 3; }
  get triangleCount(): number { return this.indices.length / 3; }

  /** Writes `draw` placed at `origin` and turned by `yaw` about +y (and `pitch` about the turned x), then restores. */
  at(origin: V3, yaw: number, draw: () => void, pitch = 0): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Ry(yaw) * Rx(pitch)
    const r = [c, s * sp, s * cp, 0, cp, -sp, -s, c * sp, c * cp];
    this.transform(r, origin, draw);
  }

  /** Writes `draw` under a rotation (row-major 3 x 3) and translation, composed with the current placement. */
  transform(rotation: readonly number[], origin: V3, draw: () => void): void {
    const savedM = this.m, savedT = this.t, a = savedM, b = rotation;
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    const t: [number, number, number] = [
      savedT[0] + a[0] * origin[0] + a[1] * origin[1] + a[2] * origin[2],
      savedT[1] + a[3] * origin[0] + a[4] * origin[1] + a[5] * origin[2],
      savedT[2] + a[6] * origin[0] + a[7] * origin[1] + a[8] * origin[2],
    ];
    this.m = m; this.t = t;
    try { draw(); } finally { this.m = savedM; this.t = savedT; }
  }

  with(tint: V3, ao: number, draw: () => void): void {
    const saved = [this.tint, this.ao] as const;
    this.tint = tint; this.ao = ao;
    try { draw(); } finally { [this.tint, this.ao] = saved; }
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const m = this.m, t = this.t;
    this.positions.push(t[0] + m[0] * x + m[1] * y + m[2] * z, t[1] + m[3] * x + m[4] * y + m[5] * z, t[2] + m[6] * x + m[7] * y + m[8] * z);
    this.normals.push(m[0] * nx + m[1] * ny + m[2] * nz, m[3] * nx + m[4] * ny + m[5] * nz, m[6] * nx + m[7] * ny + m[8] * nz);
    this.uvs.push(u, v);
    this.tints.push(this.tint[0], this.tint[1], this.tint[2]);
    this.occlusions.push(this.ao);
    return this.vertexCount - 1;
  }

  triangle(a: number, b: number, c: number): void { this.indices.push(a, b, c); }
  quadIndices(a: number, b: number, c: number, d: number): void { this.indices.push(a, b, c, a, c, d); }

  /**
   * A planar grid from `origin` along `uAxis` (uLength) and `vAxis` (vLength), facing uAxis x vAxis, in
   * `segU` x `segV` cells. UVs are metres from `uv0` along the two axes, so textures tile at a world scale.
   */
  grid(origin: V3, uAxis: V3, vAxis: V3, uLength: number, vLength: number, segU = 1, segV = 1, uv0: readonly [number, number] = [0, 0]): void {
    const n = normalize(cross(uAxis, vAxis));
    const base = this.vertexCount;
    for (let j = 0; j <= segV; j++) {
      for (let i = 0; i <= segU; i++) {
        const a = (uLength * i) / segU, b = (vLength * j) / segV;
        this.vertex(origin[0] + uAxis[0] * a + vAxis[0] * b, origin[1] + uAxis[1] * a + vAxis[1] * b, origin[2] + uAxis[2] * a + vAxis[2] * b,
          n[0], n[1], n[2], uv0[0] + a, uv0[1] + b);
      }
    }
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const k = base + j * (segU + 1) + i;
        this.quadIndices(k, k + 1, k + segU + 2, k + segU + 1);
      }
    }
  }

  /** An axis-aligned box from (x0, y0, z0) to (x1, y1, z1). `skip` leaves faces out: 'px nx py ny pz nz'. Faces
   * longer than `cell` metres are subdivided so the bake has vertices to light. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = '', cell = 1.2): void {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const n = (length: number) => Math.max(1, Math.ceil(length / cell));
    if (!skip.includes('pz')) this.grid([x0, y0, z1], [1, 0, 0], [0, 1, 0], w, h, n(w), n(h), [x0, y0]);
    if (!skip.includes('nz')) this.grid([x1, y0, z0], [-1, 0, 0], [0, 1, 0], w, h, n(w), n(h), [-x1, y0]);
    if (!skip.includes('px')) this.grid([x1, y0, z1], [0, 0, -1], [0, 1, 0], d, h, n(d), n(h), [-z1, y0]);
    if (!skip.includes('nx')) this.grid([x0, y0, z0], [0, 0, 1], [0, 1, 0], d, h, n(d), n(h), [z0, y0]);
    if (!skip.includes('py')) this.grid([x0, y1, z1], [1, 0, 0], [0, 0, -1], w, d, n(w), n(d), [x0, -z1]);
    if (!skip.includes('ny')) this.grid([x0, y0, z0], [1, 0, 0], [0, 0, 1], w, d, n(w), n(d), [x0, z0]);
  }

  /**
   * A moulding: the 2D profile (out from the wall along +z, up) swept along x from x0 to x1 at wall depth `z`.
   * Ends are capped flat when `caps` is set.
   */
  moulding(profile: readonly (readonly [number, number])[], x0: number, x1: number, z: number, y: number, caps = true, cell = 1.2): void {
    const seg = Math.max(1, Math.ceil((x1 - x0) / cell));
    for (let k = 0; k + 1 < profile.length; k++) {
      const [d0, h0] = profile[k], [d1, h1] = profile[k + 1];
      const length = Math.hypot(d1 - d0, h1 - h0);
      if (length < 1e-6) continue;
      const base = this.vertexCount;
      // Normal of the segment: the profile goes around the moulding from the wall at the bottom to the wall at the top.
      const nz = (h1 - h0) / length, ny = -(d1 - d0) / length;
      for (let i = 0; i <= seg; i++) {
        const x = x0 + ((x1 - x0) * i) / seg;
        this.vertex(x, y + h0, z + d0, 0, ny, nz, x, 0);
        this.vertex(x, y + h1, z + d1, 0, ny, nz, x, length);
      }
      for (let i = 0; i < seg; i++) this.quadIndices(base + i * 2, base + i * 2 + 2, base + i * 2 + 3, base + i * 2 + 1);
    }
    if (!caps) return;
    for (const [x, sign] of [[x0, -1], [x1, 1]] as const) {
      const base = this.vertexCount;
      for (const [d, h] of profile) this.vertex(x, y + h, z + d, sign, 0, 0, d, h);
      const centre = this.vertex(x, y + (profile[0][1] + profile[profile.length - 1][1]) / 2, z, sign, 0, 0, 0, 0);
      for (let k = 0; k + 1 < profile.length; k++) {
        if (sign > 0) this.triangle(centre, base + k + 1, base + k); else this.triangle(centre, base + k, base + k + 1);
      }
    }
  }

  /** A cylinder about +y. */
  cylinder(x: number, y0: number, y1: number, z: number, radius: number, sides: number, caps = true, r1 = radius): void {
    const base = this.vertexCount;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.vertex(x + c * radius, y0, z + s * radius, c, 0, s, i / sides, y0);
      this.vertex(x + c * r1, y1, z + s * r1, c, 0, s, i / sides, y1);
    }
    for (let i = 0; i < sides; i++) this.quadIndices(base + i * 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
    if (!caps) return;
    for (const [y, r, sign] of [[y1, r1, 1], [y0, radius, -1]] as const) {
      if (r <= 0) continue;
      const centre = this.vertex(x, y, z, 0, sign, 0, 0.5, 0.5), ring = this.vertexCount;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        this.vertex(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, sign, 0, Math.cos(a) * r, Math.sin(a) * r);
      }
      for (let i = 0; i < sides; i++) {
        const a = ring + i, b = ring + ((i + 1) % sides);
        if (sign > 0) this.triangle(centre, b, a); else this.triangle(centre, a, b);
      }
    }
  }

  /** A solid of revolution about +y from a (radius, height) profile, bottom to top. */
  lathe(x: number, z: number, profile: readonly (readonly [number, number])[], sides: number): void {
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      const length = Math.hypot(r1 - r0, y1 - y0) || 1;
      const ny = -(r1 - r0) / length, nr = (y1 - y0) / length;
      const base = this.vertexCount;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        this.vertex(x + c * r0, y0, z + s * r0, c * nr, ny, s * nr, i / sides, y0);
        this.vertex(x + c * r1, y1, z + s * r1, c * nr, ny, s * nr, i / sides, y1);
      }
      for (let i = 0; i < sides; i++) this.quadIndices(base + i * 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
    }
  }

  /** A raised panel on a face looking +z at depth z: a bevelled field rising `rise` from a w x h recess. */
  raisedPanel(cx: number, cy: number, z: number, w: number, h: number, bevel: number, rise: number): void {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    const fx0 = x0 + bevel, fx1 = x1 - bevel, fy0 = y0 + bevel, fy1 = y1 - bevel, fz = z + rise;
    const slope = Math.hypot(bevel, rise), nb = bevel / slope, nr = rise / slope;
    const quad = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
      const k = this.vertexCount;
      for (const p of [a, b, c, d]) this.vertex(p[0], p[1], p[2], n[0], n[1], n[2], p[0], p[1]);
      this.quadIndices(k, k + 1, k + 2, k + 3);
    };
    quad([fx0, fy0, fz], [fx1, fy0, fz], [fx1, fy1, fz], [fx0, fy1, fz], [0, 0, 1]);
    quad([x0, y0, z], [x1, y0, z], [fx1, fy0, fz], [fx0, fy0, fz], [0, -nr, nb]);
    quad([fx0, fy1, fz], [fx1, fy1, fz], [x1, y1, z], [x0, y1, z], [0, nr, nb]);
    quad([x0, y1, z], [x0, y0, z], [fx0, fy0, fz], [fx0, fy1, fz], [-nr, 0, nb]);
    quad([fx1, fy1, fz], [fx1, fy0, fz], [x1, y0, z], [x1, y1, z], [nr, 0, nb]);
  }

  /**
   * Strokes on a face looking +z at depth z: each polyline (x, y metres) becomes a raised bar `width` wide and
   * `height` proud, with an octagonal stud at every joint for round joins.
   */
  strokes(lines: readonly (readonly (readonly [number, number])[])[], z: number, width: number, height: number): void {
    const half = width / 2;
    for (const line of lines) {
      for (let k = 0; k + 1 < line.length; k++) {
        const [ax, ay] = line[k], [bx, by] = line[k + 1];
        const length = Math.hypot(bx - ax, by - ay);
        if (length < 1e-5) continue;
        const tx = (bx - ax) / length, ty = (by - ay) / length, px = -ty * half, py = tx * half;
        const corners: [number, number][] = [[ax + px, ay + py], [bx + px, by + py], [bx - px, by - py], [ax - px, ay - py]];
        const top = this.vertexCount;
        for (const [x, y] of corners) this.vertex(x, y, z + height, 0, 0, 1, x, y);
        this.quadIndices(top + 3, top + 2, top + 1, top);
        if (this.indices.length && orientation(corners) > 0) this.indices.splice(this.indices.length - 6, 6, top, top + 1, top + 2, top, top + 2, top + 3);
        for (let side = 0; side < 4; side++) {
          const [x0, y0] = corners[side], [x1, y1] = corners[(side + 1) % 4];
          const ex = x1 - x0, ey = y1 - y0, el = Math.hypot(ex, ey) || 1;
          let nx = ey / el, ny = -ex / el;
          const mx = (x0 + x1) / 2 - (ax + bx) / 2, my = (y0 + y1) / 2 - (ay + by) / 2;
          if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
          const k = this.vertexCount;
          this.vertex(x0, y0, z, nx, ny, 0, x0, 0); this.vertex(x1, y1, z, nx, ny, 0, x1, 0);
          this.vertex(x1, y1, z + height, nx, ny, 0, x1, height); this.vertex(x0, y0, z + height, nx, ny, 0, x0, height);
          if (nx * (y1 - y0) - ny * (x1 - x0) > 0) this.quadIndices(k, k + 1, k + 2, k + 3); else this.quadIndices(k, k + 3, k + 2, k + 1);
        }
      }
      for (const [x, y] of line) this.stud(x, y, z, half, height * 1.02);
    }
  }

  /** A short octagonal post standing on a face looking +z. */
  stud(x: number, y: number, z: number, radius: number, height: number, sides = 8): void {
    const top = this.vertex(x, y, z + height, 0, 0, 1, x, y), ring = this.vertexCount;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.vertex(x + c * radius, y + s * radius, z + height, 0, 0, 1, x + c * radius, y + s * radius);
    }
    for (let i = 0; i < sides; i++) this.triangle(top, ring + i, ring + ((i + 1) % sides));
    const wall = this.vertexCount;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.vertex(x + c * radius, y + s * radius, z, c, s, 0, i / sides, 0);
      this.vertex(x + c * radius, y + s * radius, z + height, c, s, 0, i / sides, height);
    }
    for (let i = 0; i < sides; i++) this.quadIndices(wall + i * 2, wall + i * 2 + 2, wall + i * 2 + 3, wall + i * 2 + 1);
  }

  /** A ring (a half-round moulding) on a face looking +z, of mean radius `radius` and bar radius `bar`. */
  ring(cx: number, cy: number, z: number, radius: number, bar: number, sides = 28, steps = 4): void {
    const base = this.vertexCount;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (let j = 0; j <= steps; j++) {
        const t = (j / steps) * Math.PI, rr = radius - Math.cos(t) * bar, h = Math.sin(t) * bar;
        this.vertex(cx + c * rr, cy + s * rr, z + h, -Math.cos(t) * c, -Math.cos(t) * s, Math.sin(t), i / sides, j / steps);
      }
    }
    for (let i = 0; i < sides; i++) {
      for (let j = 0; j < steps; j++) {
        const k = base + i * (steps + 1) + j;
        this.quadIndices(k, k + 1, k + steps + 2, k + steps + 1);
      }
    }
  }

  /** A box of size (sx, sy, sz) centred at `c` along three orthonormal axes (no subdivision). */
  orientedBox(c: V3, ax: V3, ay: V3, az: V3, sx: number, sy: number, sz: number): void {
    const corner = (u: number, v: number, w: number): [number, number, number] => [
      c[0] + ax[0] * u * sx / 2 + ay[0] * v * sy / 2 + az[0] * w * sz / 2,
      c[1] + ax[1] * u * sx / 2 + ay[1] * v * sy / 2 + az[1] * w * sz / 2,
      c[2] + ax[2] * u * sx / 2 + ay[2] * v * sy / 2 + az[2] * w * sz / 2,
    ];
    const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
    this.grid(corner(-1, -1, 1), ax, ay, sx, sy, 1, 1);
    this.grid(corner(1, -1, -1), neg(ax), ay, sx, sy, 1, 1);
    this.grid(corner(1, -1, 1), neg(az), ay, sz, sy, 1, 1);
    this.grid(corner(-1, -1, -1), az, ay, sz, sy, 1, 1);
    this.grid(corner(-1, 1, 1), ax, neg(az), sx, sz, 1, 1);
    this.grid(corner(-1, -1, -1), ax, az, sx, sz, 1, 1);
  }

  /**
   * An arch rib across the aisle in the plane z = zc: a semicircle about (0, spring) between radii r0 (the
   * intrados, facing the centre) and r1, `width` deep along z, in `segments` voussoirs.
   */
  rib(zc: number, spring: number, r0: number, r1: number, width: number, segments: number): void {
    const z0 = zc - width / 2, z1 = zc + width / 2;
    const point = (r: number, a: number): [number, number] => [Math.cos(a) * r, spring + Math.sin(a) * r];
    const base = this.vertexCount;
    // Intrados (facing the centre), then both faces.
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI, [x, y] = point(r0, a), c = Math.cos(a), s = Math.sin(a);
      this.vertex(x, y, z0, -c, -s, 0, a * r0, z0);
      this.vertex(x, y, z1, -c, -s, 0, a * r0, z1);
    }
    for (let i = 0; i < segments; i++) { const k = base + i * 2; this.quadIndices(k, k + 1, k + 3, k + 2); }
    for (const [z, nz] of [[z1, 1], [z0, -1]] as const) {
      const face = this.vertexCount;
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI, [x0, y0] = point(r0, a), [x1, y1] = point(r1, a);
        this.vertex(x0, y0, z, 0, 0, nz, x0, y0); this.vertex(x1, y1, z, 0, 0, nz, x1, y1);
      }
      for (let i = 0; i < segments; i++) {
        const k = face + i * 2;
        if (nz > 0) this.quadIndices(k, k + 1, k + 3, k + 2); else this.quadIndices(k, k + 2, k + 3, k + 1);
      }
    }
  }

  /** The inside of a barrel vault about (0, spring) of radius r, from z0 to z1, facing its axis. */
  vault(spring: number, radius: number, z0: number, z1: number, segments: number, zSegments: number): void {
    const base = this.vertexCount;
    for (let j = 0; j <= zSegments; j++) {
      const z = z0 + ((z1 - z0) * j) / zSegments;
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI, c = Math.cos(a), s = Math.sin(a);
        this.vertex(c * radius, spring + s * radius, z, -c, -s, 0, a * radius, z);
      }
    }
    for (let j = 0; j < zSegments; j++) {
      for (let i = 0; i < segments; i++) {
        const k = base + j * (segments + 1) + i;
        this.quadIndices(k, k + segments + 1, k + segments + 2, k + 1);
      }
    }
  }

  /**
   * A wall at depth z, facing +z (or -z when `facing` is -1): the rectangle from x0..x1, y0..y1 with a round
   * head (semicircle about (0, y1) of radius `head`, 0 for none), less a rectangular hole.
   */
  wall(z: number, facing: 1 | -1, x0: number, x1: number, y0: number, y1: number, head: number, hole: { x0: number; x1: number; y0: number; y1: number } | null, cell = 0.9): void {
    const columns = Math.max(1, Math.ceil((x1 - x0) / cell)), rows = Math.max(1, Math.ceil((y1 - y0) / cell));
    const xs = Array.from({ length: columns + 1 }, (_, i) => x0 + ((x1 - x0) * i) / columns);
    const ys = Array.from({ length: rows + 1 }, (_, j) => y0 + ((y1 - y0) * j) / rows);
    if (hole) { xs.push(hole.x0, hole.x1); ys.push(hole.y0, hole.y1); }
    const ux = [...new Set(xs.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
    const uy = [...new Set(ys.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
    const cellQuad = (ax: number, bx: number, ay: number, by: number, ty0 = ay, ty1 = by) => {
      const k = this.vertexCount;
      const u = (x: number) => facing * x;
      this.vertex(ax, ay, z, 0, 0, facing, u(ax), ay); this.vertex(bx, ty0, z, 0, 0, facing, u(bx), ty0);
      this.vertex(bx, ty1, z, 0, 0, facing, u(bx), ty1); this.vertex(ax, by, z, 0, 0, facing, u(ax), by);
      if (facing > 0) this.quadIndices(k, k + 1, k + 2, k + 3); else this.quadIndices(k, k + 3, k + 2, k + 1);
    };
    for (let j = 0; j + 1 < uy.length; j++) {
      for (let i = 0; i + 1 < ux.length; i++) {
        const cx = (ux[i] + ux[i + 1]) / 2, cy = (uy[j] + uy[j + 1]) / 2;
        if (hole && cx > hole.x0 && cx < hole.x1 && cy > hole.y0 && cy < hole.y1) continue;
        cellQuad(ux[i], ux[i + 1], uy[j], uy[j + 1]);
      }
    }
    if (head <= 0) return;
    // The lunette: columns from y1 up to the circle.
    const top = (x: number) => y1 + Math.sqrt(Math.max(0, head * head - x * x));
    const steps = Math.max(4, Math.ceil((2 * head) / (cell * 0.6)));
    for (let i = 0; i < steps; i++) {
      const ax = -head + (2 * head * i) / steps, bx = -head + (2 * head * (i + 1)) / steps;
      const rowsUp = Math.max(1, Math.ceil(head / cell));
      for (let j = 0; j < rowsUp; j++) {
        const f0 = j / rowsUp, f1 = (j + 1) / rowsUp;
        const k = this.vertexCount, u = (x: number) => facing * x;
        const ya0 = y1 + (top(ax) - y1) * f0, ya1 = y1 + (top(ax) - y1) * f1, yb0 = y1 + (top(bx) - y1) * f0, yb1 = y1 + (top(bx) - y1) * f1;
        this.vertex(ax, ya0, z, 0, 0, facing, u(ax), ya0); this.vertex(bx, yb0, z, 0, 0, facing, u(bx), yb0);
        this.vertex(bx, yb1, z, 0, 0, facing, u(bx), yb1); this.vertex(ax, ya1, z, 0, 0, facing, u(ax), ya1);
        if (facing > 0) this.quadIndices(k, k + 1, k + 2, k + 3); else this.quadIndices(k, k + 3, k + 2, k + 1);
      }
    }
  }

  /** One quad with explicit UVs (corners counter-clockwise seen from the front). */
  quadUv(corners: readonly V3[], uvs: readonly (readonly [number, number])[]): void {
    const n = normalize(cross([corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]],
      [corners[3][0] - corners[0][0], corners[3][1] - corners[0][1], corners[3][2] - corners[0][2]]));
    const k = this.vertexCount;
    corners.forEach((p, i) => this.vertex(p[0], p[1], p[2], n[0], n[1], n[2], uvs[i][0], uvs[i][1]));
    this.quadIndices(k, k + 1, k + 2, k + 3);
  }

  /** A torus about +y (a horizontal ring) of mean radius `radius` and bar radius `bar` at height y. */
  torus(x: number, y: number, z: number, radius: number, bar: number, sides = 20, steps = 6): void {
    const profile: [number, number][] = [];
    for (let j = 0; j <= steps; j++) { const t = -Math.PI / 2 + (j / steps) * Math.PI * 2; profile.push([radius + Math.cos(t) * bar, y + Math.sin(t) * bar]); }
    this.lathe(x, z, profile, sides);
  }

  /** A UV sphere. */
  sphere(x: number, y: number, z: number, radius: number, sides = 12, rings = 8): void {
    const profile: [number, number][] = [];
    for (let j = 0; j <= rings; j++) { const t = -Math.PI / 2 + (j / rings) * Math.PI; profile.push([Math.max(1e-4, Math.cos(t) * radius), y + Math.sin(t) * radius]); }
    this.lathe(x, z, profile, sides);
  }

  /** Appends another writer's vertices as they are. */
  append(other: MeshWriter): void {
    const offset = this.vertexCount;
    this.positions.push(...other.positions); this.normals.push(...other.normals); this.uvs.push(...other.uvs);
    this.tints.push(...other.tints); this.occlusions.push(...other.occlusions);
    for (const index of other.indices) this.indices.push(index + offset);
  }
}

const orientation = (corners: readonly (readonly [number, number])[]): number => {
  let area = 0;
  for (let i = 0; i < corners.length; i++) {
    const [x0, y0] = corners[i], [x1, y1] = corners[(i + 1) % corners.length];
    area += x0 * y1 - x1 * y0;
  }
  return area;
};

export function cross(a: V3, b: V3): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function normalize(v: V3): [number, number, number] {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

/** The light a point with a normal takes from one baked light, as a scalar weight. */
export function lightWeight(light: BakeLight, p: V3, n: V3): number {
  const dx = light.position[0] - p[0], dy = light.position[1] - p[1], dz = light.position[2] - p[2];
  const distance = Math.hypot(dx, dy, dz);
  if (distance >= light.range) return 0;
  const lx = dx / (distance || 1), ly = dy / (distance || 1), lz = dz / (distance || 1);
  const wrap = light.wrap ?? 0.15;
  const lambert = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * lz + wrap) / (1 + wrap));
  const falloff = 1 / (1 + (distance / light.half) ** 2);
  const window = (1 - (distance / light.range) ** 4) ** 2;
  let cone = 1;
  if (light.axis) cone = Math.max(0, -(lx * light.axis[0] + ly * light.axis[1] + lz * light.axis[2]));
  return lambert * falloff * window * cone;
}

/** Lights every vertex of `writer` once. */
export function bake(writer: MeshWriter, spec: BakeSpec): BakedMesh {
  const count = writer.vertexCount;
  const color = new Float32Array(count * 3), light = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const p: V3 = [writer.positions[i * 3], writer.positions[i * 3 + 1], writer.positions[i * 3 + 2]];
    const n: V3 = [writer.normals[i * 3], writer.normals[i * 3 + 1], writer.normals[i * 3 + 2]];
    const ambient = spec.ambient(p, n);
    let r = ambient[0], g = ambient[1], b = ambient[2], lantern = 0, spill = 0, bay = 0, bayWeighted = 0;
    for (const source of spec.lights) {
      if (source.clip && !source.clip(p)) continue;
      const w = lightWeight(source, p, n);
      if (w <= 0) continue;
      if (source.channel === 'static') { r += source.color[0] * w; g += source.color[1] * w; b += source.color[2] * w; }
      else {
        const strength = w * (source.color[0] * 0.3 + source.color[1] * 0.55 + source.color[2] * 0.15);
        if (source.channel === 'lantern') lantern += strength;
        else if (source.channel === 'spill') spill += strength;
        else { bay += strength; bayWeighted += strength * (source.lamp ?? 0); }
      }
    }
    const ao = writer.occlusions[i] * (spec.occlusion ? spec.occlusion(p, n) : 1);
    const tr = writer.tints[i * 3], tg = writer.tints[i * 3 + 1], tb = writer.tints[i * 3 + 2];
    const tint = tr * 0.3 + tg * 0.55 + tb * 0.15;
    color[i * 3] = r * ao * tr; color[i * 3 + 1] = g * ao * tg; color[i * 3 + 2] = b * ao * tb;
    light[i * 4] = lantern * ao * tint;
    light[i * 4 + 1] = spill * ao * tint;
    light[i * 4 + 2] = bay > 0 ? bayWeighted / bay : 0;
    light[i * 4 + 3] = bay * ao * tint;
  }
  return {
    position: new Float32Array(writer.positions), normal: new Float32Array(writer.normals), uv: new Float32Array(writer.uvs), color, light,
    index: new Uint32Array(writer.indices), vertices: count, triangles: writer.triangleCount,
  };
}
