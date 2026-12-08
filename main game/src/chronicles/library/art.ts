// The library's printed devices, drawn here as SVG data URIs: each shelf's device, and the
// engraved plate on a book's cover. Nothing is fetched, so no cover can come up blank, and
// the encyclopedia reads offline.
import { hashOf, seeded, SHELF_CLOTH } from "../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaShelf } from "../../../../shared/chronicles/encyclopedia/types";

const PAPER = "#efe3c8";
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const n = (value: number) => value.toFixed(1);

/** One device per shelf, drawn on a 24-unit square: a crown, a bell, a sun, a cog, a broken ring, a scroll. */
const DEVICES: Readonly<Record<EncyclopediaShelf, string>> = Object.freeze({
  aethelgard: "M4.6 17.4h14.8M5 17.4L4 8.2l4.4 3.6L12 5.6l3.6 6.2L20 8.2l-1 9.2M12 13.2c-1 1.4-1.4 2.2-1.4 2.8a1.4 1.4 0 002.8 0c0-.6-.4-1.4-1.4-2.8",
  korvenia: "M12 3.8v1.8M7.3 16.4c0-6.2 1.6-9.4 4.7-9.4s4.7 3.2 4.7 9.4zM5.6 16.4h12.8M10.4 18.6a1.7 1.7 0 003.2 0",
  solforiz: "M3.6 15.6h16.8M7.4 15.6a4.6 4.6 0 019.2 0M12 6.4v2M6.8 8.6l1.4 1.4M17.2 8.6l-1.4 1.4M4.8 12.6h1.8M17.4 12.6h1.8M6.4 18.4h11.2M9 20.6h6",
  "kwind-09": "M12 3.8l7.1 4.1v8.2L12 20.2l-7.1-4.1V7.9zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6M12 3.8v5.4M12 14.8v5.4",
  shared: "M10.6 4.2a8 8 0 00-.4 15.6M13.4 4.2a8 8 0 01.4 15.6M10.6 4.2l1.6 3.4-1.4 2.6 1.6 3.2-1.2 2.8 1 3.6",
  sources: "M7 4.8h10.4a1.9 1.9 0 010 3.8H9M7 4.8a1.9 1.9 0 00-1.9 1.9v10.6a1.9 1.9 0 001.9 1.9h10M7 4.8a1.9 1.9 0 011.9 1.9v12.6M12.2 11.6h4.4M12.2 14.6h4.4",
});

/** A shelf's device as an SVG path on a 24-unit square, for art drawn elsewhere (the library's entrance). */
export const devicePath = (shelf: EncyclopediaShelf): string => DEVICES[shelf];

/** A shelf's device in its ink on a cream disc, so it reads on cloth and on paper. */
export function deviceArt(shelf: EncyclopediaShelf, ink = SHELF_CLOTH[shelf][2]): string {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
<circle cx="12" cy="12" r="11.3" fill="#f3e9d2" stroke="${ink}" stroke-opacity="0.35" stroke-width="1"/>
<path d="${DEVICES[shelf]}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`);
}

const PLATES = new Map<string, string>();

/**
 * An engraved plate for a book's cover: warm paper, the shelf's device large in a double ring,
 * a hatched ground under a ruled horizon, framed like a bookplate. The ink is the shelf's; the
 * composition shifts a little from book to book.
 */
export function plateArt(shelf: EncyclopediaShelf, id: string): string {
  const known = PLATES.get(id);
  if (known) return known;
  const [, , ink, pale] = SHELF_CLOTH[shelf];
  const random = seeded(hashOf(`plate:${id}`));
  const cx = 92 + random() * 36, cy = 84 + random() * 10, radius = 40 + random() * 10, horizon = 138 + random() * 14;
  const rays = 10 + Math.floor(random() * 6);
  let spokes = "";
  for (let i = 0; i < rays; i++) {
    const angle = Math.PI + (Math.PI * i) / (rays - 1);
    const from = radius + 7, to = from + 8 + random() * 9;
    spokes += `<line x1="${n(cx + Math.cos(angle) * from)}" y1="${n(cy + Math.sin(angle) * from)}" x2="${n(cx + Math.cos(angle) * to)}" y2="${n(cy + Math.sin(angle) * to)}"/>`;
  }
  const scale = (radius * 1.15) / 12;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="220" height="200">
<defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<line x1="0" y1="0" x2="0" y2="6" stroke="${ink}" stroke-width="1" stroke-opacity="0.42"/></pattern></defs>
<rect width="220" height="200" fill="${PAPER}"/>
<rect width="220" height="200" fill="${pale}" opacity="0.32"/>
<rect x="0" y="${n(horizon)}" width="220" height="${n(200 - horizon)}" fill="url(#h)"/>
<line x1="0" y1="${n(horizon)}" x2="220" y2="${n(horizon)}" stroke="${ink}" stroke-width="1" stroke-opacity="0.75"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="${PAPER}" fill-opacity="0.9"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="${ink}" fill-opacity="0.08" stroke="${ink}" stroke-width="1.1" stroke-opacity="0.85"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius - 8)}" fill="none" stroke="${ink}" stroke-width="0.7" stroke-opacity="0.55"/>
<g stroke="${ink}" stroke-width="0.8" stroke-opacity="0.5">${spokes}</g>
<g transform="translate(${n(cx - 12 * scale)} ${n(cy - 12 * scale)}) scale(${n(scale)})"><path d="${DEVICES[shelf]}" fill="none" stroke="${ink}" stroke-width="${n(1.4 / Math.max(1, scale / 2.4))}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.9"/></g>
<rect x="9" y="9" width="202" height="182" fill="none" stroke="${ink}" stroke-width="0.8" stroke-opacity="0.45"/>
</svg>`;
  const art = uri(svg);
  PLATES.set(id, art);
  return art;
}
