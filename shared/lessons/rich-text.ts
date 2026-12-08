/**
 * The lessons' rich text: a line may carry input glyphs and highlighted keywords, drawn by every renderer (the desktop
 * lesson card and the First Lesson's card in `main game/src/lessons/glyphs`, the Quest plate on its canvas). The words
 * stay what George says: {@link plainText} gives the line without its tokens, and for every spoken line it equals the
 * sentence that was voiced (tested), so no narration changes when a line gains marks.
 *
 * Tokens:
 * - `{in:select}`, `{in:back}`, `{in:next}`, `{in:hear}`, `{in:skip}`: an action, drawn as the right glyph for the input in
 *   use (keyboard and mouse, gamepad, hands, controllers): see {@link resolveAction}.
 * - `{key:G}`: a literal key (a keycap). `{key:Shift}`, `{key:Enter}`, `{key:Esc}`, `{key:←}`, `{key:+}`...
 * - `{pad:A}`: a gamepad button: A B X Y, LB RB LT RT, LS RS (sticks), Dpad, View, Menu; also `trigger` and `grip` for
 *   headset controllers.
 * - `{hand:pinch}`, `{hand:palm}`, `{hand:grab}`, `{hand:point}`, `{hand:poke}`: a hand gesture.
 * - `{mouse:left}`, `{mouse:right}`, `{mouse:wheel}`, `{mouse:drag}`: a mouse action.
 * - `*word*`: a highlighted keyword (one or more words, no tokens inside).
 *
 * Any token may carry its words after a bar, `{key:Shift|Mayús}` or `{hand:pinch|Pincez}`: the words are its plain text
 * (what screen readers and the narration check read), and a keycap shows them as its legend. Without them a key and a
 * pad button read as their own name, a gesture or a mouse action as its English word, and an action as its glyph's name.
 * `\*`, `\{` and `\\` are a literal star, brace and backslash. Anything else in braces, such as the how-to templates'
 * `{control}` placeholders, is left as text.
 */

export type RichInput = "mouse" | "gamepad" | "hands" | "controllers";
export type RichAction = "select" | "back" | "next" | "hear" | "skip";
export type RichGlyphKind = "key" | "pad" | "hand" | "mouse";
export type RichPadButton = "A" | "B" | "X" | "Y" | "LB" | "RB" | "LT" | "RT" | "LS" | "RS" | "Dpad" | "View" | "Menu" | "trigger" | "grip";
export type RichHand = "pinch" | "palm" | "grab" | "point" | "poke";
export type RichMouse = "left" | "right" | "wheel" | "drag";

/** A drawn glyph: what to draw (`kind`, `name`) and its words (`label`, never empty). */
export interface RichGlyph {
  kind: RichGlyphKind;
  /** The key's legend (`G`, `Shift`, `←`), the pad button, the gesture or the mouse action. */
  name: string;
  /** Its plain words: the token's own after a bar, else the default for its kind. */
  label: string;
  /** True when the token gave its own words (`{hand:pinch|Pincez}`): a gesture or mouse glyph then shows them too. */
  worded: boolean;
}

export type RichSegment =
  | { type: "text"; text: string }
  | { type: "mark"; text: string }
  | { type: "glyph"; glyph: RichGlyph; source: string }
  | { type: "action"; action: RichAction; label: string | null; source: string };

export const RICH_ACTIONS: readonly RichAction[] = ["select", "back", "next", "hear", "skip"];
export const RICH_PAD_BUTTONS: readonly RichPadButton[] = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "LS", "RS", "Dpad", "View", "Menu", "trigger", "grip"];
export const RICH_HANDS: readonly RichHand[] = ["pinch", "palm", "grab", "point", "poke"];
export const RICH_MOUSE: readonly RichMouse[] = ["left", "right", "wheel", "drag"];

const HAND_WORDS: Readonly<Record<RichHand, string>> = { pinch: "pinch", palm: "palm", grab: "grab", point: "point", poke: "touch" };
const MOUSE_WORDS: Readonly<Record<RichMouse, string>> = { left: "left button", right: "right button", wheel: "wheel", drag: "drag" };
const PAD_WORDS: Partial<Record<RichPadButton, string>> = { LS: "left stick", RS: "right stick", Dpad: "D-pad", trigger: "trigger", grip: "grip" };

const glyphOf = (kind: RichGlyphKind, name: string, words: string | null): RichGlyph | null => {
  if (!name) return null;
  if (kind === "pad" && !RICH_PAD_BUTTONS.includes(name as RichPadButton)) return null;
  if (kind === "hand" && !RICH_HANDS.includes(name as RichHand)) return null;
  if (kind === "mouse" && !RICH_MOUSE.includes(name as RichMouse)) return null;
  const fallback = kind === "hand" ? HAND_WORDS[name as RichHand] : kind === "mouse" ? MOUSE_WORDS[name as RichMouse] : kind === "pad" ? PAD_WORDS[name as RichPadButton] ?? name : name;
  return { kind, name, label: words || fallback, worded: !!words };
};

/** One `{kind:value|words}` token's segment, or null when it is not a token (left as text). */
function tokenSegment(body: string, source: string): RichSegment | null {
  const colon = body.indexOf(":");
  if (colon <= 0) return null;
  const kind = body.slice(0, colon);
  const rest = body.slice(colon + 1);
  const bar = rest.indexOf("|");
  const name = (bar < 0 ? rest : rest.slice(0, bar)).trim();
  const words = bar < 0 ? null : rest.slice(bar + 1).trim() || null;
  if (kind === "in") return RICH_ACTIONS.includes(name as RichAction) ? { type: "action", action: name as RichAction, label: words, source } : null;
  if (kind !== "key" && kind !== "pad" && kind !== "hand" && kind !== "mouse") return null;
  const glyph = glyphOf(kind, name, words);
  return glyph ? { type: "glyph", glyph, source } : null;
}

/** A line's segments, in order. Adjacent text is merged; an unmatched star or an unknown token stays as text. Pure. */
export function parseRichText(text: string): RichSegment[] {
  const out: RichSegment[] = [];
  const pushText = (value: string, type: "text" | "mark" = "text") => {
    if (!value) return;
    const last = out[out.length - 1];
    if (type === "text" && last?.type === "text") last.text += value;
    else out.push({ type, text: value });
  };
  let buffer = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === "\\" && i + 1 < text.length && "*{\\}".includes(text[i + 1]!)) { buffer += text[i + 1]; i += 2; continue; }
    if (ch === "{") {
      const close = text.indexOf("}", i + 1);
      if (close > i) {
        const source = text.slice(i, close + 1);
        const segment = tokenSegment(text.slice(i + 1, close), source);
        if (segment) { pushText(buffer); buffer = ""; out.push(segment); i = close + 1; continue; }
      }
      buffer += ch; i += 1; continue;
    }
    if (ch === "*") {
      // A keyword runs to the next unescaped star with no brace token in between; it must not be empty or space-padded.
      let j = i + 1, word = "";
      while (j < text.length && text[j] !== "*") {
        if (text[j] === "\\" && j + 1 < text.length && "*{\\}".includes(text[j + 1]!)) { word += text[j + 1]; j += 2; continue; }
        word += text[j]; j += 1;
      }
      if (j < text.length && word.length > 0 && word === word.trim() && !/\{\w+:[^}]*\}/.test(word)) {
        pushText(buffer); buffer = ""; pushText(word, "mark"); i = j + 1; continue;
      }
      buffer += ch; i += 1; continue;
    }
    buffer += ch; i += 1;
  }
  pushText(buffer);
  return out;
}

/** The glyph an action is drawn as for `input`: keyboard keys for mouse and keyboard, the pad's face buttons, a gesture
 * for hands, the trigger and buttons for controllers. */
export function resolveAction(action: RichAction, input: RichInput = "mouse"): RichGlyph {
  const table: Readonly<Record<RichInput, Readonly<Record<RichAction, [RichGlyphKind, string]>>>> = {
    mouse: { select: ["key", "Enter"], next: ["key", "Enter"], back: ["key", "Esc"], hear: ["key", "H"], skip: ["key", "N"] },
    gamepad: { select: ["pad", "A"], next: ["pad", "A"], back: ["pad", "B"], hear: ["pad", "Y"], skip: ["pad", "X"] },
    hands: { select: ["hand", "pinch"], next: ["hand", "pinch"], back: ["hand", "palm"], hear: ["hand", "poke"], skip: ["hand", "poke"] },
    controllers: { select: ["pad", "trigger"], next: ["pad", "trigger"], back: ["pad", "B"], hear: ["pad", "Y"], skip: ["pad", "X"] },
  };
  const [kind, name] = (table[input] ?? table.mouse)[action];
  return glyphOf(kind, name, null)!;
}

/** A segment's glyph, with actions resolved for `input`; null for text and keywords. */
export function segmentGlyph(segment: RichSegment, input: RichInput = "mouse"): RichGlyph | null {
  if (segment.type === "glyph") return segment.glyph;
  if (segment.type !== "action") return null;
  const glyph = resolveAction(segment.action, input);
  return segment.label ? { ...glyph, label: segment.label, worded: true } : glyph;
}

/** A segment's plain words. */
export function segmentText(segment: RichSegment, input: RichInput = "mouse"): string {
  if (segment.type === "text" || segment.type === "mark") return segment.text;
  return segmentGlyph(segment, input)!.label;
}

/** The line without its tokens: keywords as their words, glyphs as their words (actions resolved for `input`). For a
 * spoken line this is exactly what George says. */
export function plainText(text: string, input: RichInput = "mouse"): string {
  return parseRichText(text).map(segment => segmentText(segment, input)).join("");
}

/** True when the line carries any token or keyword (a renderer can skip the rich path otherwise). */
export function isRich(text: string): boolean {
  return parseRichText(text).some(segment => segment.type !== "text");
}
