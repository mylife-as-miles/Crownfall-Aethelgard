// Writes web/src/assets/lessons-media/index.ts from the files in that folder: each id with a .webp poster, and its .webm
// clip when there is one. Usage: node make-index.mjs
import { readdirSync, writeFileSync } from 'node:fs';
const DIR = '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/game-lessons-wt/web/src/assets/lessons-media';
const files = new Set(readdirSync(DIR));
const ids = [...files].filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort();
const rows = ids.map(id => `  "${id}": { ${files.has(`${id}.webm`) ? `video: new URL("./${id}.webm", import.meta.url).href, ` : ''}poster: new URL("./${id}.webp", import.meta.url).href },`);
writeFileSync(`${DIR}/index.ts`, `// The lessons' demonstration media (shared/lessons/media.ts reads this): a muted WebM clip and its WebP poster per
// recorded step, or a WebP plate drawn in code, as PROVENANCE.md records. URLs only: nothing loads until a lesson card
// or a codex entry asks for it. Written by the lessons-media tools (make-index); do not edit by hand.

export interface LessonMediaFiles { readonly video?: string; readonly poster: string }

export const LESSON_MEDIA_FILES: Readonly<Record<string, LessonMediaFiles>> = {
${rows.join('\n')}
};
`);
writeFileSync(`${DIR}/posters.ts`, `// The lessons' demonstration stills only (shared/lessons/media-poster.ts reads this, for the Quest plate, which shows
// posters and never video): a build that imports this and not index.ts carries none of the clips. URLs only. Written by
// the lessons-media tools (make-index); do not edit by hand.

export const LESSON_MEDIA_POSTERS: Readonly<Record<string, string>> = {
${ids.map(id => `  "${id}": new URL("./${id}.webp", import.meta.url).href,`).join('\n')}
};
`);
console.log(ids.length, 'ids,', ids.filter(id => files.has(`${id}.webm`)).length, 'clips');
