/**
 * The codex's picture where a step has no demonstration media (shared/lessons/media.ts returns null): a plate drawn in
 * code, never a photograph of another screen. Dark stone, a faint board cut into it with light, a filigree frame, and
 * in the middle a roundel bearing the lesson's own device in gold line: a crown over the hall door (Welcome), crossed
 * keys (Settings), crossed swords (setting up a battle), a tower (in the battle), a crowned board (the First Lesson), an
 * oak (House Ealdholt), an open book (Chapters), an hourglass (Chronicles), a star (Showcase), a board on a table (Mixed
 * Reality), an open hand (the hand menu), and two towers joined by an arc (Online Duel).
 */
import type { ReactNode } from "react";
import type { LessonId } from "../../../../shared/lessons/registry";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Each device in a 100 x 100 box, centred on 50, 50. */
const DEVICES: Record<LessonId, ReactNode> = {
  welcome: <g {...line}><path d="M30 86V52a20 20 0 0 1 40 0v34" /><path d="M24 86h52" /><path d="M50 32v54" opacity=".55" /><path d="M34 26l6-12 10 9 10-9 6 12z" /><circle cx="44" cy="64" r="1.6" fill="currentColor" /><circle cx="56" cy="64" r="1.6" fill="currentColor" /></g>,
  settings: <g {...line}><g transform="rotate(-38 50 50)"><circle cx="50" cy="22" r="9" /><path d="M50 31v52M50 70h9M50 78h7" /></g><g transform="rotate(38 50 50)"><circle cx="50" cy="22" r="9" /><path d="M50 31v52M50 70h-9M50 78h-7" /></g></g>,
  "play-setup": <g {...line}><g transform="rotate(-40 50 50)"><path d="M50 12l4 8v46h-8V20z" /><path d="M38 66h24M50 66v14" /><circle cx="50" cy="84" r="3.5" /></g><g transform="rotate(40 50 50)"><path d="M50 12l4 8v46h-8V20z" /><path d="M38 66h24M50 66v14" /><circle cx="50" cy="84" r="3.5" /></g></g>,
  match: <g {...line}><path d="M32 86h36M35 86l4-12h22l4 12" /><path d="M39 74l2-36h18l2 36" /><path d="M34 38h32V24h-7v6h-6v-6h-6v6h-6v-6h-7z" /><path d="M46 58h8" opacity=".6" /></g>,
  first: <g {...line}><path d="M28 50h44v36H28z" /><path d="M28 62h44M28 74h44M39 50v36M50 50v36M61 50v36" opacity=".55" /><path d="M30 42l6-20 14 11 14-11 6 20z" /><circle cx="36" cy="22" r="2" fill="currentColor" /><circle cx="64" cy="22" r="2" fill="currentColor" /><circle cx="50" cy="31" r="2" fill="currentColor" /></g>,
  ealdholt: <g {...line}><path d="M50 88V54M50 70l-9-8M50 64l10-9" /><path d="M50 56c-16 4-30-4-27-17 2-8 9-10 13-9 1-9 9-15 17-13 7-6 19-2 20 7 9 0 14 9 10 16 4 9-5 18-15 15-4 3-11 4-18 1z" /><path d="M38 88h24" /></g>,
  chapters: <g {...line}><path d="M50 32c-8-6-20-8-32-6v52c12-2 24 0 32 6 8-6 20-8 32-6V26c-12-2-24 0-32 6z" /><path d="M50 32v52" /><path d="M26 40c7-1 13 0 18 3M26 50c7-1 13 0 18 3M56 43c5-3 11-4 18-3M56 53c5-3 11-4 18-3" opacity=".55" /></g>,
  chronicles: <g {...line}><path d="M30 16h40M30 84h40" /><path d="M34 16c0 18 32 22 32 34S34 66 34 84M66 16c0 18-32 22-32 34s32 16 32 34" /><path d="M43 76c2-5 12-5 14 0z" fill="currentColor" opacity=".7" /></g>,
  showcase: <g {...line}><path d="M50 14l7 25 25 11-25 11-7 25-7-25-25-11 25-11z" /><circle cx="50" cy="50" r="6" /><path d="M24 24l8 8M76 24l-8 8M24 76l8-8M76 76l-8-8" opacity=".55" /></g>,
  "mixed-reality": <g {...line}><path d="M14 64h72M22 64v22M78 64v22" /><path d="M50 36l26 12-26 12-26-12z" /><path d="M37 42l26 12M63 42L37 54" opacity=".55" /><path d="M50 16v12M44 22h12" /></g>,
  "hand-menu": <g {...line}><path d="M36 86V50l-6-10a4 4 0 0 1 7-4l6 9V20a4 4 0 0 1 8 0v24-28a4 4 0 0 1 8 0v28-22a4 4 0 0 1 8 0v26-18a4 4 0 0 1 8 0v34c0 14-8 22-20 22H44z" /><circle cx="56" cy="62" r="5" opacity=".7" /></g>,
  "online-duel": <g {...line}><path d="M14 86V48h20v38M14 48v-8h5v4h4v-4h2v4h4v-4h5v8" /><path d="M66 86V48h20v38M66 48v-8h5v4h4v-4h2v4h4v-4h5v8" /><path d="M30 38c8-22 32-22 40 0" strokeDasharray="3 5" /><path d="M8 86h84" /></g>,
};

/** The plate for a lesson, filling its frame (preserveAspectRatio: slice keeps the device centred). */
export function CodexPlate({ lesson, label }: { lesson: LessonId; label: string }) {
  const id = `codex-plate-${lesson}`;
  return <svg className="codex-plate" viewBox="0 0 448 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label} data-codex-plate={lesson}>
    <defs>
      <radialGradient id={`${id}-glow`} cx="50%" cy="48%" r="62%">
        <stop offset="0" stopColor="#3a2c17" />
        <stop offset=".55" stopColor="#1a140c" />
        <stop offset="1" stopColor="#0b0907" />
      </radialGradient>
      <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#e9c77a" stopOpacity=".28" />
        <stop offset="1" stopColor="#e9c77a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f3dea6" />
        <stop offset="1" stopColor="#c2924a" />
      </linearGradient>
    </defs>
    <rect width="448" height="200" fill={`url(#${id}-glow)`} />
    {/* The board, cut into the stone with light, receding. */}
    <g stroke="#d9b56a" strokeWidth=".7" fill="none" opacity=".16">
      {Array.from({ length: 9 }, (_, index) => <path key={`r${index}`} d={`M${64 + index * 0} ${200 - index * 7 - (index * index) * 0.9}H${384}`} />)}
      {Array.from({ length: 9 }, (_, index) => { const x = 64 + index * 40; return <path key={`c${index}`} d={`M${x} 200L${224 + (x - 224) * 0.42} ${200 - 8 * 7 - 64 * 0.9}`} />; })}
    </g>
    <rect width="448" height="200" fill={`url(#${id}-glow)`} opacity=".55" />
    {/* Filigree frame: a fine rule with turned corners. */}
    <g fill="none" stroke="#c9a35c" strokeWidth="1" opacity=".55">
      <rect x="10" y="10" width="428" height="180" rx="2" />
      <rect x="15" y="15" width="418" height="170" rx="1.5" opacity=".45" />
      {[[10, 10, 1, 1], [438, 10, -1, 1], [10, 190, 1, -1], [438, 190, -1, -1]].map(([x, y, sx, sy]) => <path key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} d="M0 22c8 0 12-4 12-12M22 0c0 8-4 12-12 12M12 10a3 3 0 1 1 0 .1" />)}
    </g>
    {/* Runes in a ring round the roundel. */}
    <circle cx="224" cy="100" r="76" fill={`url(#${id}-halo)`} />
    <circle cx="224" cy="100" r="62" fill="#120e09" fillOpacity=".72" stroke="#c9a35c" strokeOpacity=".7" strokeWidth="1.2" />
    <circle cx="224" cy="100" r="55" fill="none" stroke="#c9a35c" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="1.5 4.5" />
    <g stroke="#c9a35c" strokeOpacity=".5" strokeWidth="1">
      {Array.from({ length: 12 }, (_, index) => <path key={index} transform={`rotate(${index * 30} 224 100)`} d="M224 32v6" />)}
    </g>
    <g transform="translate(186 62) scale(.76)" style={{ color: "#e7c983", filter: "drop-shadow(0 0 3px rgba(233, 199, 122, .45))" }}>
      {DEVICES[lesson]}
    </g>
    <path d="M150 100h-40M298 100h40" stroke="#c9a35c" strokeOpacity=".45" strokeWidth="1" />
    <path d="M110 100l-6-3v6zM338 100l6-3v6z" fill="#c9a35c" fillOpacity=".55" />
  </svg>;
}
