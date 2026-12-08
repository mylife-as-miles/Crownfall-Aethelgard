/** Barlow SemiBold advance widths, in its 1000-unit em, from the bundled OFL font
 * public/fonts/7cHqv4kjgoGqM7E30-8c4A.ttf. ASCII32..126 matches the native atlas.
 * Using the font's advances keeps arbitrary imported replay titles inside their live label. */
const ADVANCES = [
  200,335,325,677,567,833,688,155,316,316,398,491,265,404,273,447,568,353,551,531,585,530,529,488,
  533,527,355,314,491,491,491,500,821,648,622,608,618,592,563,613,637,262,581,620,571,715,669,621,
  595,587,613,591,579,636,610,878,616,599,554,403,447,403,465,509,219,522,559,531,559,541,376,549,
  544,255,251,522,239,829,544,556,563,563,376,493,374,541,504,761,516,489,455,350,190,350,522,
] as const;

/** The native atlas is ASCII. Preserve paragraphs, map accents, and show unsupported glyphs honestly. */
export function showcaseSpatialText(value: string): string {
  return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/·/g, '/')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e\n\t]/g, '?');
}

export function showcaseTitleWidth(value: string, fontSize = 16): number {
  let units = 0;
  for (const character of value) units += ADVANCES[character.charCodeAt(0) - 32] ?? ADVANCES[31];
  return units * fontSize / 1000;
}

export function fitShowcaseTitle(value: string, width = 228, fontSize = 16): string {
  const text = showcaseSpatialText(value).replace(/\s+/g, ' ').trim();
  const safeWidth = width - 4; // Four units reserve atlas rounding and pair spacing.
  if (showcaseTitleWidth(text, fontSize) <= safeWidth) return text;
  const ellipsis = '...';
  let prefix = '', used = 0;
  const reserve = showcaseTitleWidth(ellipsis, fontSize);
  for (const character of text) {
    const advance = showcaseTitleWidth(character, fontSize);
    if (used + advance + reserve > safeWidth) break;
    prefix += character; used += advance;
  }
  return prefix.trimEnd() + ellipsis;
}
