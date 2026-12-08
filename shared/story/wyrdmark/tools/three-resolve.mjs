// SPDX-License-Identifier: MIT
// Node resolve hook for running the Wyrdmark builders outside the bundler (tests, the light bake):
// bare "three" imports resolve to the desktop app's three.js, the same copy the game renders with.
//   node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs <script.ts>
import { register } from 'node:module';
const modules = new URL('../../../../main%20game/node_modules/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
const MG = ${JSON.stringify(modules)};
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') return { url: MG + 'three/build/three.module.js', shortCircuit: true };
  if (specifier.startsWith('three/')) return { url: MG + specifier, shortCircuit: true };
  if (specifier === 'three-mesh-bvh') return { url: MG + 'three-mesh-bvh/src/index.js', shortCircuit: true };
  return nextResolve(specifier, context);
}`), import.meta.url);
