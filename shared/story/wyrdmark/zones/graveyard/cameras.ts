// SPDX-License-Identifier: MIT
// Graveyard cameras. ext_hero is matched to targets/ext_hero.png: the west front seen from the south-west,
// level, with a vertical lens shift so verticals stay parallel and the horizon sits at 60 % of the frame.

import type { CameraSpec } from "../../zone";
import { HERO, at, yardHeight } from "./plan";

const E = HERO.eye, ahead = at(100, 0);
const low = at(13.5, -0.4), lowTo = at(60, 1.5), br: [number, number] = [-64, -3.2];
export const GRAVEYARD_CAMERAS: readonly CameraSpec[] = [
  { name: "ext_hero", family: "exterior", position: [E[0], E[1], E[2]], target: [ahead[0], E[1], ahead[1]], fov: HERO.fov, shiftY: HERO.shiftY, draw: ["facade", "yard"], note: "Exterior hero target: the burial road to the west front." },
  { name: "ext_road_low", family: "exterior", position: [low[0], yardHeight(low[0], low[1]) + 0.38, low[1]], target: [lowTo[0], -9.2, lowTo[1]], fov: 42, draw: ["facade", "yard"], note: "Ground level on the road (B.01)." },
  { name: "ext_breach", family: "exterior", position: [br[0], -9.4, br[1]], target: [-48, -7.2, -2.2], fov: 48, draw: ["facade", "yard", "under"], note: "Close on the breach." },
  { name: "ext_c1", family: "exterior", position: [at(9.4, -3.4)[0], -10.4, at(9.4, -3.4)[1]], target: [at(12.4, -5.2)[0], -11.1, at(12.4, -5.2)[1]], fov: 42, draw: ["facade", "yard"], note: "Close-up for judging surfaces: the nearest tomb at 3 m." },
  { name: "ext_c2", family: "exterior", position: [at(3.6, 0.6)[0], -10.7, at(3.6, 0.6)[1]], target: [at(8.5, -0.9)[0], -11.9, at(8.5, -0.9)[1]], fov: 44, draw: ["facade", "yard"], note: "Close-up for judging surfaces: the puddle, mud and the first flagstones." },
  { name: "ext_c3", family: "exterior", position: [-66, 2.2, 9], target: [-37, 13, 0], fov: 46, draw: ["facade", "yard"], note: "Close-up for judging surfaces: the west portal from the terrace edge." },
];
