/**
 * A lesson line drawn from its rich text (shared/lessons/rich-text.ts): words as they are, keywords lit in gold, and
 * glyphs inline for the input in use. Screen readers hear the plain sentence (each glyph reads as its words).
 */
import { Fragment, useMemo } from "react";
import { parseRichText, segmentGlyph, type RichInput } from "../../../../shared/lessons/rich-text";
import { Glyph } from "./Glyph";

export function RichText({ text, input = "mouse" }: { text: string; input?: RichInput }) {
  const segments = useMemo(() => parseRichText(text), [text]);
  return <>{segments.map((segment, index) => {
    if (segment.type === "text") return <Fragment key={index}>{segment.text}</Fragment>;
    if (segment.type === "mark") return <em key={index} className="lg-kw">{segment.text}</em>;
    return <Glyph key={index} glyph={segmentGlyph(segment, input)!} />;
  })}</>;
}

export { Glyph };
