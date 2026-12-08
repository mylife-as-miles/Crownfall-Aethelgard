// The code-drawn plates: for the steps with no screen on the recording machine (House Ealdholt, Mixed Reality, the hand
// menu, Online Duel, and the My Legacy tile's step). Each is an SVG, 854x480, in Crownfall's palette: dark stone, gold
// line art, ivory light, a glowing highlight on the thing taught and a soft vignette. Drawn by hand in code; no image
// service. Rendered to PNG by render-plates.mjs, then to WebP.
const W = 854, H = 480;
const GOLD = '#e0a948', AMBER = '#bf791a', BRONZE = '#8a520f', IVORY = '#f1e8d4', PARCH = '#d9c7a0', DARK = '#0e0a06';

const defs = `
<defs>
  <radialGradient id="bg" cx="50%" cy="46%" r="75%"><stop offset="0" stop-color="#2c1f0f"/><stop offset=".55" stop-color="#17110a"/><stop offset="1" stop-color="#070504"/></radialGradient>
  <radialGradient id="vig" cx="50%" cy="50%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
  <radialGradient id="lit" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff3d6" stop-opacity=".95"/><stop offset=".35" stop-color="${GOLD}" stop-opacity=".55"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient>
  <radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".35"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient>
  <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2014"/><stop offset="1" stop-color="#140f09"/></linearGradient>
  <linearGradient id="tileLit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d08f38"/><stop offset="1" stop-color="#8f5714"/></linearGradient>
  <linearGradient id="key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6b0"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2230"/><stop offset="1" stop-color="#2c2416"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .85  0 0 0 0 .7  0 0 0 0 .45  0 0 0 .05 0"/></filter>
  <pattern id="stone" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M0 32h64M32 0v32M0 64h0M16 32v32M48 32v32" stroke="#e0a948" stroke-opacity=".035" stroke-width="1"/></pattern>
</defs>`;

/** The plate's frame: stone, grain, a fine double gold border with corner flourishes and a small rune at the top. */
function frame(body, { title = '' } = {}) {
  const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" stroke="${GOLD}" stroke-width="1.4" fill="none" opacity=".85">
    <path d="M6 22 Q6 6 22 6 M12 40 Q14 14 40 12 M0 60 Q4 4 60 0"/><rect x="-4" y="-4" width="8" height="8" transform="rotate(45)" fill="${GOLD}" stroke="none"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}
  <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#stone)"/><rect width="${W}" height="${H}" filter="url(#grain)"/>
  ${body}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10" fill="none" stroke="${GOLD}" stroke-opacity=".5" stroke-width="1.5"/>
  <rect x="21" y="21" width="${W - 42}" height="${H - 42}" rx="7" fill="none" stroke="${PARCH}" stroke-opacity=".16" stroke-width="1"/>
  ${corner(22, 22, 1, 1)}${corner(W - 22, 22, -1, 1)}${corner(22, H - 22, 1, -1)}${corner(W - 22, H - 22, -1, -1)}
  ${title ? `<text x="${W / 2}" y="44" text-anchor="middle" font-family="Barlow" font-weight="600" font-size="15" letter-spacing="3.5" fill="${GOLD}" opacity=".9">${title}</text>` : ''}
  </svg>`;
}

const lit = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#halo)"/>`;
const spark = (x, y, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#lit)"/>`;
const label = (x, y, text, { size = 17, color = IVORY, weight = 600, anchor = 'middle', spacing = 1.5 } = {}) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Barlow" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" fill="${color}">${text}</text>`;
/** A UI tile of Crownfall's HUD: dark, gold-edged; lit = the one taught (gold fill and glow). */
const tile = (x, y, w, h, text, { on = false, icon = '' } = {}) => `<g>
  ${on ? `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="12" fill="${GOLD}" opacity=".28" filter="url(#soft)"/>` : ''}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="url(#${on ? 'tileLit' : 'tile'})" stroke="${on ? '#ffe4aa' : GOLD}" stroke-opacity="${on ? 1 : .45}" stroke-width="${on ? 2.2 : 1.3}" ${on ? 'filter="url(#glow)"' : ''}/>
  ${icon}${text ? label(x + w / 2, y + h / 2 + (icon ? 18 : 6), text, { size: 15, color: on ? '#fff8ea' : PARCH, spacing: 1.2 }) : ''}</g>`;
const keycap = (x, y, k, w = 64) => `<g filter="url(#glow)"><rect x="${x}" y="${y + 6}" width="${w}" height="58" rx="11" fill="${BRONZE}"/><rect x="${x}" y="${y}" width="${w}" height="58" rx="11" fill="url(#key)" stroke="#fff1cf" stroke-width="2.5"/>
  ${label(x + w / 2, y + 40, k, { size: 30, color: '#2a1a06', weight: 700, spacing: 0 })}</g>`;
const ripple = (x, y) => `<g fill="none" stroke="#ffe1a0"><circle cx="${x}" cy="${y}" r="16" stroke-width="2.5" opacity=".9"/><circle cx="${x}" cy="${y}" r="28" stroke-width="1.6" opacity=".5"/><circle cx="${x}" cy="${y}" r="40" stroke-width="1" opacity=".25"/></g>`;

/** Hands as ivory line art. `pose`: point (forefinger out), pinch (thumb meets forefinger), palm (open, facing up). */
function hand(x, y, s = 1, pose = 'point', rot = 0) {
  const st = `stroke="${IVORY}" stroke-width="${2.6 / s}" fill="#1a130b" fill-opacity=".85" stroke-linecap="round" stroke-linejoin="round"`;
  let d;
  if (pose === 'point') d = `<path ${st} d="M-6 -74 C-6 -84 8 -84 8 -74 L8 -22 C14 -30 26 -28 26 -18 C32 -24 44 -20 42 -8 C50 -12 58 -6 56 6 L54 34 C52 58 38 74 14 76 L-6 76 C-28 74 -40 58 -44 40 L-58 4 C-62 -6 -50 -14 -42 -6 L-24 12 L-24 -12 Z"/>
    <path stroke="${IVORY}" stroke-opacity=".5" stroke-width="${1.6 / s}" fill="none" d="M8 -22 L8 6 M26 -18 L26 8 M42 -8 L42 12"/>`;
  else if (pose === 'pinch') d = `<path ${st} d="M-30 76 C-52 60 -58 30 -50 6 C-46 -8 -34 -12 -26 -6 L-12 -40 C-8 -52 6 -52 8 -40 L6 -30 C22 -58 46 -52 40 -30 L30 -6 C44 -6 52 6 48 20 L44 46 C40 64 24 78 4 78 Z"/>
    <circle cx="10" cy="-34" r="9" fill="none" stroke="${IVORY}" stroke-width="${2.2 / s}"/>
    <path stroke="${IVORY}" stroke-opacity=".5" stroke-width="${1.6 / s}" fill="none" d="M30 -6 L20 14 M-26 -6 L-12 18"/>`;
  else d = `<path ${st} d="M-70 10 C-64 0 -50 2 -46 10 L-36 26 L-40 -26 C-40 -38 -24 -38 -24 -26 L-20 6 L-18 -40 C-18 -52 -2 -52 -2 -40 L0 6 L6 -36 C8 -48 24 -46 22 -34 L18 8 L28 -20 C32 -32 46 -28 44 -16 L34 26 C30 56 14 72 -12 72 C-36 72 -50 60 -58 42 Z"/>
    <path stroke="${IVORY}" stroke-opacity=".45" stroke-width="${1.5 / s}" fill="none" d="M-36 40 C-20 50 4 50 22 38"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${d}</g>`;
}

const crown = (x, y, s = 1, color = GOLD) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="${2.4 / s}" stroke-linejoin="round"><path d="M-22 10 L-26 -14 L-12 -2 L0 -22 L12 -2 L26 -14 L22 10 Z"/><path d="M-22 16 H22" stroke-width="${3 / s}"/></g>`;
/** The board: a little chessboard in perspective (Crownfall's light cut into the stone). */
function board(cx, cy, w, { tilt = 0.42, glowing = true } = {}) {
  const n = 8, s = w / n; let cells = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if ((r + c) % 2 === 0) cells += `<rect x="${c * s}" y="${r * s}" width="${s}" height="${s}" fill="${GOLD}" fill-opacity=".22"/>`;
  return `<g transform="translate(${cx} ${cy}) scale(1 ${tilt}) rotate(45) translate(${-w / 2} ${-w / 2})">
    ${glowing ? `<rect x="-14" y="-14" width="${w + 28}" height="${w + 28}" fill="${GOLD}" opacity=".25" filter="url(#soft)"/>` : ''}
    <rect width="${w}" height="${w}" fill="#1c140b" stroke="${GOLD}" stroke-width="3"/>${cells}<rect x="-6" y="-6" width="${w + 12}" height="${w + 12}" fill="none" stroke="${GOLD}" stroke-opacity=".5"/></g>`;
}

const icons = {
  hourglass: (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke="${IVORY}" stroke-width="2"><path d="M-9 -12 H9 M-9 12 H9 M-7 -12 C-7 -2 7 2 7 12 M7 -12 C7 -2 -7 2 -7 12"/></g>`,
  sun: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none"><circle r="8"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 -12 V-16" transform="rotate(${a})"/>`).join('')}</g>`,
  rain: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M-12 0 C-16 -8 -6 -14 -2 -8 C2 -16 14 -12 12 -2 C18 -2 18 6 12 6 H-12 C-18 6 -18 0 -12 0Z"/><path d="M-8 11 L-10 16 M0 11 L-2 16 M8 11 L6 16"/></g>`,
  storm: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none" stroke-linejoin="round"><path d="M-12 0 C-16 -8 -6 -14 -2 -8 C2 -16 14 -12 12 -2 C18 -2 18 6 12 6 H-12 C-18 6 -18 0 -12 0Z"/><path d="M2 8 L-4 16 H2 L-2 22" /></g>`,
  eye: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none"><path d="M-14 0 Q0 -12 14 0 Q0 12 -14 0Z"/><circle r="4" fill="${c}"/></g>`,
  views: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none"><rect x="-12" y="-9" width="24" height="18" rx="2"/><path d="M-12 -3 H12 M-4 -9 V9"/></g>`,
  eagle: (x, y, s = 1, c = IVORY) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" stroke="none"><path d="M0 -4 C-10 -16 -30 -18 -44 -10 C-30 -10 -22 -6 -16 0 C-24 0 -32 4 -36 10 C-22 6 -10 6 -4 10 L0 22 L4 10 C10 6 22 6 36 10 C32 4 24 0 16 0 C22 -6 30 -10 44 -10 C30 -18 10 -16 0 -4Z"/></g>`,
  walk: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><circle cy="-10" r="3.5"/><path d="M0 -5 L-2 5 L-7 13 M-2 5 L4 13 M0 -3 L-7 2 M0 -3 L7 0"/></g>`,
  map: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none" stroke-linejoin="round"><path d="M-14 -10 L-5 -13 L5 -10 L14 -13 V10 L5 13 L-5 10 L-14 13Z M-5 -13 V10 M5 -10 V13"/></g>`,
  perch: (x, y, c = IVORY) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" fill="none"><path d="M0 12 V-6 M-8 -6 H8 L0 -14Z"/></g>`,
  person: (x, y, c = IVORY, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><circle cy="-14" r="5"/><path d="M-7 14 L-5 -6 Q0 -9 5 -6 L7 14Z"/></g>`,
};

/** The near-hand tray: a small floating board of tiles beside the left hand. `on` lights one tile by index. */
function tray(x, y, items, on, { cols = 3 } = {}) {
  const tw = 96, th = 66, gap = 10, rows = Math.ceil(items.length / cols);
  const w = cols * tw + (cols - 1) * gap + 28, h = rows * th + (rows - 1) * gap + 28;
  let out = `<g transform="translate(${x} ${y}) skewY(-4)"><rect x="-6" y="-6" width="${w + 12}" height="${h + 12}" rx="16" fill="${GOLD}" opacity=".12" filter="url(#soft)"/>
    <rect width="${w}" height="${h}" rx="14" fill="#120d08" fill-opacity=".92" stroke="${GOLD}" stroke-opacity=".6" stroke-width="1.5"/>`;
  items.forEach(([text, icon], i) => {
    const c = i % cols, r = Math.floor(i / cols), tx = 14 + c * (tw + gap), ty = 14 + r * (th + gap);
    out += tile(tx, ty, tw, th, text, { on: i === on, icon: icon(tx + tw / 2, ty + 24, i === on ? '#fff8ea' : IVORY) });
  });
  return { svg: out + '</g>', w, h, tw, th, gap };
}

/** The hand menu: three choices in an arc above the palm (centre cx, cy is the palm). */
function fan(cx, cy, on, opacity) {
  const items = [crown(0, 0, .75, IVORY), icons.sun(0, 0, IVORY), icons.views(0, 0, IVORY)];
  return `<g opacity="${opacity}">${items.map((icon, i) => { const a = (i - 1) * 34 * Math.PI / 180, x = cx + Math.sin(a) * 170, y = cy - Math.cos(a) * 170, lit = i === on + 1 && on >= 0;
    return `${lit ? `<circle cx="${x}" cy="${y}" r="52" fill="${GOLD}" opacity=".35" filter="url(#soft)"/>` : ''}<circle cx="${x}" cy="${y}" r="38" fill="url(#${lit ? 'tileLit' : 'tile'})" stroke="${lit ? '#ffe4aa' : GOLD}" stroke-opacity="${lit ? 1 : .7}" stroke-width="${lit ? 2.4 : 1.6}" ${lit ? 'filter="url(#glow)"' : ''}/><g transform="translate(${x} ${y}) scale(1.4)">${icon}</g>`; }).join('')}
    <path d="M${cx - 120} ${cy - 30} Q${cx} ${cy - 90} ${cx + 120} ${cy - 30}" fill="none" stroke="${GOLD}" stroke-opacity=".4" stroke-dasharray="2 6"/></g>`;
}

const PLATES = {
  'welcome-legacy': () => frame(`
    ${lit(300, 250, 230)}
    <g transform="translate(205 92)"><rect x="-8" y="-8" width="206" height="306" rx="10" fill="${GOLD}" opacity=".3" filter="url(#soft)"/>
      <rect width="190" height="290" rx="6" fill="#1a130b" stroke="#ffe4aa" stroke-width="2.2" filter="url(#glow)"/>
      <path d="M95 52 L150 70 L150 200 L95 236 L40 200 L40 70 Z" fill="#2a1d0d" stroke="${GOLD}" stroke-width="2"/>
      ${crown(95, 140, 1.6)}<path d="M40 70 L95 52 L150 70" fill="none" stroke="${PARCH}" stroke-opacity=".5"/>
      ${label(95, 30, 'MY LEGACY', { size: 17, color: GOLD, spacing: 2.5 })}</g>
    <g opacity=".5"><rect x="420" y="92" width="230" height="140" rx="6" fill="url(#tile)" stroke="${GOLD}" stroke-opacity=".3"/><rect x="420" y="242" width="230" height="140" rx="6" fill="url(#tile)" stroke="${GOLD}" stroke-opacity=".3"/></g>
    ${spark(352, 336)}<circle cx="352" cy="336" r="9" fill="none" stroke="#fff1cf" stroke-width="2.4"/><circle cx="352" cy="336" r="3" fill="#fff8e6"/>
  `, { title: 'HOUSE EALDHOLT' }),

  'ealdholt-time': () => frame(`
    ${lit(560, 240, 220)}
    <g transform="translate(250 180)">${[['½×'], ['1×'], ['2×'], ['4×']].map(([t], i) => tile(i * 96, 0, 84, 84, t, { on: i === 2, icon: icons.hourglass(i * 96 + 42, 28) })).join('')}
      ${label(-28, 48, 'TIME', { size: 15, color: GOLD, anchor: 'end', spacing: 3 })}</g>
    <path d="M150 360 Q427 300 704 360" fill="none" stroke="${GOLD}" stroke-opacity=".5" stroke-width="2"/>${icons.sun(250, 340, GOLD)}<circle cx="600" cy="330" r="10" fill="none" stroke="${PARCH}" stroke-opacity=".6" stroke-width="2"/>
    <path d="M300 352 L500 352" stroke="${GOLD}" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/><path d="M500 352 L488 345 M500 352 L488 359" stroke="${GOLD}" stroke-width="2.5"/>
    ${hand(500, 300, 0.9, 'point', -8)}${ripple(484, 228)}
  `, { title: 'TIME' }),

  'ealdholt-weather': () => frame(`
    ${lit(427, 230, 230)}
    <g transform="translate(230 170)">${[['CLEAR', icons.sun], ['RAIN', icons.rain], ['STORM', icons.storm]].map(([t, ic], i) => tile(i * 140, 0, 120, 96, t, { on: i === 1, icon: ic(i * 140 + 60, 34, i === 1 ? '#fff8ea' : IVORY) })).join('')}
      ${label(-24, 54, 'SKY', { size: 15, color: GOLD, anchor: 'end', spacing: 3 })}</g>
    <g stroke="${PARCH}" stroke-opacity=".35" stroke-width="1.5">${Array.from({ length: 26 }, (_, i) => `<path d="M${120 + i * 24} ${310 + (i % 3) * 12} l-8 22"/>`).join('')}</g>
    ${hand(444, 340, 0.9, 'point', -10)}${ripple(430, 262)}
  `, { title: 'SKY' }),

  'ealdholt-follow': () => frame(`
    ${lit(470, 250, 210)}
    <path d="M160 360 C260 300 330 380 430 300 S600 230 700 260" fill="none" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="3 9" stroke-linecap="round"/>
    ${icons.person(250, 330, PARCH, 1.4)}${icons.person(620, 250, PARCH, 1.4)}
    <circle cx="470" cy="290" r="34" fill="none" stroke="#ffe4aa" stroke-width="2.4" filter="url(#glow)"/>${icons.person(470, 298, IVORY, 1.8)}
    <path d="M470 236 V214" stroke="${GOLD}" stroke-width="2"/><g transform="translate(470 208)">${icons.eye(0, 0, GOLD)}</g>
    <g transform="translate(300 392)">${tile(0, 0, 112, 50, 'WATCH', { on: true })}${tile(126, 0, 112, 50, 'VIEWS')}${tile(252, 0, 112, 50, 'EAGLE')}</g>
  `, { title: 'WATCH' }),

  'ealdholt-overview': () => frame(`
    ${lit(560, 220, 200)}
    <g transform="translate(150 110)" stroke="${GOLD}" stroke-opacity=".35" fill="none">
      ${Array.from({ length: 7 }, (_, i) => `<path d="M0 ${i * 42} H300"/><path d="M${i * 50} 0 V252"/>`).join('')}
      <path d="M20 200 C80 140 120 180 180 110 S270 60 300 40" stroke="${PARCH}" stroke-opacity=".5" stroke-width="3"/>
      ${[[70, 90], [120, 150], [200, 70], [230, 170], [90, 210]].map(([x, y]) => `<rect x="${x}" y="${y}" width="16" height="12" fill="${GOLD}" fill-opacity=".25" stroke-opacity=".6"/>`).join('')}</g>
    <g transform="translate(500 140)"><rect width="200" height="152" rx="12" fill="#120d08" fill-opacity=".94" stroke="${GOLD}" stroke-opacity=".6"/>
      ${label(100, 32, 'VIEWS', { size: 14, color: GOLD, spacing: 3 })}
      ${tile(18, 48, 164, 40, 'GOD MODE')}${tile(18, 96, 164, 40, 'OVERVIEW', { on: true })}</g>
    ${hand(640, 320, 0.85, 'point', -12)}${ripple(626, 256)}
  `, { title: 'VIEWS · OVERVIEW' }),

  'ealdholt-eagle': () => frame(`
    ${lit(427, 190, 230)}
    <path d="M200 380 Q330 320 427 330 T660 380" fill="none" stroke="${PARCH}" stroke-opacity=".3" stroke-width="2"/>
    <path d="M427 320 C427 260 427 230 427 200" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="3 9" stroke-linecap="round"/>
    <path d="M427 196 l-9 14 M427 196 l9 14" stroke="${GOLD}" stroke-width="2.4"/>
    <g filter="url(#glow)">${icons.eagle(427, 150, 2.2, IVORY)}</g>
    ${keycap(560, 300, 'G')}${keycap(230, 300, 'G')}
    ${label(262, 392, 'FLY', { size: 14, color: PARCH, spacing: 3 })}${label(592, 392, 'RETURN', { size: 14, color: PARCH, spacing: 3 })}
  `, { title: 'EAGLE' }),

  'ealdholt-map': () => frame(`
    ${lit(400, 240, 230)}
    <g transform="translate(200 110) skewX(-6)"><rect width="330" height="250" fill="#2a1f12" stroke="${GOLD}" stroke-width="2.2" filter="url(#glow)"/>
      <path d="M110 0 V250 M220 0 V250" stroke="${GOLD}" stroke-opacity=".35"/>
      <path d="M20 200 C80 150 140 190 190 120 S290 70 320 40" fill="none" stroke="${PARCH}" stroke-opacity=".55" stroke-width="3"/>
      <path d="M40 60 l14 -20 l14 20 Z M240 190 l14 -20 l14 20 Z M260 180 l10 -14 l10 14Z" fill="none" stroke="${PARCH}" stroke-opacity=".6"/>
      <circle cx="160" cy="130" r="9" fill="${GOLD}"/><circle cx="160" cy="130" r="20" fill="none" stroke="${GOLD}" stroke-opacity=".5"/></g>
    ${keycap(600, 210, 'M')}
  `, { title: 'THE LARGE MAP' }),

  'ealdholt-tray': () => { const t = tray(440, 150, [['VIEWS', icons.views], ['EAGLE', (x, y, c) => icons.eagle(x, y, .36, c)], ['WALK', icons.walk], ['TIME', icons.hourglass], ['SKY', icons.sun], ['WATCH', icons.eye]], 0); return frame(`
    ${lit(560, 230, 230)}${t.svg}${hand(310, 330, 1.05, 'palm', 8)}${hand(560, 300, 0.95, 'point', -18)}${ripple(510, 205)}
  `, { title: 'THE NEAR-HAND TRAY' }); },

  'ealdholt-eagle-seat': () => { const t = tray(440, 150, [['VIEWS', icons.views], ['EAGLE', (x, y, c) => icons.eagle(x, y, .36, c)], ['WALK', icons.walk], ['TIME', icons.hourglass], ['SKY', icons.sun], ['WATCH', icons.eye]], 1); return frame(`
    ${lit(600, 210, 230)}${t.svg}${hand(310, 330, 1.05, 'palm', 8)}${hand(650, 300, 0.95, 'point', -18)}${ripple(604, 200)}
    <g opacity=".5" filter="url(#glow)">${icons.eagle(180, 120, 1.2, GOLD)}</g>
  `, { title: 'EAGLE' }); },

  'ealdholt-perch': () => frame(`
    ${lit(427, 250, 240)}
    <path d="M80 360 C200 300 300 340 427 300 S650 250 780 290" fill="none" stroke="${PARCH}" stroke-opacity=".35" stroke-width="2"/>
    ${[[170, 330, 'VILLAGE'], [300, 300, 'FORT'], [427, 280, 'TEMPLE', true], [560, 290, 'RIVERSIDE'], [690, 250, 'THE LAND']].map(([x, y, t, on]) => `
      ${on ? `<circle cx="${x}" cy="${y - 40}" r="34" fill="${GOLD}" opacity=".35" filter="url(#soft)"/>` : ''}
      <g ${on ? 'filter="url(#glow)"' : ''}>${icons.perch(x, y - 40, on ? '#fff1cf' : PARCH)}</g>
      <path d="M${x} ${y - 24} V${y}" stroke="${on ? GOLD : PARCH}" stroke-opacity="${on ? 1 : .4}" stroke-dasharray="2 5"/>
      ${label(x, y + 26, t, { size: 13, color: on ? GOLD : PARCH, spacing: 2 })}`).join('')}
    ${hand(470, 200, 0.8, 'point', -24)}${ripple(440, 238)}
  `, { title: 'A PERCH' }),

  'ealdholt-teleport': () => frame(`
    ${lit(560, 330, 200)}
    <path d="M60 420 L330 300 L524 300 L794 420Z" fill="#1c150c" stroke="${GOLD}" stroke-opacity=".25"/>
    <path d="M300 210 Q450 120 560 330" fill="none" stroke="#ffe1a0" stroke-width="4" stroke-dasharray="6 10" stroke-linecap="round" filter="url(#glow)"/>
    <ellipse cx="560" cy="334" rx="52" ry="16" fill="none" stroke="#ffe4aa" stroke-width="3" filter="url(#glow)"/><ellipse cx="560" cy="334" rx="30" ry="9" fill="${GOLD}" fill-opacity=".35"/>
    ${hand(270, 250, 0.95, 'pinch', -30)}
    <g transform="translate(150 120)">${tile(0, 0, 112, 50, 'WALK', { on: true, icon: '' })}</g>
  `, { title: 'WALK · TELEPORT' }),

  'ealdholt-comfort': () => frame(`
    <rect x="120" y="80" width="614" height="320" rx="40" fill="#2a2214"/>
    <path d="M120 300 L330 210 L524 210 L734 300" fill="none" stroke="${PARCH}" stroke-opacity=".35" stroke-width="2"/>
    ${icons.person(380, 250, PARCH, 1.2)}${icons.person(520, 240, PARCH, 1)}
    <rect x="120" y="80" width="614" height="320" rx="40" fill="url(#vig)" opacity="1"/>
    <ellipse cx="427" cy="240" rx="380" ry="230" fill="none" stroke="#000" stroke-opacity=".75" stroke-width="150" filter="url(#soft)"/>
    <path d="M300 120 A170 60 0 0 1 554 120" fill="none" stroke="${GOLD}" stroke-width="3" filter="url(#glow)"/><path d="M554 120 l-16 -6 M554 120 l-10 13" stroke="${GOLD}" stroke-width="3"/>
    <g transform="translate(560 360)">${tile(0, 0, 120, 46, 'VIGNETTE', { on: true })}${tile(132, 0, 120, 46, 'SNAP TURN')}</g>
  `, { title: 'COMFORT' }),

  'mr-enter': () => frame(`
    <g stroke="${PARCH}" stroke-opacity=".35" fill="none" stroke-width="2"><path d="M140 90 L300 140 L300 400 M714 90 L554 140 L554 400 M300 140 H554"/><rect x="580" y="170" width="90" height="120" stroke-opacity=".25"/></g>
    ${lit(427, 250, 180)}
    <g transform="translate(317 220)">${tile(0, 0, 220, 70, 'MIXED REALITY', { on: true })}</g>
    ${hand(500, 360, 0.9, 'pinch', -20)}${ripple(470, 280)}
  `, { title: 'MIXED REALITY' }),

  'mr-table': () => frame(`
    <g stroke="${PARCH}" stroke-opacity=".3" fill="none" stroke-width="2"><path d="M100 80 L250 130 L250 420 M754 80 L604 130 L604 420 M250 130 H604"/></g>
    ${lit(450, 320, 220)}
    <path d="M250 300 L650 300 L720 360 L180 360 Z" fill="#1c150c" stroke="#ffe4aa" stroke-width="3" stroke-dasharray="10 8" filter="url(#glow)"/>
    <path d="M200 360 V430 M700 360 V430" stroke="${PARCH}" stroke-opacity=".4" stroke-width="5"/>
    <path d="M610 170 L470 320" stroke="#ffe1a0" stroke-width="2.4" stroke-dasharray="4 8" filter="url(#glow)"/>
    ${hand(650, 160, 0.85, 'point', 40)}
  `, { title: 'FIND A TABLE' }),

  'mr-place': () => frame(`
    <g stroke="${PARCH}" stroke-opacity=".3" fill="none" stroke-width="2"><path d="M100 80 L250 130 L250 420 M754 80 L604 130 L604 420 M250 130 H604"/></g>
    <path d="M250 300 L650 300 L720 360 L180 360 Z" fill="#1c150c" stroke="${GOLD}" stroke-opacity=".5" stroke-width="2"/>
    <path d="M200 360 V430 M700 360 V430" stroke="${PARCH}" stroke-opacity=".4" stroke-width="5"/>
    ${board(450, 322, 120)}
    <path d="M450 210 V280" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="3 8"/><path d="M450 284 l-8 -12 M450 284 l8 -12" stroke="${GOLD}" stroke-width="2.4"/>
    ${hand(480, 150, 0.85, 'pinch', -10)}${ripple(458, 112)}
  `, { title: 'PLACE THE BOARD' }),

  'hands-palm': () => frame(`
    ${lit(427, 220, 220)}${fan(427, 330, -1, 1)}
    ${hand(427, 360, 1.05, 'palm', 0)}
  `, { title: 'TURN YOUR PALM UP' }),

  'hands-choose': () => frame(`
    ${lit(427, 200, 200)}${fan(427, 330, 0, 1)}
    ${hand(360, 370, 0.95, 'palm', 0)}${hand(470, 250, 0.8, 'point', -25)}${ripple(437, 180)}
  `, { title: 'TOUCH A CHOICE' }),

  'hands-close': () => frame(`
    ${fan(427, 330, -1, 0.25)}
    <g opacity=".22">${hand(427, 360, 1.05, 'palm', 0)}</g>
    <g transform="translate(427 360) scale(-1 1) translate(-427 -360)">${hand(427, 360, 1.05, 'palm', 0)}</g>
    <g stroke="${IVORY}" stroke-opacity=".55" stroke-width="2" fill="none"><path d="M392 336 q8 -6 16 0 M412 330 q8 -6 16 0 M432 332 q8 -6 16 0"/></g>
    <path d="M300 300 A140 70 0 0 0 554 300" fill="none" stroke="${GOLD}" stroke-width="3" filter="url(#glow)" transform="translate(0 130)"/>
    <path d="M554 430 l-6 -15 M554 430 l-16 2" stroke="${GOLD}" stroke-width="3"/>
  `, { title: 'TURN YOUR PALM AWAY' }),

  'online-create': () => frame(`
    ${lit(427, 240, 200)}
    <g transform="translate(287 150)"><rect width="280" height="180" rx="14" fill="#120d08" fill-opacity=".94" stroke="${GOLD}" stroke-opacity=".6"/>
      <g transform="translate(140 72)" stroke="${GOLD}" stroke-width="2.4" fill="none"><path d="M-22 26 V-22 H22 V26"/><circle cx="12" cy="4" r="2.5" fill="${GOLD}"/><path d="M-36 26 H36"/></g>
      ${tile(40, 118, 200, 46, '', { on: true })}<path d="M140 128 V154 M127 141 H153" stroke="#fff8ea" stroke-width="4" stroke-linecap="round"/></g>
    ${spark(470, 318)}<circle cx="470" cy="318" r="9" fill="none" stroke="#fff1cf" stroke-width="2.4"/><circle cx="470" cy="318" r="3" fill="#fff8e6"/>
  `, { title: 'ONLINE DUEL · A ROOM' }),

  'online-share': () => frame(`
    ${lit(427, 240, 260)}
    <g transform="translate(167 190)">${'K7Q4M2'.split('').map((ch, i) => `<g transform="translate(${i * 88 + (i > 2 ? 24 : 0)} 0)"><rect width="74" height="96" rx="10" fill="url(#tile)" stroke="#ffe4aa" stroke-width="2" filter="url(#glow)"/>${label(37, 66, ch, { size: 52, color: IVORY, weight: 600, spacing: 0 })}</g>`).join('')}
      <path d="M254 48 h12" stroke="${GOLD}" stroke-width="3"/></g>
    <g transform="translate(427 360)" fill="none" stroke="${PARCH}" stroke-opacity=".6" stroke-width="2"><path d="M-40 0 q20 -16 40 0 q20 16 40 0"/></g>
  `, { title: 'THE ROOM CODE' }),

  'online-join': () => frame(`
    ${lit(427, 220, 220)}
    <g transform="translate(222 140)">${'K7Q4M2'.split('').map((ch, i) => `<g transform="translate(${i * 70} 0)"><rect width="60" height="78" rx="9" fill="url(#tile)" stroke="${GOLD}" stroke-opacity="${i < 6 ? .9 : .4}" stroke-width="1.6"/>${label(30, 54, ch, { size: 40, color: IVORY, spacing: 0 })}</g>`).join('')}</g>
    <g transform="translate(327 262)">${tile(0, 0, 200, 56, '', { on: true })}<g transform="translate(100 28)" stroke="#fff8ea" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-16 0 L-4 12 L18 -12"/></g></g>
    ${spark(470, 300)}<circle cx="470" cy="300" r="9" fill="none" stroke="#fff1cf" stroke-width="2.4"/><circle cx="470" cy="300" r="3" fill="#fff8e6"/>
    ${board(427, 400, 70, { tilt: .35 })}
  `, { title: 'JOIN THE ROOM' }),
};
window.PLATES = PLATES;
