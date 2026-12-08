// SPDX-License-Identifier: MIT
// Cathedral cameras. int_hero is matched to targets/int_hero.png; the rest are gameplay cameras judged for
// photoreal quality without a target.

import type { CameraSpec } from "../../zone";

export const CATHEDRAL_CAMERAS: readonly CameraSpec[] = [
  // fitted to targets/int_hero.png (14 anchors, 23 px rms): square to the nave, the vanishing point moved right by a lens
  // shift so the near board edge stays level as in the target
  { name: "int_hero", family: "interior", position: [-29.43, 10.82, 6.47], target: [19.85, 2.36, 5.77], fov: 58.7, shiftX: 0.135, shiftY: 0.036, note: "Interior hero target: the nave looking east from the west gallery." },
  { name: "door", family: "interior", position: [-33.2, 1.7, 0], target: [20, 3, 0], fov: 50, note: "On the west threshold looking down the nave." },
  { name: "int_pier", family: "interior", position: [5.6, 1.65, 11.6], target: [10, 3.4, 16.2], fov: 52, note: "Eye level 1.5 m from the pin pier, with a pew end in frame." },
  { name: "int_altar", family: "interior", position: [29.5, 3.2, 5.5], target: [42, 5, -0.5], fov: 44, note: "The altar, its statues and the reredos from the last pews." },
  { name: "int_board", family: "interior", position: [-15.5, 11.5, 13.2], target: [0.5, 0.3, 0], fov: 46, note: "Three-quarter tactical view of the whole board (G4)." },
  { name: "int_over", family: "interior", position: [-2.5, 36, 0.01], target: [0.5, 0.3, 0], fov: 42, note: "The one overhead board reveal (G3)." },
  { name: "int_west", family: "interior", position: [37, 5.2, 0], target: [-34, 17, 0], fov: 55, note: "From the altar steps looking back at the west rose." },
];
