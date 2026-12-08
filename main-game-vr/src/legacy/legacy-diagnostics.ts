// Development-only diagnostics for automated verification of My Legacy: lets a
// browser-runner script drive the per-frame update path in isolation (to prove
// it does not allocate, and to time it) and read the environment's own stats.
// Installed only when import.meta.env.DEV is true, so production builds never expose it.

import type { LegacyEnvironmentStats } from '../../../shared/legacy/environment-contract';
import type { SettlementSnapshot } from '../../../shared/legacy/settlement/contract';
import type { SettlementRenderInfo } from '../../../shared/legacy/settlement/render';
import type { CombinedWorldKitInfo } from '../../../shared/legacy/worlds/combined/kit';
import {unsupportedLegacyMainPassDrawReport,type LegacyMainPassDrawReport} from '../../../shared/legacy/draw-diagnostics';

export interface LegacyDiagnosticsTarget {
  update(delta: number, time: number): void;
  environmentStats(): LegacyEnvironmentStats | null;
  settlementSnapshot(): SettlementSnapshot | null;
  settlementRenderInfo(): SettlementRenderInfo | null;
  settlementSourceInfo(): CombinedWorldKitInfo | null;
  /** Walk mode: the walk panel's model and the environment's walk state (sequence, world pose, collision world). */
  walkInfo?(): unknown;
}

export interface LegacyDiagnostics {
  /** Runs the Legacy per-frame update this many times at 72 Hz steps and returns the final time. */
  runUpdates(frames: number): number;
  /** Runs the update path this many times and returns the main-thread milliseconds it took in total. */
  timeUpdates(frames: number): number;
  environmentStats(): LegacyEnvironmentStats | null;
  /** Detached observations of the live estate; these cannot change its layout or scene. */
  settlementSnapshot(): SettlementSnapshot | null;
  settlementRenderInfo(): SettlementRenderInfo | null;
  settlementSourceInfo(): CombinedWorldKitInfo | null;
  walkInfo(): unknown;
  /** Trace-only: the SDK owns XR eye/main rendering, so this adapter currently
   * returns the shared unsupported report, never a fabricated desktop count. */
  mainPassDrawAttribution?(): LegacyMainPassDrawReport;
}

declare global {
  interface Window {
    __crownfallLegacyDiagnostics?: LegacyDiagnostics;
  }
}

export function installLegacyDiagnostics(target: LegacyDiagnosticsTarget,options:{worldTrace?:boolean}={}): () => void {
  let time = 0;
  const runUpdates = (frames: number): number => {
    for (let frame = 0; frame < frames; frame++) {
      time += 1 / 72;
      target.update(1 / 72, time);
    }
    return time;
  };
  window.__crownfallLegacyDiagnostics = {
    runUpdates,
    timeUpdates(frames: number): number {
      const start = performance.now();
      runUpdates(frames);
      return performance.now() - start;
    },
    environmentStats: () => target.environmentStats(),
    settlementSnapshot: () => structuredClone(target.settlementSnapshot()),
    settlementRenderInfo: () => structuredClone(target.settlementRenderInfo()),
    settlementSourceInfo: () => structuredClone(target.settlementSourceInfo()),
    walkInfo: () => structuredClone(target.walkInfo?.() ?? null),
  };
  const trace=options.worldTrace??(typeof location!=='undefined'&&new URLSearchParams(location.search).get('ealdholtWorldTrace')==='1');
  if(trace){
    const unsupported=unsupportedLegacyMainPassDrawReport('native-sdk-eye/main-render-owner-not-instrumented; no XR attribution claimed');
    window.__crownfallLegacyDiagnostics.mainPassDrawAttribution=()=>structuredClone(unsupported);
  }
  return () => { delete window.__crownfallLegacyDiagnostics; };
}
