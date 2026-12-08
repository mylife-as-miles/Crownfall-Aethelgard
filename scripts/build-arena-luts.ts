/**
 * Writes the arenas' film grades as .cube files (web/src/scene/luts/), from the parameters in the arena look tables:
 * the hall's four (web/src/scene/arena.ts ARENA_LOOKS `filmGrade`) and the arena look's two panorama settings
 * (main game/src/play/arena-look-settings.ts LOOK_SETTINGS `grade`). The game builds the same LUTs from the same
 * parameters at run time (web/src/scene/lutTexture.ts); these files are for a grading tool, and
 * shared/play/arena-grade.test.ts checks they are what the parameters give. Run `npm run luts:arena` after changing one.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { arenaCubes } from "./arena-cubes";

const out = fileURLToPath(new URL("../web/src/scene/luts/", import.meta.url));
mkdirSync(out, { recursive: true });
for (const cube of arenaCubes()) {
  writeFileSync(`${out}${cube.file}`, cube.text);
  console.log(`wrote web/src/scene/luts/${cube.file}`);
}
