/**
 * Input glyphs, drawn in code in the Crownfall manner: a dark bronze body, a fine gold edge, an ivory legend. Keycaps for
 * the keyboard, the pad's face buttons, bumpers, triggers, sticks and D-pad, the mouse, a headset controller's trigger and
 * grip, and hand gestures (pinch, palm, grab, point, poke). They sit in a line of text at its own size (em units) and
 * read as their words to screen readers. No image files: every glyph is a few SVG paths.
 */
import type { ReactNode } from "react";
import type { RichGlyph } from "../../../../shared/lessons/rich-text";
import "./glyphs.css";

/** The pad's face buttons keep a muted hint of their usual colours on the ivory letter, for players who read by colour. */
const FACE_TINT: Readonly<Record<string, string>> = { A: "#9fd08a", B: "#ec8f80", X: "#93b8ec", Y: "#ecd27a" };

/** Display width of a legend, in the cap's 24-unit grid (wide CJK characters count double). */
function legendUnits(text: string): number {
  let units = 0;
  for (const ch of text) units += /[ᄀ-￿]/.test(ch) && !/[←→↑↓−]/.test(ch) ? 13 : /[A-Z0-9]/.test(ch) ? 8.4 : 7.2;
  return units;
}

const KEY_WORDS: Readonly<Record<string, string>> = { Escape: "Esc", " ": "Space", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓" };

function Keycap({ legend }: { legend: string }) {
  const text = KEY_WORDS[legend] ?? legend;
  const width = Math.max(24, Math.round(legendUnits(text) + 12));
  return <svg className="lg-svg" viewBox={`0 0 ${width} 24`} style={{ width: `${(width / 24) * 1.32}em` }} aria-hidden="true">
    <rect className="lg-key-base" x="0.75" y="1.5" width={width - 1.5} height="21.75" rx="4" />
    <rect className="lg-key-top" x="2.25" y="1.5" width={width - 4.5} height="18" rx="3" />
    <path className="lg-key-shine" d={`M5 3.4 H${width - 5}`} />
    <text className="lg-legend" x={width / 2} y="14.6" textAnchor="middle">{text}</text>
  </svg>;
}

function FaceButton({ letter }: { letter: string }) {
  return <svg className="lg-svg" viewBox="0 0 24 24" style={{ width: "1.32em" }} aria-hidden="true">
    <circle className="lg-disc" cx="12" cy="12" r="10.6" />
    <circle className="lg-ring-in" cx="12" cy="12" r="8.4" />
    <text className="lg-legend lg-face" x="12" y="16.1" textAnchor="middle" style={{ fill: FACE_TINT[letter] }}>{letter}</text>
  </svg>;
}

/** Shoulder buttons (LB RB), triggers (LT RT), sticks (LS RS), the D-pad, View and Menu, and a headset's trigger and grip. */
function PadPart({ name }: { name: string }) {
  const wide = name === "LB" || name === "RB" || name === "LT" || name === "RT";
  const width = wide ? 32 : 24;
  let body: ReactNode;
  switch (name) {
    case "LB": case "RB":
      body = <><path className="lg-disc" d="M2 19 V12 Q2 5 10 5 H22 Q30 5 30 12 V19 Z" /><text className="lg-legend" x="16" y="16.3" textAnchor="middle">{name}</text></>; break;
    case "LT": case "RT":
      body = <><path className="lg-disc" d="M5 21 V9 Q5 2.5 12 2.5 H20 Q27 2.5 27 9 V21 Q16 18 5 21 Z" /><text className="lg-legend" x="16" y="15.4" textAnchor="middle">{name}</text></>; break;
    case "LS": case "RS":
      body = <><circle className="lg-disc" cx="12" cy="12" r="10.6" /><circle className="lg-line" cx="12" cy="12" r="6.6" /><circle className="lg-fill" cx="12" cy="12" r="2.2" />
        <path className="lg-line" d="M12 2.6 V4.8 M12 19.2 V21.4 M2.6 12 H4.8 M19.2 12 H21.4" /><text className="lg-legend lg-small" x="12" y="9.2" textAnchor="middle">{name[0]}</text></>; break;
    case "Dpad":
      body = <><path className="lg-disc" d="M8.5 1.8 H15.5 V8.5 H22.2 V15.5 H15.5 V22.2 H8.5 V15.5 H1.8 V8.5 H8.5 Z" /><path className="lg-fill" d="M12 4.2 L13.8 6.8 H10.2 Z M12 19.8 L10.2 17.2 H13.8 Z M4.2 12 L6.8 10.2 V13.8 Z M19.8 12 L17.2 13.8 V10.2 Z" /></>; break;
    case "View":
      body = <><circle className="lg-disc" cx="12" cy="12" r="10.6" /><rect className="lg-line" x="6.8" y="7.6" width="7" height="5.6" rx="1" /><rect className="lg-line" x="10.2" y="10.8" width="7" height="5.6" rx="1" /></>; break;
    case "Menu":
      body = <><circle className="lg-disc" cx="12" cy="12" r="10.6" /><path className="lg-line" d="M7.4 8.4 H16.6 M7.4 12 H16.6 M7.4 15.6 H16.6" /></>; break;
    case "trigger":
      body = <><circle className="lg-disc" cx="12" cy="12" r="10.6" /><path className="lg-line" d="M8.2 6.2 Q15.8 6.2 15.8 12.2 Q15.8 17.8 10.4 18.4" /><path className="lg-fill" d="M9 9.4 Q13.2 9.6 13.2 12.6 Q13 15 10.8 15.6 Z" /></>; break;
    case "grip":
    default:
      body = <><circle className="lg-disc" cx="12" cy="12" r="10.6" /><path className="lg-line" d="M9.2 5.6 Q15.6 7.2 15.4 12.6 Q15.2 17.4 10.6 18.6" /><path className="lg-fill" d="M7.6 8.4 H11 V15.8 H7.6 Q6.6 12 7.6 8.4 Z" /></>;
  }
  return <svg className="lg-svg" viewBox={`0 0 ${width} 24`} style={{ width: `${(width / 24) * 1.32}em` }} aria-hidden="true">{body}</svg>;
}

const HAND_PATHS: Readonly<Record<string, string>> = {
  // Thumb and forefinger meeting in a ring, the other fingers curled.
  pinch: "M7.2 19.6 C5 17.4 5 14.6 6.4 12.6 L9.2 9.2 M9.2 9.2 C10.4 6.8 13.6 6.4 15 8.4 C16.2 10.2 15 12.6 12.6 12.6 C11 12.6 10 11.4 10.2 10.2 M13.6 13.2 L16.6 14.4 M13 15.2 L15.8 16.8 M7.2 19.6 C9 21.2 12.4 21.2 14.4 19.2 L15.8 16.8",
  // An open hand, palm toward the viewer.
  palm: "M8 20.4 C5.8 18.6 5.4 16 5.4 13.4 V10.8 M8.2 12.4 V5.4 M11 11.6 V3.8 M13.8 11.8 V4.8 M16.6 12.8 V7 M5.4 10.8 C5.4 9.6 7.4 9.4 7.6 10.8 L8.2 12.4 M8.2 5.4 C8.2 4 11 4 11 5 M11 3.8 C11 2.6 13.8 2.6 13.8 4 M13.8 4.8 C13.8 3.6 16.6 3.8 16.6 5.4 V7 M16.6 12.8 V15 C16.6 18.4 14.6 21 11.4 21 C10 21 8.9 20.9 8 20.4",
  // A closed fist.
  grab: "M6.4 11.2 C6.4 8.8 8 8 9.2 8.4 C9.6 6.8 11.8 6.6 12.6 7.8 C13.4 6.8 15.4 7 15.8 8.6 C17.2 8.4 18.4 9.6 18 11.6 L17.4 15.4 C16.8 18.8 14.6 20.6 11.6 20.6 C8.6 20.6 6.4 18.4 6.4 15.4 Z M9.2 8.4 V11.2 M12.6 7.8 V11 M15.8 8.6 V11.2 M6.4 12.6 C8.4 12.2 10.4 13 10.6 14.8",
  // The forefinger raised, the others curled.
  point: "M9.6 12.8 V4.6 C9.6 3 12.2 3 12.2 4.6 V11.2 M12.2 10.6 C12.6 9.4 14.6 9.4 14.8 10.8 M14.8 10.8 C15.2 9.8 17.2 10 17.2 11.6 V14.6 C17.2 18.6 15 21 11.8 21 C9.2 21 7.4 19.4 6.6 17.2 L5.4 14 C5 12.6 6.8 11.6 7.8 12.8 L9.6 15",
  // A fingertip touching, with a ripple where it lands.
  poke: "M10 13.6 V6.4 C10 4.8 12.6 4.8 12.6 6.4 V12 M12.6 11.4 C13 10.2 15 10.2 15.2 11.6 M15.2 11.6 C15.6 10.6 17.6 10.8 17.6 12.4 V15.2 C17.6 19 15.4 21.2 12.2 21.2 C9.8 21.2 8 19.8 7.2 17.8 L6 14.8 C5.6 13.4 7.4 12.4 8.4 13.6 L10 15.6 M8.2 3.6 C9.8 1.6 12.8 1.6 14.4 3.6",
};

function Hand({ gesture }: { gesture: string }) {
  return <svg className="lg-svg" viewBox="0 0 24 24" style={{ width: "1.32em" }} aria-hidden="true">
    <circle className="lg-disc" cx="12" cy="12" r="11.2" />
    <path className="lg-hand" d={HAND_PATHS[gesture] ?? HAND_PATHS.point} />
  </svg>;
}

function Mouse({ button }: { button: string }) {
  return <svg className="lg-svg" viewBox="0 0 24 24" style={{ width: "1.32em" }} aria-hidden="true">
    <circle className="lg-disc" cx="12" cy="12" r="11.2" />
    {button === "left" && <path className="lg-fill" d="M12 4.6 C9.4 4.6 7.6 6.6 7.6 9.2 V10.6 H12 Z" />}
    {button === "right" && <path className="lg-fill" d="M12 4.6 C14.6 4.6 16.4 6.6 16.4 9.2 V10.6 H12 Z" />}
    <path className="lg-line" d="M12 4.6 C9.4 4.6 7.6 6.6 7.6 9.2 V14.4 C7.6 17.2 9.6 19.4 12 19.4 C14.4 19.4 16.4 17.2 16.4 14.4 V9.2 C16.4 6.6 14.6 4.6 12 4.6 Z M7.6 10.6 H16.4 M12 4.6 V10.6" />
    {button === "wheel" && <rect className="lg-fill" x="10.9" y="6.4" width="2.2" height="3.6" rx="1.1" />}
    {button === "drag" && <path className="lg-line" d="M2.6 12 H5.2 M3.8 10.8 L2.6 12 L3.8 13.2 M18.8 12 H21.4 M20.2 10.8 L21.4 12 L20.2 13.2" />}
  </svg>;
}

/** One glyph, inline in a line of text. A gesture or mouse glyph that carries its own words shows them after it. */
export function Glyph({ glyph, className }: { glyph: RichGlyph; className?: string }) {
  const art = glyph.kind === "key" ? <Keycap legend={glyph.worded ? glyph.label : glyph.name} />
    : glyph.kind === "pad" ? (["A", "B", "X", "Y"].includes(glyph.name) ? <FaceButton letter={glyph.name} /> : <PadPart name={glyph.name} />)
    : glyph.kind === "hand" ? <Hand gesture={glyph.name} />
    : <Mouse button={glyph.name} />;
  const words = glyph.worded && (glyph.kind === "hand" || glyph.kind === "mouse");
  return <span className={`lg lg-${glyph.kind}${className ? ` ${className}` : ""}`} data-glyph={`${glyph.kind}:${glyph.name}`} role="img" aria-label={glyph.label}>
    {art}{words && <span className="lg-words" aria-hidden="true">{glyph.label}</span>}
  </span>;
}
