// The books on the shelves. Every article of a section's shelf stands in its bay as a book in its own cloth,
// grouped by subject under paper labels on the planks' fronts and read left to right, top to bottom; unlettered
// archive volumes fill every other shelf, now and then leaning, lying in a short stack, or shown face out with
// one of the creator's cover designs. All of them are two instanced draws (the catalogue's books and the
// volumes), each instance carrying its matrix, its cloth, its spine's atlas slot and, for a face-out volume,
// its cover. The reader's record (a ribbon while reading, a gilt mark when bookmarked, a band when read) is
// three more instanced draws; the sections' plaques and the powers' banners are drawn here too.
import * as THREE from "three";
import { bookLook, bookState, hashOf, SHELF_CLOTH, sortBooks } from "../../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaCatalogue } from "../../../../../shared/chronicles/encyclopedia/catalogue";
import { categoryTitle, SHELF_TITLES } from "../../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaLibrary } from "../../../../../shared/chronicles/encyclopedia/library";
import type { EncyclopediaShelf, EncyclopediaSummary } from "../../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "../art";
import { canvasOf, SERIF, type AtlasSlot, type SpineAtlas } from "./hall-art";
import { box, HALL } from "./hall-geometry";
import { BOOK_ROWS, bayCentre, CASE_HALF, FLOOR, PIXEL, POSTS, SECTIONS, tmp } from "./hall-layout";

/** A cover from the creator's designs (covers-512x352.webp), as a UV box; none for a plain cloth cover. */
export const COVER_SLOTS: readonly AtlasSlot[] = [{ u: 0, v: 0, w: 0.5, h: 1 }, { u: 0.5, v: 0, w: 0.5, h: 1 }];
const NO_COVER: AtlasSlot = { u: 0, v: 0, w: 0, h: 0 };

export interface BookPlacement { readonly slot: AtlasSlot; readonly cloth: string; readonly matrix: THREE.Matrix4; readonly id?: string; readonly cover?: AtlasSlot }

export function bookMatrix(x: number, y: number, z: number, yaw: number, roll: number, depth: number, height: number, width: number): THREE.Matrix4 {
  tmp.position.set(x, y, z);
  tmp.quaternion.setFromEuler(tmp.euler.set(roll, yaw, 0, "YXZ"));
  tmp.scale.set(depth, height, width);
  return new THREE.Matrix4().compose(tmp.position, tmp.quaternion, tmp.scale);
}

export type Place = (along: number, up: number, inward: number, roll: number, depth: number, height: number, width: number, turn?: number) => THREE.Matrix4;

/** A place along one side of a bay's cases, as the visitor reads it: left wall toward -z, right wall toward +z. */
export function placeIn(k: number, side: -1 | 1): Place {
  const zc = bayCentre(k), zHalf = CASE_HALF;
  return (along, up, inward, roll, depth, height, width, turn = 0) => {
    const x = -HALL.caseFront - 0.006 - inward, z = zc + zHalf - along;
    return side < 0 ? bookMatrix(x, up, z, turn, roll, depth, height, width) : bookMatrix(-x, up, 2 * zc - z, Math.PI + turn, roll, depth, height, width);
  };
}

/**
 * Unlettered archive volumes along a shelf; now and then a gap with one leaning, a short stack lying flat, or
 * (where `covers` allows) a volume stood face out to show its cover.
 */
export function fillVolumes(from: number, to: number, y: number, random: () => number, atlas: SpineAtlas, place: Place, out: BookPlacement[], covers = false) {
  let s = from + 0.004 + random() * 0.03;
  const volume = () => atlas.volumes[Math.floor(random() * atlas.volumes.length)];
  while (s < to - 0.04) {
    const slot = volume();
    const width = slot.w * 2048 * PIXEL, height = slot.h * 2048 * PIXEL, depth = 0.19 + random() * 0.05;
    const roll = random();
    if (covers && roll < 0.035 && to - s > 0.3) {
      // Face out, leaning back against the case, its cover to the room.
      const lean = 0.2, cover = COVER_SLOTS[Math.floor(random() * COVER_SLOTS.length)];
      const h = height * 1.05, d = h / 1.38;
      out.push({ slot, cloth: random() < 0.5 ? "#1e2a44" : "#3a2414", cover, matrix: place(s + d / 2 + 0.01, y + (Math.cos(lean) * h) / 2, 0.06 + Math.sin(lean) * h * 0.5, -lean, d, h, width * 1.4, Math.PI / 2) });
      s += d + 0.03;
      continue;
    }
    if (roll < 0.04 && to - s > 0.32) {
      let stackY = y;
      const length = 0.26;
      const count = 3 + Math.floor(random() * 2);
      for (let k = 0; k < count; k++) {
        const slotK = volume(), thickness = slotK.w * 2048 * PIXEL;
        out.push({ slot: slotK, cloth: "#3a2616", matrix: place(s + length / 2, stackY + thickness / 2, depth / 2, Math.PI / 2 + (random() - 0.5) * 0.05, depth, length, thickness),
          cover: covers && k === count - 1 && random() < 0.5 ? COVER_SLOTS[Math.floor(random() * COVER_SLOTS.length)] : undefined });
        stackY += thickness;
      }
      s += length + 0.012;
      continue;
    }
    if (roll < 0.08 && to - s > 0.22) {
      const lean = 0.16 + random() * 0.2;
      const along = s + (Math.sin(lean) * height) / 2 + width / 2;
      out.push({ slot, cloth: "#3a2616", matrix: place(along, y + (Math.cos(lean) * height) / 2 + (Math.sin(lean) * width) / 2, depth / 2, -lean, depth, height, width) });
      s = along + (Math.sin(lean) * height) / 2 + width + 0.005;
      continue;
    }
    if (s + width > to) break;
    out.push({ slot, cloth: "#3a2616", matrix: place(s + width / 2, y + height / 2, depth / 2 + random() * 0.015, (random() - 0.5) * 0.012, depth, height, width) });
    s += width + 0.0015;
  }
}

export interface SectionLayout {
  readonly books: BookPlacement[];
  readonly volumes: BookPlacement[];
  readonly labels: { text: string; x: number; y: number; z: number; width: number; yaw: number }[];
  /** Every book's spine centre, for the reticle and for taking it down. */
  readonly spines: Map<string, THREE.Vector3>;
}

/**
 * A section's bookcase: its shelf's books by subject along the three eye-height rows, read left to right and top
 * to bottom across the bay's three cases, each subject behind its own label; archive volumes fill the rest.
 */
export function shelveSection(shelf: EncyclopediaShelf, catalogue: EncyclopediaCatalogue, atlas: SpineAtlas, out: SectionLayout, random: () => number) {
  const { bay: k, side } = SECTIONS[shelf];
  const zHalf = CASE_HALF, posts = POSTS;
  const place = placeIn(k, side);
  const runs = sortBooks(catalogue.shelf(shelf), "category").reduce<{ category: string; books: EncyclopediaSummary[] }[]>((list, item) => {
    const last = list[list.length - 1];
    if (last && last.category === item.category) last.books.push(item); else list.push({ category: item.category, books: [item] });
    return list;
  }, []);
  const segments: { row: number; from: number; to: number }[] = [];
  for (const row of BOOK_ROWS) for (let c = 0; c < 3; c++) segments.push({ row, from: posts[c] + zHalf + 0.04, to: posts[c + 1] + zHalf - 0.04 });
  let segment = 0, cursor = segments[0].from;
  const used = new Map<number, number>();
  const rowY = (index: number) => FLOOR + HALL.plinth + segments[index].row * HALL.pitch;
  const label = (text: string, from: number, to: number, index: number) => {
    const width = Math.max(0.1, Math.min(0.34, to - from));
    // On the front of the shelf's lip, just proud of it.
    const position = new THREE.Vector3().setFromMatrixPosition(place((from + to) / 2, rowY(index) - 0.015, -0.0195, 0, 1, 1, 1));
    out.labels.push({ text, x: position.x, y: position.y, z: position.z, width, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 });
  };
  for (const run of runs) {
    const width = run.books.reduce((sum, item) => sum + bookLook(item).width * PIXEL + 0.002, 0);
    // A run stays together where it fits; a long one flows on to the next segment.
    if (cursor + Math.min(width, 0.25) > segments[segment].to && segment < segments.length - 1) { segment++; cursor = segments[segment].from; }
    let labelAt = cursor;
    for (const item of run.books) {
      const look = bookLook(item), w = look.width * PIXEL, h = look.height * PIXEL;
      if (cursor + w > segments[segment].to && segment < segments.length - 1) {
        label(categoryTitle(run.category), labelAt, cursor, segment);
        used.set(segment, cursor);
        segment++; cursor = segments[segment].from; labelAt = cursor;
      }
      const depth = 0.2 + (hashOf(item.id) % 40) / 1000;
      const matrix = place(cursor + w / 2, rowY(segment) + h / 2, depth / 2, 0, depth, h, w);
      out.spines.set(item.id, new THREE.Vector3().setFromMatrixPosition(matrix).add(new THREE.Vector3(side < 0 ? depth / 2 : -depth / 2, 0, 0)));
      out.books.push({ slot: atlas.slots.get(item.id) ?? atlas.fallback.get(item.shelf)!, cloth: look.cloth, matrix, id: item.id });
      cursor += w + 0.002;
    }
    label(categoryTitle(run.category), labelAt, cursor, segment);
    used.set(segment, cursor);
    cursor += 0.045;
  }
  // Archive volumes on the section's other rows, and after the last book of each segment.
  for (let row = 0; row < HALL.rows; row++) for (let c = 0; c < 3; c++) {
    const index = BOOK_ROWS.indexOf(row);
    const from = posts[c] + zHalf + 0.04, to = posts[c + 1] + zHalf - 0.04;
    const segmentIndex = index * 3 + c;
    const start = index < 0 ? from : used.has(segmentIndex) ? used.get(segmentIndex)! + 0.05 : segmentIndex > segment ? from : to;
    if (to - start > 0.06) fillVolumes(start, to, FLOOR + HALL.plinth + row * HALL.pitch, random, atlas, place, out.volumes, index < 0);
  }
}

/** One instanced draw for many books: matrices, cloth colours, atlas slots and covers. */
export function instancedBooks(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): THREE.InstancedMesh {
  const n = Math.max(1, capacity);
  const own = geometry.clone();
  own.setAttribute("aSlot", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  own.setAttribute("aCover", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const mesh = new THREE.InstancedMesh(own, material, n);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function fillBooks(mesh: THREE.InstancedMesh, books: readonly BookPlacement[]): void {
  const slots = mesh.geometry.getAttribute("aSlot") as THREE.InstancedBufferAttribute;
  const covers = mesh.geometry.getAttribute("aCover") as THREE.InstancedBufferAttribute;
  const color = new THREE.Color();
  const n = Math.min(slots.count, books.length);
  for (let i = 0; i < n; i++) {
    const book = books[i];
    const cover = book.cover ?? NO_COVER;
    mesh.setMatrixAt(i, book.matrix);
    mesh.setColorAt(i, color.set(book.cloth));
    slots.setXYZW(i, book.slot.u, book.slot.v, book.slot.w, book.slot.h);
    covers.setXYZW(i, cover.u, cover.v, cover.w, cover.h);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  slots.needsUpdate = true;
  covers.needsUpdate = true;
  mesh.computeBoundingSphere();
}

export interface RecordMarks {
  readonly meshes: readonly THREE.InstancedMesh[];
  set(library: EncyclopediaLibrary): void;
  /** Shows one of each (for compiling their programs) or the record again. */
  warm(on: boolean): void;
}

/** The reader's record on the books: a red ribbon while reading, a gilt mark when bookmarked, a gilt band when read. */
export function recordMarks(books: readonly BookPlacement[], materials: { ribbon: THREE.Material; gilt: THREE.Material; band: THREE.Material }): RecordMarks {
  const n = books.length || 1;
  const ribbon = new THREE.InstancedMesh(box(1, 1, 1), materials.ribbon, n);
  const star = new THREE.InstancedMesh(box(1, 1, 1), materials.gilt, n);
  const band = new THREE.InstancedMesh(box(1, 1, 1), materials.band, n);
  const meshes = [ribbon, star, band];
  for (const mesh of meshes) { mesh.count = 0; mesh.frustumCulled = false; }
  let counts = [0, 0, 0];
  return {
    meshes,
    set(library) {
      let ribbons = 0, stars = 0, bands = 0;
      const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      for (const book of books) {
        const state = bookState(library, book.id!);
        book.matrix.decompose(p, q, s);
        const across = new THREE.Vector3(0.5 * s.x + 0.002, 0, 0).applyQuaternion(q);
        if (state.progress > 0.02 && state.progress < 0.97) {
          const top = new THREE.Vector3(0, s.y / 2 - 0.03, 0).applyQuaternion(q);
          ribbon.setMatrixAt(ribbons++, m.compose(p.clone().add(across).add(top), q, new THREE.Vector3(0.002, 0.11, Math.min(0.009, s.z * 0.4))));
        }
        if (state.bookmarked) {
          const near = new THREE.Vector3(0, s.y / 2 - 0.028, 0).applyQuaternion(q);
          star.setMatrixAt(stars++, m.compose(p.clone().add(across).add(near), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 4)), new THREE.Vector3(0.003, 0.012, 0.012)));
        }
        if (state.finished) {
          const foot = new THREE.Vector3(0, -s.y / 2 + 0.035, 0).applyQuaternion(q);
          band.setMatrixAt(bands++, m.compose(p.clone().add(across).add(foot), q, new THREE.Vector3(0.002, 0.004, s.z * 0.98)));
        }
      }
      counts = [ribbons, stars, bands];
      meshes.forEach((mesh, index) => { mesh.count = counts[index]; mesh.instanceMatrix.needsUpdate = true; });
    },
    warm(on) { meshes.forEach((mesh, index) => { mesh.count = on ? 1 : counts[index]; }); },
  };
}

/**
 * The hall's banners: the four powers' high on the piers, facing the aisle; and each section's own, hung from the
 * gallery's edge at 3.2 m on the pier where its bay begins, square across the aisle (one face toward the doors, one
 * toward the end wall) so its name reads to a visitor walking down the hall.
 */
export function bannerPlaces(): { shelf: EncyclopediaShelf; matrix: THREE.Matrix4 }[] {
  const banners: { shelf: EncyclopediaShelf; matrix: THREE.Matrix4 }[] = [];
  const powers: EncyclopediaShelf[] = ["aethelgard", "korvenia", "solforiz", "kwind-09"];
  let count = 0;
  for (let k = 1; k < HALL.bays; k++) for (const side of [-1, 1]) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(side * (HALL.half - 0.66), FLOOR + HALL.springing - 0.25, -HALL.wall - HALL.bay * k),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? 0 : Math.PI), new THREE.Vector3(1, 1, 1));
    banners.push({ shelf: powers[count++ % 4], matrix });
  }
  // The geometry (hall-geometry's banner) hangs from its origin, 0.78 m wide along z, facing +x: scaled to about
  // 0.66 by 0.99 m and turned square across the aisle.
  const scale = new THREE.Vector3(1, 0.62, 0.85), width = 0.78 * scale.z;
  for (const [shelf, { bay: k, side }] of Object.entries(SECTIONS) as [EncyclopediaShelf, { bay: number; side: -1 | 1 }][]) {
    const z = -HALL.wall - HALL.bay * k, x = side * (HALL.galleryEdge - 0.03 - width / 2), y = FLOOR + HALL.gallery - 0.16;
    for (const facing of [1, -1]) {
      banners.push({ shelf, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z + facing * 0.012),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -facing * Math.PI / 2), scale) });
    }
  }
  return banners;
}

/** A banner: its cloth, a gilt border, its device and its name large in gilt capitals, a swallowtail cut below. */
export function bannerCanvas(shelf: EncyclopediaShelf): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(256, 512);
  const [base, , deep] = SHELF_CLOTH[shelf];
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(256, 0); ctx.lineTo(256, 512); ctx.lineTo(128, 430); ctx.lineTo(0, 512); ctx.closePath();
  const cloth = ctx.createLinearGradient(0, 0, 256, 0);
  cloth.addColorStop(0, deep); cloth.addColorStop(0.5, base); cloth.addColorStop(1, deep);
  ctx.fillStyle = cloth;
  ctx.fill();
  ctx.strokeStyle = "#c9a25a";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = "#c9a25a";
  ctx.fillRect(0, 0, 256, 26);
  ctx.save();
  ctx.translate(128 - 60, 140 - 60);
  ctx.scale(5, 5);
  ctx.strokeStyle = "#e6c47a";
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(devicePath(shelf)));
  ctx.restore();
  // The name in gilt, as large as the cloth allows (one or two lines), with a dark edge so it reads from the aisle.
  const words = SHELF_TITLES[shelf].toUpperCase().split(/\s+/u);
  let size = 46, lines: string[] = [];
  for (; size >= 26; size -= 2) {
    ctx.font = `600 ${size}px ${SERIF}`;
    lines = [];
    for (const word of words) {
      const line = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && ctx.measureText(line).width <= 212) lines[lines.length - 1] = line; else lines.push(word);
    }
    if (lines.length <= 2 && lines.every((line) => ctx.measureText(line).width <= 212)) break;
  }
  const gilt = ctx.createLinearGradient(0, 250, 0, 380);
  gilt.addColorStop(0, "#f4d98f"); gilt.addColorStop(0.5, "#d4a84f"); gilt.addColorStop(1, "#f0cf82");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const top = 318 - ((lines.length - 1) * size * 1.1) / 2;
  lines.forEach((line, index) => {
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(20,10,4,0.55)";
    ctx.strokeText(line, 128, top + index * size * 1.1);
    ctx.fillStyle = gilt;
    ctx.fillText(line, 128, top + index * size * 1.1);
  });
  ctx.fillStyle = "#c9a25a";
  ctx.fillRect(78, top + (lines.length - 1) * size * 1.1 + size * 0.75, 100, 3);
  return canvas;
}
