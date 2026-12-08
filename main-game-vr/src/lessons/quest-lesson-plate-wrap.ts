// The caption plate's line breaking (quest-lesson-plate.ts), apart from the scene so it can be tested on its own.

/** Breaks `text` into at most `max` lines that fit `width` (by words; by characters for Chinese and Japanese). */
export function wrap(g: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number, max: number): string[] {
  const cjk = /[぀-ヿ㐀-鿿]/.test(text);
  const tokens = cjk ? Array.from(text) : text.split(/(\s+)/);
  const lines: string[] = [];
  let line = '', truncated = false;
  for (const token of tokens) {
    const next = line + token;
    if (line && g.measureText(next.trimEnd()).width > width) {
      lines.push(line.trimEnd()); line = token.trimStart();
      if (lines.length === max) { truncated = true; break; }
    } else line = next;
  }
  if (!truncated && line.trim()) lines.push(line.trim());
  if (truncated) lines[max - 1] = `${lines[max - 1]!.replace(/\s*\S$/, '')}…`;
  return lines;
}
