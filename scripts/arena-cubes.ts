/**
 * The committed .cube files (web/src/scene/luts/) and what they are made from (build-arena-luts.ts writes them;
 * shared/play/arena-grade.test.ts checks them): one per arena, the hall's four and the arena look's two panorama settings.
 */
import { ARENA_LOOKS, ARENA_ORDER } from "../web/src/scene/arena";
import { lutToCube, type GradeLut } from "../web/src/scene/arenaGrade";
import { LOOK_SETTINGS } from "../main game/src/play/arena-look-settings";

export interface ArenaCube { file: string; title: string; grade: GradeLut; text: string }

export function arenaCubes(): ArenaCube[] {
  const sources: [string, string, GradeLut][] = [
    ...ARENA_ORDER.map((id): [string, string, GradeLut] => [`hall-${id}.cube`, `Crownfall ${ARENA_LOOKS[id].label}`, ARENA_LOOKS[id].filmGrade]),
    ["look-setting1-eclipse.cube", "Crownfall Setting 1 Eclipse", LOOK_SETTINGS[1].grade],
    ["look-setting2-violet-night.cube", "Crownfall Setting 2 Violet Night", LOOK_SETTINGS[2].grade],
  ];
  return sources.map(([file, title, grade]) => ({ file, title, grade, text: lutToCube(grade, title) }));
}
