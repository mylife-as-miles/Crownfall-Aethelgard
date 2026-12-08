// Adapted from Proofline (github.com/mylife-as-miles/proofline), original work by Osita Miles, MIT (licenses/Proofline-Contributions-MIT.txt).
//
// The plate on the boards of the book whose leaves turn (Proofline's src/lib/art.ts): warm paper, a
// ringed sun low over a hatched sea, framed like a bookplate, drawn in the browser as an SVG data URI so
// nothing is fetched. Recoloured here to the book's shelf: the shelf's deep cloth is the ink, its pale
// cloth the wash, and the shelf's device stands in the sun. The composition shifts from book to book.
import { hashOf, seeded, SHELF_CLOTH } from "../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaShelf } from "../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "./art";

const PAPER = "#f4ecd9";
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const n = (value: number) => value.toFixed(1);

const PLATES = new Map<string, string>();

export function boardPlate(shelf: EncyclopediaShelf, id: string): string {
  const known = PLATES.get(id);
  if (known) return known;
  const [, , ink, pale] = SHELF_CLOTH[shelf];
  const random = seeded(hashOf(`board:${id}`));
  const cx = 88 + random() * 44;
  const cy = 90 + random() * 6;
  const radius = 38 + random() * 12;
  const horizon = 134 + random() * 12;
  const rays = 9 + Math.floor(random() * 5);

  let spokes = "";
  for (let i = 0; i < rays; i++) {
    const angle = Math.PI + (Math.PI * i) / (rays - 1);
    const from = radius + 7;
    const to = from + 9 + random() * 8;
    spokes += `<line x1="${n(cx + Math.cos(angle) * from)}" y1="${n(cy + Math.sin(angle) * from)}" x2="${n(cx + Math.cos(angle) * to)}" y2="${n(cy + Math.sin(angle) * to)}"/>`;
  }
  // The device sits in the sun, a little under its inner ring.
  const scale = ((radius - 9) * 1.3) / 24;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="220" height="200">
<defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<line x1="0" y1="0" x2="0" y2="6" stroke="${ink}" stroke-width="1" stroke-opacity="0.45"/></pattern></defs>
<rect width="220" height="200" fill="${PAPER}"/>
<rect width="220" height="200" fill="${pale}" opacity="0.3"/>
<rect x="0" y="${n(horizon)}" width="220" height="${n(200 - horizon)}" fill="url(#h)"/>
<line x1="0" y1="${n(horizon)}" x2="220" y2="${n(horizon)}" stroke="${ink}" stroke-width="1" stroke-opacity="0.75"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="${ink}" fill-opacity="0.12"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="none" stroke="${ink}" stroke-width="1.1" stroke-opacity="0.85"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius - 9)}" fill="none" stroke="${ink}" stroke-width="0.7" stroke-opacity="0.6"/>
<g stroke="${ink}" stroke-width="0.8" stroke-opacity="0.55">${spokes}</g>
<g transform="translate(${n(cx - 12 * scale)} ${n(cy - 12 * scale)}) scale(${n(scale)})"><path d="${devicePath(shelf)}" fill="none" stroke="${ink}" stroke-width="${n(1.5 / scale)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.85"/></g>
<rect x="9" y="9" width="202" height="182" fill="none" stroke="${ink}" stroke-width="0.8" stroke-opacity="0.45"/>
</svg>`;
  const art = uri(svg);
  PLATES.set(id, art);
  return art;
}
