// The entrance to the Chronicles Library, drawn here as SVG data URIs: the stone front with its
// pilasters and entablature, the two carved doors with the four powers' devices, the bookcases
// that line the hall (filled with the library's own books, in their cloths and spine styles), the
// stone arches of the vault, the end wall with its round window, and a lantern. Nothing is fetched.
// World units: the eye is at (0, 0), the floor at y = 430, the doorway 500 wide and 680 tall.
import { bookLook, hashOf, seeded, SHELF_CLOTH } from "../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaShelf, EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "./art";

const uri = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
const n = (value: number) => (Math.round(value * 10) / 10).toString();
const cache = new Map<string, string>();
const memo = (key: string, draw: () => string) => {
  let art = cache.get(key);
  if (!art) { art = uri(draw()); cache.set(key, art); }
  return art;
};

/** Mixes two #rrggbb colours. */
function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const channel = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((1 << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).slice(1)}`;
}

/** Courses of dressed stone over a box, each block a little different in tone. */
function ashlar(x0: number, y0: number, x1: number, y1: number, dark: string, light: string, seed: number, course = 78): string {
  const random = seeded(seed);
  let out = "";
  for (let y = y0, row = 0; y < y1; y += course, row++) {
    let x = x0 - (row % 2 ? 90 : 0) - random() * 60;
    while (x < x1) {
      const w = 170 + random() * 140;
      out += `<rect x="${n(x + 2)}" y="${n(y + 2)}" width="${n(w - 4)}" height="${n(course - 4)}" rx="3" fill="${mix(dark, light, random() * 0.9)}"/>`;
      // A worn highlight on the top edge of the block.
      out += `<rect x="${n(x + 5)}" y="${n(y + 3)}" width="${n(w - 10)}" height="2" fill="#fff" opacity="${n(0.03 + random() * 0.04)}"/>`;
      x += w;
    }
  }
  return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#0d0907"/>${out}`;
}

/** The stone front: courses of stone, the moulded frame of the doorway, two fluted pilasters,
 * the entablature whose frieze bears the library's name, and the steps. The doorway is left open. */
export function facadeArt(): string {
  return memo("facade", () => {
    const flutes = (cx: number) => [-24, -12, 0, 12, 24].map((dx) => `<rect x="${cx + dx - 2.5}" y="-276" width="5" height="668" rx="2.5" fill="#000" opacity=".28"/><rect x="${cx + dx + 2.5}" y="-276" width="1.4" height="668" fill="#fff" opacity=".06"/>`).join("");
    const pilaster = (cx: number) => `
<rect x="${cx - 40}" y="-282" width="80" height="682" fill="url(#pil)"/>${flutes(cx)}
<rect x="${cx - 48}" y="398" width="96" height="14" fill="#47392b"/><rect x="${cx - 52}" y="412" width="104" height="18" fill="#3b2f24"/><rect x="${cx - 48}" y="398" width="96" height="2" fill="#fff" opacity=".08"/>
<rect x="${cx - 46}" y="-296" width="92" height="14" fill="#4a3c2d"/><rect x="${cx - 52}" y="-312" width="104" height="16" fill="#53432f"/><rect x="${cx - 52}" y="-312" width="104" height="2" fill="#fff" opacity=".1"/>
<circle cx="${cx - 38}" cy="-289" r="7" fill="none" stroke="#6b5640" stroke-width="2.4"/><circle cx="${cx + 38}" cy="-289" r="7" fill="none" stroke="#6b5640" stroke-width="2.4"/>`;
    let dentils = "";
    for (let x = -484; x <= 476; x += 20) dentils += `<rect x="${x}" y="-418" width="11" height="13" fill="#3e3226"/><rect x="${x}" y="-418" width="11" height="2" fill="#fff" opacity=".06"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1300 -900 2600 1460" width="2600" height="1460">
<defs>
<linearGradient id="pil" x1="0" x2="1"><stop offset="0" stop-color="#2e251c"/><stop offset=".35" stop-color="#4b3c2c"/><stop offset=".7" stop-color="#3a2e22"/><stop offset="1" stop-color="#241d16"/></linearGradient>
<radialGradient id="lit" cx="0" cy="140" r="820" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8a5a2a" stop-opacity=".42"/><stop offset=".5" stop-color="#4a2f18" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="shade" cx="0" cy="0" r="1350" gradientUnits="userSpaceOnUse"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></radialGradient>
<linearGradient id="frieze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2e22"/><stop offset="1" stop-color="#2c231a"/></linearGradient>
<mask id="hole"><rect x="-1300" y="-900" width="2600" height="1460" fill="#fff"/><rect x="-250" y="-250" width="500" height="680" fill="#000"/></mask>
</defs>
<g mask="url(#hole)">
${ashlar(-1300, -900, 1300, 430, "#1f1913", "#3a2e23", 7)}
<rect x="-1300" y="-900" width="2600" height="1460" fill="url(#lit)"/>
<rect x="-294" y="-294" width="588" height="724" fill="#3a2e23"/>
<rect x="-294" y="-294" width="588" height="724" fill="none" stroke="#120d09" stroke-width="3"/>
<rect x="-282" y="-282" width="564" height="712" fill="none" stroke="#56452f" stroke-width="5"/>
<rect x="-272" y="-272" width="544" height="702" fill="none" stroke="#1a130d" stroke-width="4"/>
<rect x="-262" y="-262" width="524" height="692" fill="none" stroke="#b8862b" stroke-opacity=".38" stroke-width="1.5"/>
<rect x="-256" y="-256" width="512" height="686" fill="#0c0806"/>
${pilaster(-362)}${pilaster(362)}
<rect x="-470" y="-338" width="940" height="26" fill="#45372a"/><rect x="-470" y="-326" width="940" height="2" fill="#000" opacity=".35"/><rect x="-470" y="-338" width="940" height="2" fill="#fff" opacity=".07"/>
<rect x="-470" y="-404" width="940" height="66" fill="url(#frieze)"/>
<rect x="-462" y="-398" width="924" height="54" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
<circle cx="-432" cy="-371" r="13" fill="#2c231a" stroke="#6b5640" stroke-width="2"/><circle cx="-432" cy="-371" r="5" fill="#8a6a3a"/>
<circle cx="432" cy="-371" r="13" fill="#2c231a" stroke="#6b5640" stroke-width="2"/><circle cx="432" cy="-371" r="5" fill="#8a6a3a"/>
${dentils}
<rect x="-492" y="-446" width="984" height="28" fill="#4d3e2f"/><rect x="-492" y="-420" width="984" height="3" fill="#000" opacity=".5"/><rect x="-492" y="-446" width="984" height="2" fill="#fff" opacity=".1"/>
<rect x="-1300" y="430" width="2600" height="130" fill="#120d0a"/>
<rect x="-330" y="430" width="660" height="18" fill="#3b3026"/><rect x="-330" y="430" width="660" height="2" fill="#a08060" opacity=".4"/>
<rect x="-410" y="448" width="820" height="24" fill="#2f261e"/><rect x="-410" y="448" width="820" height="2" fill="#a08060" opacity=".28"/>
<rect x="-1300" y="-900" width="2600" height="1460" fill="url(#shade)"/>
${lanternBracket(-470)}${lanternBracket(470)}
</g>
</svg>`;
  });
}

const lanternBracket = (x: number) => {
  const s = x < 0 ? 1 : -1;
  return `<path d="M${x - 46 * s} -150 h${-14 * s} v58 h${14 * s} z" fill="#1c1612" stroke="#4a3d30" stroke-width="1.5"/>
<path d="M${x - 46 * s} -128 C${x - 10 * s} -128 ${x} -140 ${x} -160" fill="none" stroke="#1c1612" stroke-width="5" stroke-linecap="round"/>
<path d="M${x - 40 * s} -112 c${12 * s} -2 ${22 * s} -10 ${22 * s} -22" fill="none" stroke="#2a221b" stroke-width="3" stroke-linecap="round"/>`;
};

/** A carved door leaf: stiles, rails and two raised panels, each with a gilt medallion bearing a
 * power's device; iron strap hinges on the hinge side and a ring at the meeting edge. */
export function doorArt(side: "left" | "right"): string {
  return memo(`door:${side}`, () => {
    const devices: [EncyclopediaShelf, EncyclopediaShelf] = side === "left" ? ["aethelgard", "korvenia"] : ["solforiz", "kwind-09"];
    const panel = (x0: number, y0: number, x1: number, y1: number) => {
      const b = 15;
      return `<rect x="${x0 - 3}" y="${y0 - 3}" width="${x1 - x0 + 6}" height="${y1 - y0 + 6}" fill="#120a05"/>
<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#w)"/>
<polygon points="${x0},${y0} ${x1},${y0} ${x1 - b},${y0 + b} ${x0 + b},${y0 + b}" fill="#ffe2b0" opacity=".1"/>
<polygon points="${x0},${y0} ${x0 + b},${y0 + b} ${x0 + b},${y1 - b} ${x0},${y1}" fill="#ffe2b0" opacity=".05"/>
<polygon points="${x0},${y1} ${x0 + b},${y1 - b} ${x1 - b},${y1 - b} ${x1},${y1}" fill="#000" opacity=".36"/>
<polygon points="${x1},${y0} ${x1},${y1} ${x1 - b},${y1 - b} ${x1 - b},${y0 + b}" fill="#000" opacity=".24"/>
<rect x="${x0 + b + 7}" y="${y0 + b + 7}" width="${x1 - x0 - 2 * b - 14}" height="${y1 - y0 - 2 * b - 14}" fill="none" stroke="#c49a45" stroke-opacity=".5" stroke-width="1.3"/>
<rect x="${x0 + b + 11}" y="${y0 + b + 11}" width="${x1 - x0 - 2 * b - 22}" height="${y1 - y0 - 2 * b - 22}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1"/>`;
    };
    const medallion = (cx: number, cy: number, shelf: EncyclopediaShelf) => {
      let dots = "";
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        dots += `<circle cx="${n(cx + Math.cos(a) * 66)}" cy="${n(cy + Math.sin(a) * 66)}" r="1.8" fill="#c49a45" opacity=".55"/>`;
      }
      const path = devicePath(shelf);
      const at = (dx: number) => `translate(${n(cx - 39 + dx)} ${n(cy - 39 + dx)}) scale(3.25)`;
      return `${dots}<circle cx="${cx + 2}" cy="${cy + 3}" r="58" fill="#000" opacity=".45"/>
<circle cx="${cx}" cy="${cy}" r="58" fill="url(#boss)" stroke="url(#gilt)" stroke-width="3"/>
<circle cx="${cx}" cy="${cy}" r="49" fill="none" stroke="#c49a45" stroke-opacity=".45" stroke-width="1.2"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path transform="${at(1.6)}" d="${path}" stroke="#000" stroke-opacity=".7" stroke-width="1.9"/>
<path transform="${at(-0.9)}" d="${path}" stroke="#fff3cf" stroke-opacity=".35" stroke-width="1.5"/>
<path transform="${at(0)}" d="${path}" stroke="url(#gilt)" stroke-width="1.5"/>
</g>`;
    };
    // Nail heads down the meeting stile.
    let studs = "";
    for (let y = 60; y < 640; y += 36) studs += `<circle cx="228" cy="${y}" r="3" fill="#120c08"/><circle cx="227.2" cy="${y - 0.8}" r="1.1" fill="#9a8466" opacity=".6"/>`;
    const strap = (y: number) => {
      let nails = "";
      for (const x of [16, 44, 72, 100]) nails += `<circle cx="${x}" cy="${y}" r="2.6" fill="#5a4a3a"/><circle cx="${x - 0.7}" cy="${y - 0.7}" r="0.9" fill="#b8a07e" opacity=".7"/>`;
      return `<path d="M0 ${y - 8} H112 C120 ${y - 8} 126 ${y - 16} 134 ${y - 15} L152 ${y} L134 ${y + 15} C126 ${y + 16} 120 ${y + 8} 112 ${y + 8} H0 Z" fill="#17120e" stroke="#54463a" stroke-width="1.2"/>
<path d="M112 ${y - 8} C104 ${y - 20} 92 ${y - 22} 86 ${y - 14}" fill="none" stroke="#17120e" stroke-width="3"/><path d="M112 ${y + 8} C104 ${y + 20} 92 ${y + 22} 86 ${y + 14}" fill="none" stroke="#17120e" stroke-width="3"/>${nails}`;
    };
    const structure = `
<rect width="250" height="680" fill="url(#w)"/>
<rect width="250" height="680" filter="url(#grain)"/>
${panel(40, 44, 210, 306)}${panel(40, 362, 210, 628)}
<rect x="0" y="318" width="250" height="32" fill="#000" opacity=".12"/><rect x="0" y="318" width="250" height="1.5" fill="#ffe2b0" opacity=".08"/>
${studs}
${strap(22)}${strap(334)}${strap(654)}
<rect x="240" y="0" width="10" height="680" fill="#1e1209"/><rect x="241" y="0" width="1.4" height="680" fill="#ffe2b0" opacity=".12"/>
<circle cx="214" cy="372" r="15" fill="#17120e" stroke="#6b5640" stroke-width="1.5"/><circle cx="214" cy="372" r="5" fill="#8a6a3a"/>
<circle cx="214" cy="399" r="20" fill="none" stroke="#0d0a07" stroke-width="7"/><circle cx="214" cy="399" r="20" fill="none" stroke="#a17a3a" stroke-width="4"/>
<path d="M199 389 a20 20 0 0 1 22 -10" fill="none" stroke="#f0d58a" stroke-opacity=".55" stroke-width="1.4"/>
<rect width="250" height="680" fill="url(#fall)"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 680" width="250" height="680">
<defs>
<linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#2c1a0d"/><stop offset=".45" stop-color="#3f2715"/><stop offset="1" stop-color="#2e1c0f"/></linearGradient>
<radialGradient id="boss" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#4a301a"/><stop offset="1" stop-color="#1f1309"/></radialGradient>
<linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d78e"/><stop offset=".45" stop-color="#c29237"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
<linearGradient id="fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
<filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.55 0.008" numOctaves="2" seed="${side === "left" ? 3 : 11}"/><feColorMatrix values="0 0 0 0 .07  0 0 0 0 .04  0 0 0 0 .02  0 0 0 1.1 -.42"/></filter>
</defs>
${side === "left" ? structure : `<g transform="translate(250 0) scale(-1 1)">${structure}</g>`}
${medallion(125, 175, devices[0])}${medallion(125, 495, devices[1])}
</svg>`;
  });
}

/** The inside of a door leaf, toward the hall: plain boards and battens. */
export function doorBackArt(): string {
  return memo("door:back", () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 680" width="250" height="680">
<rect width="250" height="680" fill="#24160b"/>
${[0, 50, 100, 150, 200].map((x) => `<rect x="${x}" y="0" width="1.5" height="680" fill="#000" opacity=".5"/>`).join("")}
${[90, 334, 586].map((y) => `<rect x="0" y="${y - 14}" width="250" height="28" fill="#2f1d0f"/><rect x="0" y="${y - 14}" width="250" height="1.5" fill="#ffe2b0" opacity=".08"/>`).join("")}
</svg>`);
}

/** Draws the spines of `books` standing on a shelf from x0 to x1 with the plank's top at `floor`. */
function spines(books: readonly EncyclopediaSummary[], start: number, x0: number, x1: number, floor: number, scale: number, random: () => number): { svg: string; used: number } {
  let svg = "", x = x0, used = 0;
  for (let i = 0; books.length && i < books.length * 2; i++) {
    const item = books[(start + i) % books.length];
    const look = bookLook(item);
    const w = Math.max(9, look.width * scale), h = look.height * scale;
    if (x + w > x1) {
      // A last book leans into the gap when there is room for it to.
      if (x1 - x > 12 && random() < 0.55) {
        const lean = Math.min(16, Math.atan2(x1 - x - 2, h) * 57);
        svg += `<g transform="rotate(${n(lean)} ${n(x)} ${n(floor)})"><rect x="${n(x)}" y="${n(floor - h)}" width="${n(w)}" height="${n(h)}" rx="1" fill="${look.cloth}"/><rect x="${n(x)}" y="${n(floor - h)}" width="${n(w)}" height="${n(h)}" fill="url(#sheen)"/></g>`;
      }
      break;
    }
    const y = floor - h;
    svg += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="1" fill="${look.cloth}"/>`;
    if (look.style === "bands") {
      for (const at of [y + 9, y + 14, y + h - 22, y + h - 17]) svg += `<rect x="${n(x)}" y="${n(at)}" width="${n(w)}" height="1.6" fill="${look.ink}" opacity=".5"/>`;
    }
    if (look.style === "label") svg += `<rect x="${n(x + 2)}" y="${n(y + h * 0.28)}" width="${n(w - 4)}" height="${n(h * 0.3)}" rx="1" fill="#efe3c8" opacity=".92"/><rect x="${n(x + w / 2 - 0.8)}" y="${n(y + h * 0.31)}" width="1.6" height="${n(h * 0.22)}" fill="#2a2119" opacity=".55"/>`;
    else svg += `<rect x="${n(x + w / 2 - 0.9)}" y="${n(y + h * 0.26)}" width="1.8" height="${n(h * (0.3 + random() * 0.18))}" fill="${look.ink}" opacity=".42"/>`;
    if (look.style === "foil") svg += `<rect x="${n(x + w / 2 - 2.4)}" y="${n(y + 7)}" width="4.8" height="4.8" fill="#e6c46e" transform="rotate(45 ${n(x + w / 2)} ${n(y + 9.4)})"/>`;
    svg += `<circle cx="${n(x + w / 2)}" cy="${n(floor - 7)}" r="${n(Math.min(3.6, w * 0.24))}" fill="#efe3c8" opacity=".8"/>`;
    svg += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="url(#sheen)"/>`;
    x += w + 1.2;
    used++;
  }
  return { svg, used };
}

/** One bay of the hall's bookcases: five shelves of a shelf's own books under a carved cornice
 * bearing its device, and above it the gallery rail and the dark wall up to the vault. Drawn 440
 * along the hall and 1430 tall (y from -1000 to 430). */
export function bayArt(shelf: EncyclopediaShelf, books: readonly EncyclopediaSummary[], bay: number): string {
  return memo(`bay:${shelf}:${bay}:${books.length}`, () => {
    const random = seeded(hashOf(`bay:${shelf}:${bay}`));
    const [, , ink] = SHELF_CLOTH[shelf];
    const top = 690; // the bookcase's top in the drawing (y = -310 in the world)
    let rows = "", start = Math.floor(random() * Math.max(1, books.length));
    for (let r = 0; r < 5; r++) {
      const rowTop = top + 52 + r * 128, plank = rowTop + 116;
      rows += `<rect x="22" y="${rowTop}" width="396" height="116" fill="url(#back)"/>`;
      const { svg, used } = spines(books, start, 30, 410, plank, 0.44, random);
      rows += svg;
      start += used + 3;
      rows += `<rect x="22" y="${plank}" width="396" height="12" fill="url(#plank)"/><rect x="22" y="${plank}" width="396" height="1.5" fill="#c09060" opacity=".45"/><rect x="22" y="${plank + 12}" width="396" height="10" fill="#000" opacity=".35"/>`;
    }
    const path = devicePath(shelf);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 1430" width="440" height="1430">
<defs>
<linearGradient id="sheen" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity=".05"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<linearGradient id="back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0805"/><stop offset=".4" stop-color="#1c120a"/><stop offset="1" stop-color="#22160c"/></linearGradient>
<linearGradient id="plank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5331"/><stop offset=".4" stop-color="#5b3c22"/><stop offset="1" stop-color="#3e2915"/></linearGradient>
<linearGradient id="post" x1="0" x2="1"><stop offset="0" stop-color="#2a1a0d"/><stop offset=".5" stop-color="#4f331c"/><stop offset="1" stop-color="#26170b"/></linearGradient>
<linearGradient id="upper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080504"/><stop offset=".75" stop-color="#1a120b"/><stop offset="1" stop-color="#2a1d12"/></linearGradient>
</defs>
<rect x="0" y="0" width="440" height="${top}" fill="url(#upper)"/>
<path d="M60 ${top - 70} V200 A160 160 0 0 1 380 200 V${top - 70} Z" fill="#050302" opacity=".55"/>
<path d="M60 ${top - 70} V200 A160 160 0 0 1 380 200 V${top - 70}" fill="none" stroke="#3a2a1c" stroke-width="5"/>
<rect x="0" y="${top - 62}" width="440" height="10" fill="#3e2915"/>
${Array.from({ length: 12 }, (_, i) => `<rect x="${12 + i * 36}" y="${top - 52}" width="10" height="44" rx="4" fill="#2e1e10"/>`).join("")}
<rect x="0" y="${top - 12}" width="440" height="12" fill="#4a301a"/>
<rect x="0" y="${top}" width="440" height="${1430 - top}" fill="#140c07"/>
${rows}
<rect x="0" y="${top}" width="22" height="${1430 - top}" fill="url(#post)"/><rect x="418" y="${top}" width="22" height="${1430 - top}" fill="url(#post)"/>
<rect x="0" y="${top}" width="440" height="52" fill="#3a2615"/>
<rect x="0" y="${top}" width="440" height="3" fill="#a07850" opacity=".35"/>
${Array.from({ length: 22 }, (_, i) => `<rect x="${6 + i * 20}" y="${top + 34}" width="10" height="10" fill="#24170c"/>`).join("")}
<rect x="0" y="${top + 46}" width="440" height="6" fill="#24170c"/>
<circle cx="220" cy="${top + 21}" r="17" fill="#efe3c8" stroke="#b8862b" stroke-width="2"/>
<path transform="translate(207 ${top + 8}) scale(1.08)" d="${path}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="0" y="1384" width="440" height="46" fill="#24170c"/><rect x="0" y="1384" width="440" height="2" fill="#a07850" opacity=".3"/>
</svg>`;
  });
}

/** A stone arch across the hall: two piers and the arch between them, with its voussoirs and keystone.
 * Drawn 1260 wide, y from -1010 to 430. */
export function ribArt(): string {
  return memo("rib", () => {
    let joints = "";
    for (let i = 1; i < 15; i++) {
      const a = Math.PI + (Math.PI * i) / 15;
      joints += `<line x1="${n(Math.cos(a) * 570)}" y1="${n(-380 + Math.sin(a) * 570)}" x2="${n(Math.cos(a) * 630)}" y2="${n(-380 + Math.sin(a) * 630)}" stroke="#120d09" stroke-width="2.5"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-630 -1010 1260 1440" width="1260" height="1440">
<defs><linearGradient id="st" x1="0" y1="-1010" x2="0" y2="430" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1b150f"/><stop offset=".45" stop-color="#3a2e22"/><stop offset="1" stop-color="#4a3b2c"/></linearGradient></defs>
<path d="M-630 430 V-380 A630 630 0 0 1 630 -380 V430 H570 V-380 A570 570 0 0 0 -570 -380 V430 Z" fill="url(#st)"/>
${joints}
<path d="M-578 -380 A578 578 0 0 1 578 -380" fill="none" stroke="#b8862b" stroke-opacity=".3" stroke-width="2"/>
<path d="M-24 -1012 H24 L18 -946 H-18 Z" fill="#4d3e2f" stroke="#120d09" stroke-width="2"/>
<rect x="-640" y="-402" width="80" height="22" fill="#4d3e2f"/><rect x="560" y="-402" width="80" height="22" fill="#4d3e2f"/>
<rect x="-640" y="-402" width="80" height="2" fill="#fff" opacity=".08"/><rect x="560" y="-402" width="80" height="2" fill="#fff" opacity=".08"/>
<rect x="-574" y="-380" width="3" height="810" fill="#fff" opacity=".06"/><rect x="571" y="-380" width="3" height="810" fill="#000" opacity=".35"/>
<rect x="-640" y="400" width="80" height="30" fill="#2c231a"/><rect x="560" y="400" width="80" height="30" fill="#2c231a"/>
</svg>`;
  });
}

/** The end of the hall: stone, a tall arched niche for the bookcase, and a round window of amber glass.
 * Drawn 2400 wide, y from -1570 to 430. */
export function endWallArt(): string {
  return memo("end", () => {
    let tracery = "";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      tracery += `<line x1="${n(Math.cos(a) * 44)}" y1="${n(-600 + Math.sin(a) * 44)}" x2="${n(Math.cos(a) * 150)}" y2="${n(-600 + Math.sin(a) * 150)}" stroke="#1a120b" stroke-width="6"/>`;
      const b = a + Math.PI / 12;
      tracery += `<circle cx="${n(Math.cos(b) * 104)}" cy="${n(-600 + Math.sin(b) * 104)}" r="24" fill="none" stroke="#1a120b" stroke-width="4"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1200 -1570 2400 2000" width="2400" height="2000">
<defs>
<radialGradient id="glass" cx="0" cy="-600" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffe4a0"/><stop offset=".45" stop-color="#f0a040"/><stop offset="1" stop-color="#8a3a14"/></radialGradient>
<radialGradient id="warm" cx="0" cy="-200" r="1000" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c08040" stop-opacity=".62"/><stop offset=".45" stop-color="#7a4a22" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></radialGradient>
<radialGradient id="niche" cx="0" cy="80" r="620" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4a2e18"/><stop offset=".6" stop-color="#2a1a0e"/><stop offset="1" stop-color="#140c07"/></radialGradient>
</defs>
${ashlar(-1200, -1570, 1200, 430, "#1a140f", "#30261d", 19)}
<rect x="-1200" y="-1570" width="2400" height="2000" fill="url(#warm)"/>
<path d="M-480 430 V-330 A480 480 0 0 1 480 -330 V430 Z" fill="url(#niche)"/>
<path d="M-480 430 V-330 A480 480 0 0 1 480 -330 V430" fill="none" stroke="#4a3b2c" stroke-width="22"/>
<path d="M-462 430 V-330 A462 462 0 0 1 462 -330 V430" fill="none" stroke="#b8862b" stroke-opacity=".35" stroke-width="2"/>
<circle cx="0" cy="-600" r="166" fill="#2a2017"/>
<circle cx="0" cy="-600" r="150" fill="url(#glass)"/>
${tracery}
<circle cx="0" cy="-600" r="44" fill="none" stroke="#1a120b" stroke-width="6"/>
<circle cx="0" cy="-600" r="150" fill="none" stroke="#1a120b" stroke-width="8"/>
<circle cx="0" cy="-600" r="160" fill="none" stroke="#5a4835" stroke-width="6"/>
<rect x="-1200" y="410" width="2400" height="20" fill="#120d0a"/>
</svg>`;
  });
}

/** A hanging lantern of brass and amber glass, 40 by 72. */
export function lanternArt(): string {
  return memo("lantern", () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 72" width="40" height="72">
<path d="M20 0 V8" stroke="#2a221b" stroke-width="2"/><circle cx="20" cy="10" r="3" fill="none" stroke="#6b5640" stroke-width="1.6"/>
<path d="M8 22 L20 12 L32 22 Z" fill="#3a2d20" stroke="#8a6a3a" stroke-width="1.2"/>
<rect x="9" y="22" width="22" height="34" fill="#4a2a10" opacity=".55"/>
<rect x="9" y="22" width="22" height="34" fill="none" stroke="#8a6a3a" stroke-width="1.6"/>
<path d="M20 22 V56 M9 39 H31" stroke="#5a4428" stroke-width="1"/>
<path d="M7 56 H33 L28 63 H12 Z" fill="#3a2d20" stroke="#8a6a3a" stroke-width="1.2"/>
<path d="M20 63 V71" stroke="#6b5640" stroke-width="2"/>
</svg>`);
}

/**
 * Draws and decodes the entrance's fixed pictures ahead of time (while Chronicles is idle), so the
 * doors do not wait on them the first time the library is opened.
 */
export function prewarmEntranceArt(): void {
  const pieces = [facadeArt(), doorArt("left"), doorArt("right"), doorBackArt(), ribArt(), endWallArt(), lanternArt()];
  for (const piece of pieces) {
    const image = new Image();
    image.src = piece.slice(5, -2); // url("…") to the data URL inside
    image.decode().catch(() => { /* it is drawn when shown instead */ });
  }
}
