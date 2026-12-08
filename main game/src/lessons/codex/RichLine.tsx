/**
 * A codex line drawn from its rich text (shared/lessons/rich-text.ts): keywords lit in gold and input glyphs inline,
 * through the lessons' shared glyph components (main game/src/lessons/glyphs), so the codex and the lesson cards draw
 * the same keycaps, pad buttons, hands and mouse.
 */
import type { RichGlyph, RichInput } from "../../../../shared/lessons/rich-text";
import { Glyph, RichText } from "../glyphs/RichText";

/** A single glyph (the codex's prompts and its action buttons). */
export function CodexGlyph({ glyph, className = "" }: { glyph: RichGlyph; className?: string }) {
  return <span className={`codex-glyph ${className}`}><Glyph glyph={glyph} /></span>;
}

/** `text` with its keywords lit and its glyphs drawn for `input`. */
export function RichLine({ text, input, className }: { text: string; input: RichInput; className?: string }) {
  return <span className={className}><RichText text={text} input={input} /></span>;
}
