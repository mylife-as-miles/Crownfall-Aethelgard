// Node resolve hook: bare "three" imports from the worktree resolve to the desktop app's three.js.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
const MG = 'file:///home/user/Crownfall/main%20game/node_modules/';
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') return { url: MG + 'three/build/three.module.js', shortCircuit: true };
  if (specifier.startsWith('three/')) return { url: MG + specifier, shortCircuit: true };
  if (specifier === 'three-mesh-bvh') return { url: MG + 'three-mesh-bvh/src/index.js', shortCircuit: true };
  return nextResolve(specifier, context);
}`), import.meta.url);
