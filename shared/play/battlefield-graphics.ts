export type BattlefieldGraphics = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export function integratedGraphics(renderer: string): boolean {
  return /Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d|Mali|Adreno|PowerVR|Apple GPU|SwiftShader|llvmpipe/i.test(renderer);
}
/** The next render scale for dynamic resolution: down a step below ~42 fps, up a step from 57, between `minimum`
 * (never above `maximum`) and `maximum`. */
export function nextBattlefieldScale(scale: number, fps: number, maximum = 1, minimum = .5): number {
  const limit = Math.max(.5, Math.min(1, maximum));
  const floor = Math.min(limit, Math.max(.5, minimum));
  if (!Number.isFinite(fps) || fps <= 0) return Math.min(limit, Math.max(floor, scale));
  return fps < 42 ? Math.max(floor, Math.min(limit, scale * .85)) : fps >= 57 ? Math.min(limit, scale * 1.08) : Math.min(limit, Math.max(floor, scale));
}
/**
 * The longest side, in pixels, a model's texture keeps at a graphics setting; Infinity leaves it as authored. Low keeps
 * 1024 and medium 2048; graphics that share the system's memory keep 1024 on medium too, and 2048 on high, so High stays
 * sharp on a discrete card (uncapped) without asking an integrated chip for the full set. `auto` plays as low on those
 * and as medium elsewhere. Uncapped, the Eclipse arena asked for about 1.2 GB of textures (six of them 4096 x 4096 and
 * uncompressed), and loading it on an Intel UHD 630 took the browser's graphics process down with every context on the
 * page. The cap is applied by web/src/scene/textureCap.ts as each model loads.
 */
export function textureSizeCap(quality: BattlefieldGraphics | 'ultra', integrated: boolean): number {
  if (quality === 'high' || quality === 'ultra') return integrated ? 2048 : Infinity;
  return quality === 'low' || integrated ? 1024 : 2048;
}
