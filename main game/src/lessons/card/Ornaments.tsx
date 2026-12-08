/**
 * The lesson card's drawn ornament, all in code: the narrator's medallion (a quill over the Hollow King's open crown, in a
 * ringed bronze disc that glows while George speaks), the gold filigree and rune line at the card's foot, the fine motif
 * behind the title, and the ornate gold arrow that points from the card to the control taught. No pictures, no faces.
 */
import { useId } from "react";

/** The narrator's crest. `speaking` lights its voice glow (CSS: a slow pulse, or a steady glow under reduced motion). */
export function NarratorMedallion({ speaking, label }: { speaking: boolean; label: string }) {
  const id = useId().replace(/:/g, "");
  return <span className="lc-medallion" data-speaking={speaking} role="img" aria-label={label}>
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}f`} cx="50%" cy="42%" r="60%"><stop offset="0" stopColor="#2a1d0d" /><stop offset="1" stopColor="#0e0a06" /></radialGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6d58f" /><stop offset=".55" stopColor="#e0a948" /><stop offset="1" stopColor="#9a5f16" /></linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}f)`} stroke={`url(#${id}g)`} strokeWidth="2.2" />
      <circle cx="32" cy="32" r="24.6" fill="none" stroke="#bf791a" strokeOpacity=".6" strokeWidth="1" />
      {/* Eight rune ticks round the band. */}
      {Array.from({ length: 8 }, (_, i) => <path key={i} d="M32 3.6 L33.5 5.4 L32 7.2 L30.5 5.4 Z" fill="#8a520f" transform={`rotate(${i * 45} 32 32)`} />)}
      {/* The open crown of the Hollow King, its centre empty. */}
      <path d="M19 41 L17.6 27 L24.4 33 L32 22.4 L39.6 33 L46.4 27 L45 41" fill="none" stroke="#bf791a" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M19.4 41.2 H44.6 V44.6 H19.4 Z" fill="#8a520f" stroke="#bf791a" strokeWidth=".8" />
      <circle cx="32" cy="21.4" r="1.4" fill="#e0a948" />
      {/* The quill, laid across from the nib (lower left) to the vane's tip (upper right). */}
      <path d="M44.8 14.6 C38.6 15.6 31.2 21 26.2 28.6 C24 32 22.4 35.6 21.6 38.8 L24.2 37.6 C26.6 33.8 30.4 29.6 34.6 26.6 C30.6 30.4 27.6 34.6 25.8 38.4 C33.6 33.4 41.6 25.6 44.8 14.6 Z" fill={`url(#${id}g)`} stroke="#5a3608" strokeWidth=".6" />
      <path d="M44.2 15.6 C37 21.6 29.8 30.2 22.8 39.6" fill="none" stroke="#f1e8d4" strokeWidth=".9" strokeLinecap="round" />
      <path d="M22.8 39.6 L19.2 46 L21.4 45.2 Z" fill="#f1e8d4" stroke="#5a3608" strokeWidth=".5" />
    </svg>
  </span>;
}

/** The gold filigree and rune line at the card's foot: scrolls from a central lozenge, and runes cut along the rule. */
export function FootOrnament() {
  const runes = "M0 0 V5 M0 1.5 L2.4 0 M0 3 L2.4 1.5|M0 0 V5 M0 0 L2.4 2.5 L0 5|M0 5 L1.2 0 L2.4 5 M0.4 3 H2|M0 0 V5 M2.4 0 V5 M0 2.5 L2.4 2.5|M1.2 0 V5 M0 1.2 L2.4 3.8|M0 0 L2.4 5 M2.4 0 L0 5".split("|");
  return <svg className="lc-foot" viewBox="0 0 400 34" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <g fill="none" stroke="#e0a948" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 17 H168 M232 17 H392" strokeOpacity=".4" strokeWidth=".8" />
      <path d="M200 6 L211 17 L200 28 L189 17 Z" strokeWidth="1.2" />
      <path d="M200 11 L205 17 L200 23 L195 17 Z" fill="#e0a948" fillOpacity=".75" stroke="none" />
      {[1, -1].map(side => <g key={side} transform={side < 0 ? "translate(400 0) scale(-1 1)" : undefined}>
        <path d="M211 17 C222 17 226 8 236 8 C244 8 246 15 240 17 C235 18.6 233 13 237 12" strokeWidth="1.1" />
        <path d="M211 17 C222 17 226 26 236 26 C244 26 246 19 240 17" strokeWidth="1.1" strokeOpacity=".8" />
        <path d="M246 17 C256 17 262 11 272 13 C278 14.4 278 20 273 20.4" strokeWidth=".9" strokeOpacity=".7" />
        <circle cx="284" cy="17" r="1.3" fill="#e0a948" stroke="none" fillOpacity=".7" />
        {runes.map((d, i) => <path key={i} d={d} transform={`translate(${298 + i * 12} 14.5)`} strokeWidth=".8" strokeOpacity=".55" />)}
      </g>)}
    </g>
  </svg>;
}

/** The fine motif behind the title (ref. a serif title over a faint ornament): a rose of arcs, very quiet. */
export function TitleMotif() {
  return <svg className="lc-motif" viewBox="0 0 120 60" aria-hidden="true">
    <g fill="none" stroke="#e0a948" strokeWidth=".7">
      <circle cx="60" cy="30" r="22" strokeOpacity=".35" />
      <circle cx="60" cy="30" r="14" strokeOpacity=".3" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M60 8 C66 16 66 22 60 30 C54 22 54 16 60 8 Z" strokeOpacity=".28" transform={`rotate(${i * 30} 60 30)`} />)}
      <path d="M4 30 H34 M86 30 H116" strokeOpacity=".3" />
    </g>
  </svg>;
}

/** The ornate gold arrow, drawn pointing right with its tip at the origin's right end (the host turns it). */
export function GoldArrow() {
  const id = useId().replace(/:/g, "");
  return <svg className="lc-arrow-art" viewBox="0 0 96 48" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe6a8" /><stop offset=".45" stopColor="#e0a948" /><stop offset="1" stopColor="#8a520f" /></linearGradient>
    </defs>
    {/* Tail: a heraldic fleur (two leaves curling back and a lozenge); a stout shaft with a collar; a broad barbed head
        with a bevelled ridge, edged dark so it reads on light and dark grounds alike. */}
    <path d="M4 24 C4 12 16 9 22 17 C18 16 14 19 15 24 C14 29 18 32 22 31 C16 39 4 36 4 24 Z" fill={`url(#${id}a)`} stroke="#3d2405" strokeWidth="1" strokeLinejoin="round" />
    <path d="M17 24 L24 18 L31 24 L24 30 Z" fill={`url(#${id}a)`} stroke="#3d2405" strokeWidth="1" />
    <path d="M30 19.5 H58 V28.5 H30 Z" fill={`url(#${id}a)`} stroke="#3d2405" strokeWidth="1" />
    <path d="M38 17.5 H42 V30.5 H38 Z" fill="#fff0c4" fillOpacity=".55" stroke="#3d2405" strokeWidth=".8" />
    <path d="M52 3 L95 24 L52 45 L59 24 Z" fill={`url(#${id}a)`} stroke="#3d2405" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M59 24 L95 24" stroke="#5a3608" strokeOpacity=".55" strokeWidth="1" />
    <path d="M57 9.5 L86 24 L57 38.5" fill="none" stroke="#fff3d0" strokeOpacity=".7" strokeWidth="1.1" strokeLinejoin="round" />
  </svg>;
}
