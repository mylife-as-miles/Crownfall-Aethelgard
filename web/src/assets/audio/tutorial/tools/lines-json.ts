// Prints the First Lesson's spoken lines as JSON for make-voice.py: { "<locale>": { "<line id>": "<text>" } }.
import { plainText } from "../../../../../../shared/lessons/rich-text";
import { LESSON_LINES, LESSON_LOCALES } from "../../../../../../shared/play/tutorial/lines";

const out: Record<string, Record<string, string>> = {};
LESSON_LOCALES.forEach((locale, index) => {
  out[locale] = Object.fromEntries(Object.entries(LESSON_LINES).map(([id, row]) => [id, plainText(row[index]!)]));
});
process.stdout.write(JSON.stringify(out));
