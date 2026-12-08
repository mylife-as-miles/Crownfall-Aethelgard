// SPDX-License-Identifier: MIT
// Cathedral changes under A/B test are built only when their flag is given (?ct=a,b in the preview URL, or CT=a,b
// for Node tools such as the light bake), so the lead can keep or drop each one without reverting history. When a
// flag wins its A/B it becomes the default and its flag is removed from here.
//
//   (cam, the fitted int_hero camera with the larger east rose and moved statues, won c2-ab-1-camera: now the default)
//   (fore, look and refl won c2-ab-2/3/4 and are now the default)
//   (arch and front won c3-ab-1-arch and c3-ab-2-front: now the default, bake gi.bin)
//   stone: coursed cool-grey limestone in the interior's shaders (main game/src/story/wyrdmark/lime.ts): material only, no bake
//   props: oak pews, iron crowns and sconces, tall plinths, wall tomb, rubble (geometry: bake gi.props.bin)
//   under: the under-cathedral behind the breach (zones/cathedral/under.ts; geometry: bake gi.under.bin)
//   (mir tied c2-ab-7-mirror2 and glow won c2-ab-8-glow: both now the default; night lost c2-ab-6 and was removed)

const read = (): string => {
  const search = (globalThis as { location?: { search?: string } }).location?.search;
  if (search !== undefined) return new URLSearchParams(search).get("ct") ?? "";
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CT ?? "";
};
const CT = new Set(read().split(",").map((s) => s.trim()).filter(Boolean));

/** True when the cathedral change `flag` is switched on for this build. */
export const ct = (flag: string): boolean => CT.has(flag);

/** Flags that change geometry, in a fixed order: each combination has its own light bake. */
const GEOMETRY_FLAGS: readonly string[] = ["props", "under"];

/** File name of the light bake that matches this build's geometry, under <asset root>/cathedral/bake/. */
export function cathedralBakeFile(): string {
  const on = GEOMETRY_FLAGS.filter((f) => CT.has(f));
  return on.length ? `gi.${on.join("-")}.bin` : "gi.bin";
}
