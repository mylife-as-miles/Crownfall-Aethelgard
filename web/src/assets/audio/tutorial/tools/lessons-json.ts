// Prints the lessons' spoken lines (plain words, without rich-text marks) as JSON for make-voice.py --set lessons: { "<locale>": { "<lesson>.<step>": "<text>" } },
// in voicing order (Welcome and House Ealdholt first). The milestone-2 lessons' lines (vr-mr, vr-hands, vr-online) come
// last: their screens are on those branches, and their narration waits for them here.
import { plainText } from "../../../../../../shared/lessons/rich-text";
import { LESSONS_LINES, LESSONS_LOCALES } from "../../../../../../shared/lessons/lines";

const ORDER = ["welcome.", "ealdholt.", "play-setup.", "match.", "settings.", "chronicles.", "chapters.", "showcase.", "mixed-reality.", "hand-menu.", "online-duel."];
const keys = Object.keys(LESSONS_LINES).filter(key => ORDER.some(prefix => key.startsWith(prefix)))
  .sort((a, b) => ORDER.findIndex(prefix => a.startsWith(prefix)) - ORDER.findIndex(prefix => b.startsWith(prefix)));
const out: Record<string, Record<string, string>> = {};
LESSONS_LOCALES.forEach((locale, index) => { out[locale] = Object.fromEntries(keys.map(key => [key, plainText(LESSONS_LINES[key]![index]!)])); });
process.stdout.write(JSON.stringify(out));
