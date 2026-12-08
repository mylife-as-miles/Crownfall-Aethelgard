// Prints the Knight's Harrow's spoken lines as JSON for make-voice.py --set knights: { "<locale>": { "<line id>": "<text>" } }.
import { plainText } from "../../../../../../shared/lessons/rich-text";
import { KNIGHT_LINES, LESSON_LOCALES } from "../../../../../../shared/play/tutorial/lines";

const out: Record<string, Record<string, string>> = {};
LESSON_LOCALES.forEach((locale, index) => {
  out[locale] = Object.fromEntries(Object.entries(KNIGHT_LINES).map(([id, row]) => [id, plainText(row[index]!)]));
});
process.stdout.write(JSON.stringify(out));
