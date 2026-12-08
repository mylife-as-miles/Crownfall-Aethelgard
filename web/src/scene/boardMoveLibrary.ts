import type * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { LOCAL_MODEL_ROOT } from "../assets/local-model-root";
import { rootTravelOf, validateCombatTracks, type CombatClipMetadata, type CombatVariant } from "./combatAnimationLibrary";

/**
 * How a figure crosses the board on its own feet (`assets/chess/board-moves`, docs/MOTIONBRICKS_INTAKE.md, "Pieces"):
 * one library per rigged figure, generated offline with NVIDIA MotionBricks between the figure's own stance and its
 * own walk and baked onto its own rig. Each holds
 *
 * - `move.start`: from the stance into the walk, ending on the walk frame `walk.phaseFrame`;
 * - `move.walk`: one cycle of the figure's walk at the board's rate (a loop, in place) with the speed its planted feet
 *   travel at (`walk.speed`, rig units a second along the rig's forward);
 * - `move.stop-<frame>`: from that walk frame back into the stance, one per quarter of the cycle;
 * - `move.step-25`, `move.step-50`: one short move from the stance to the stance a quarter or a half square ahead, for a
 *   move too short for a start and a stop (a killer's last steps onto the square it took);
 * - `move.turn-l45` ... `move.turn-180`: stepping turns on the spot, ending in the stance turned by `turn.yawDegrees`.
 *
 * Starts and stops keep their travel in the pelvis, as the combat libraries do; turns end where they began.
 */
export const BOARD_MOVES_VERSION = "crownfall-board-moves-1";

export interface BoardMoveMetadata extends CombatClipMetadata {
  walk?: { phaseFrame?: number; speed?: number; cycleFrames?: number };
  turn?: { yawDegrees: number };
}
export interface BoardMoveVariant extends CombatVariant { metadata: BoardMoveMetadata }
export type BoardMoveLibrary = ReadonlyMap<string, BoardMoveVariant>;

const RORK = "https://r2-pub.rork.com/generated-3d-models/g9111r67kl6tq85g540sd";
const IVORY: Record<string, string> = {
  k: "704a772c-4a50-4619-b5ad-6e2bbf9703b8", q: "13928f19-23a3-46ba-9879-aacca58f2886", b: "6c99342a-e9a5-4959-a59b-c207e15a5c72",
  n: "43f08150-5463-4112-9949-2e1a9a9a6bd2", r: "211b0ba5-2c7f-44ff-8143-b625bca41df1", p: "36d8c7d4-2f42-4672-8908-e9298fce9b69",
};
const LOCAL: Record<string, string> = { b: "solforiz", e: "korvenia", k: "kwind09" };
const KINDS = ["p", "n", "r", "b", "q", "k"] as const;
/** Army skin to the letter its figures' libraries are named with: Aethelgard w, Solforiz b, Korvenia e, Kwind-09 k. */
export const BOARD_MOVE_ARMIES: Record<string, string> = { ivory: "w", sun: "b", empire: "e", kwind: "k" };

/** The rig each library was baked on: a figure whose rig is any other file keeps the old march. */
function sourceRig(figure: string): string | undefined {
  const army = figure[0], kind = figure[1];
  if (!(KINDS as readonly string[]).includes(kind)) return undefined;
  if (army === "w") return `${RORK}/${IVORY[kind]}-rigged.glb`;
  return LOCAL[army] ? `${LOCAL_MODEL_ROOT}/${LOCAL[army]}/${kind}-rigged.glb` : undefined;
}
export function supportsBoardMoveSource(figure: string, riggedUrl: string | undefined): boolean {
  return typeof riggedUrl === "string" && sourceRig(figure) === riggedUrl;
}

const URLS: Record<string, string> = {
  wp: new URL("../assets/chess/board-moves/wp.glb", import.meta.url).href, wn: new URL("../assets/chess/board-moves/wn.glb", import.meta.url).href,
  wr: new URL("../assets/chess/board-moves/wr.glb", import.meta.url).href, wb: new URL("../assets/chess/board-moves/wb.glb", import.meta.url).href,
  wq: new URL("../assets/chess/board-moves/wq.glb", import.meta.url).href, wk: new URL("../assets/chess/board-moves/wk.glb", import.meta.url).href,
  bp: new URL("../assets/chess/board-moves/bp.glb", import.meta.url).href, bn: new URL("../assets/chess/board-moves/bn.glb", import.meta.url).href,
  br: new URL("../assets/chess/board-moves/br.glb", import.meta.url).href, bb: new URL("../assets/chess/board-moves/bb.glb", import.meta.url).href,
  bq: new URL("../assets/chess/board-moves/bq.glb", import.meta.url).href, bk: new URL("../assets/chess/board-moves/bk.glb", import.meta.url).href,
  ep: new URL("../assets/chess/board-moves/ep.glb", import.meta.url).href, en: new URL("../assets/chess/board-moves/en.glb", import.meta.url).href,
  er: new URL("../assets/chess/board-moves/er.glb", import.meta.url).href, eb: new URL("../assets/chess/board-moves/eb.glb", import.meta.url).href,
  eq: new URL("../assets/chess/board-moves/eq.glb", import.meta.url).href, ek: new URL("../assets/chess/board-moves/ek.glb", import.meta.url).href,
  kp: new URL("../assets/chess/board-moves/kp.glb", import.meta.url).href, kn: new URL("../assets/chess/board-moves/kn.glb", import.meta.url).href,
  kr: new URL("../assets/chess/board-moves/kr.glb", import.meta.url).href, kb: new URL("../assets/chess/board-moves/kb.glb", import.meta.url).href,
  kq: new URL("../assets/chess/board-moves/kq.glb", import.meta.url).href, kk: new URL("../assets/chess/board-moves/kk.glb", import.meta.url).href,
};
export function hasBoardMoveLibrary(figure: string): boolean { return Object.prototype.hasOwnProperty.call(URLS, figure); }

/** A board-move clip's metadata, checked as strictly as a combat clip's. */
export function validateBoardMoveMetadata(value: unknown, figure: string, clip: THREE.AnimationClip): BoardMoveMetadata {
  if (!value || typeof value !== "object") throw new Error("Missing board-move metadata");
  const meta = value as BoardMoveMetadata;
  if (meta.version !== BOARD_MOVES_VERSION || meta.archetype !== figure || meta.id !== clip.name || !meta.id.startsWith("move.")
    || !Number.isFinite(meta.fps) || meta.fps <= 0 || !Number.isFinite(meta.duration) || meta.duration <= 0
    || Math.abs(meta.duration - clip.duration) > .002 || !Array.isArray(meta.markers) || !Array.isArray(meta.tags) || !meta.tags.includes("move")) {
    throw new Error("Incompatible board-move metadata");
  }
  for (const marker of meta.markers) {
    if (!marker || typeof marker.name !== "string" || !Number.isInteger(marker.frame) || marker.frame < 0
      || Math.abs(marker.frame / meta.fps - marker.time) > .0001 || marker.time > meta.duration + .001) throw new Error("Invalid board-move marker");
  }
  if (meta.id === "move.walk" && !(Number.isFinite(meta.walk?.speed) && (meta.walk?.speed ?? 0) > 0)) throw new Error("A board walk needs its speed");
  if ((meta.id === "move.start" || meta.id.startsWith("move.stop-")) && !Number.isInteger(meta.walk?.phaseFrame)) throw new Error("A start or stop needs its walk phase");
  if (meta.id.startsWith("move.turn-") && !Number.isFinite(meta.turn?.yawDegrees)) throw new Error("A turn needs its angle");
  return { ...meta, tags: [...meta.tags], markers: [...meta.markers].sort((a, b) => a.time - b.time || a.name.localeCompare(b.name)) };
}

export async function loadBoardMoveLibrary(figure: string, loader: GLTFLoader): Promise<BoardMoveLibrary | null> {
  if (!hasBoardMoveLibrary(figure)) return null;
  const gltf = await loader.loadAsync(URLS[figure]);
  const library = new Map<string, BoardMoveVariant>();
  for (let i = 0; i < gltf.animations.length; i++) {
    const clip = gltf.animations[i];
    validateCombatTracks(clip);
    const metadata = validateBoardMoveMetadata(gltf.parser.json.animations?.[i]?.extras?.crownfall, figure, clip);
    if (library.has(metadata.id)) throw new Error("Duplicate board-move id");
    const variant: BoardMoveVariant = { clip, metadata };
    // Starts and stops carry their travel in the pelvis; the walk is in place and a turn ends where it began.
    if (metadata.id === "move.start" || metadata.id.startsWith("move.stop-") || metadata.id.startsWith("move.step-")) { const travel = rootTravelOf(clip); if (travel) variant.travel = travel; }
    library.set(metadata.id, variant);
  }
  if (!library.has("move.start") || !library.has("move.walk") || ![...library.keys()].some(id => id.startsWith("move.stop-"))) return null;
  return library;
}
