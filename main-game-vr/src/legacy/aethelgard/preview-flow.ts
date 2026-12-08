import { createInheritedBannerDraft, chooseInheritedBannerPreset, type InheritedBannerDraft } from '../../../../shared/legacy/aethelgard/entry-draft';
import { cycleInheritedBannerPart, type InheritedBannerPart } from '../../../../shared/legacy/aethelgard/banner-editor';
import { HERALDRY_PRESETS, defaultHeraldry } from '../../../../shared/legacy/content/heraldry';
import { EALDHOLT_MAX_ZOOM, ealdholtTabletopView } from './preview-placement';
import type { EaldholtViewId } from '../../../../shared/legacy/aethelgard/village-views';

export type EaldholtView = 'intro' | 'banner' | 'village';
export interface EaldholtPreviewFlow {
  readonly view: EaldholtView;
  readonly bannerOrigin: 'intro' | 'village';
  readonly inspectionView: EaldholtViewId;
  readonly draft: InheritedBannerDraft;
  readonly editorPage: 0 | 1 | 2;
  readonly customizing: boolean;
  readonly yaw: number;
  readonly tilt: number;
  readonly zoom: number;
}
export type EaldholtPreviewEvent =
  | { type: 'intro-next' | 'intro-skip' | 'choose-banner' | 'close-edit' | 'banner-next' | 'banner-skip' | 'edit' | 'back' | 'reset-view' }
  | { type: 'preset'; id: string }
  | { type: 'part'; part: InheritedBannerPart; step: 1 | -1 }
  | { type: 'editor-page'; page: 0 | 1 | 2 }
  | { type: 'inspection-view'; id: EaldholtViewId }
  | { type: 'view'; yaw?: number; tilt?: number; zoom?: number };

export const EALDHOLT_EDITOR_PAGES: readonly (readonly InheritedBannerPart[])[] = [
  ['division', 'field0', 'field1'], ['ordinary', 'ordinaryTincture'], ['charge', 'chargeTincture'],
];
export const EALDHOLT_PRESETS = HERALDRY_PRESETS.aethelgard;
export function createEaldholtPreviewFlow(startInVillage = false): EaldholtPreviewFlow {
  return { view: startInVillage ? 'village' : 'intro', bannerOrigin: startInVillage ? 'village' : 'intro', inspectionView: 'overview', draft: createInheritedBannerDraft(), editorPage: 0, customizing: false, yaw: 0, tilt: 0, zoom: 1 };
}
const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));
export function inheritedPartRelevant(flow: EaldholtPreviewFlow, part: InheritedBannerPart): boolean {
  const h = flow.draft.heraldry ?? defaultHeraldry('aethelgard');
  return (part !== 'field1' || h.division !== 'plain')
    && (part !== 'ordinaryTincture' || h.ordinary !== 'none') && (part !== 'chargeTincture' || h.charge !== 'none');
}
export function reduceEaldholtPreviewFlow(flow: EaldholtPreviewFlow, event: EaldholtPreviewEvent): EaldholtPreviewFlow {
  switch (event.type) {
    case 'intro-next': return flow.view === 'intro' ? { ...flow, view: 'banner', bannerOrigin: 'intro' } : flow;
    case 'intro-skip': return flow.view === 'intro' ? { ...flow, view: 'village' } : flow;
    case 'banner-next': return flow.view === 'banner' && flow.draft.heraldry ? { ...flow, view: 'village' } : flow;
    case 'banner-skip': return flow.view === 'banner' ? { ...flow, view: 'village' } : flow;
    case 'edit': return { ...flow, view: 'banner', bannerOrigin: flow.view === 'banner' ? flow.bannerOrigin : flow.view === 'village' ? 'village' : 'intro', customizing: true };
    case 'choose-banner': return flow.view === 'village' ? { ...flow, view: 'banner', bannerOrigin: 'village', customizing: false } : flow;
    case 'close-edit': return flow.view === 'banner' && flow.customizing ? { ...flow, customizing: false } : flow;
    case 'back': return flow.view === 'banner' ? { ...flow, view: flow.bannerOrigin } : flow;
    case 'preset': {
      if (flow.view !== 'banner') return flow;
      const result = chooseInheritedBannerPreset(flow.draft, event.id);
      return result.ok ? { ...flow, draft: result.draft } : flow;
    }
    case 'part': return flow.view === 'banner' && flow.customizing && EALDHOLT_EDITOR_PAGES[flow.editorPage].includes(event.part) && inheritedPartRelevant(flow, event.part)
      ? { ...flow, draft: cycleInheritedBannerPart(flow.draft, event.part, event.step) } : flow;
    case 'editor-page': return flow.view === 'banner' && flow.customizing ? { ...flow, editorPage: event.page } : flow;
    case 'inspection-view': {
      if (flow.view !== 'village') return flow;
      const pose = ealdholtTabletopView(event.id);
      return pose ? { ...flow, inspectionView: event.id, yaw: pose.yaw, tilt: pose.tilt, zoom: pose.zoom } : flow;
    }
    case 'view': {
      if (flow.view !== 'village' || [event.yaw, event.tilt, event.zoom].some(n => n !== undefined && !Number.isFinite(n))) return flow;
      return { ...flow, yaw: clamp(flow.yaw + (event.yaw ?? 0), -Math.PI, Math.PI), tilt: clamp(flow.tilt + (event.tilt ?? 0), -.18, .18), zoom: clamp(flow.zoom + (event.zoom ?? 0), .7, EALDHOLT_MAX_ZOOM) };
    }
    case 'reset-view': {
      if (flow.view !== 'village') return flow;
      const pose = ealdholtTabletopView(flow.inspectionView);
      return pose ? { ...flow, yaw: pose.yaw, tilt: pose.tilt, zoom: pose.zoom } : flow;
    }
  }
}
