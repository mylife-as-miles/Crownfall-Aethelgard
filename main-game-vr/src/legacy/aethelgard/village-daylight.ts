import { DirectionalLight, Group, type Object3D, type World } from '@iwsdk/core';
import { EALDHOLT_VILLAGE_DAYLIGHT } from '../../../../shared/legacy/aethelgard/environment/daylight';
import { captureEntityOwner, disposeOwnedEntity, isCurrentEntityOwner, type EntityOwner } from '../entity-owner';

/** Source-space direct daylight only. Existing global menu fill and IBL remain
 * in use, so this shadow-free adaptation is not Desktop photometric parity. */
export interface EaldholtVillageDaylight {
  readonly object: Group; readonly sun: DirectionalLight; readonly disposed: boolean;
  readonly diagnostics: {
    readonly ready: boolean; readonly activeVisibility: boolean;
    readonly sunIntensity: number; readonly sourceOffset: readonly [number, number, number];
    readonly shadowPolicy: 'disabled'; readonly sunCastsShadow: boolean; readonly additionalHemisphere: false;
    readonly coordinates: 'source-metres-parent-inherited-once';
    /** Existing light objects are preserved. The added sun still illuminates
     * every visible same-layer lit mesh while this preview is active. */
    readonly globalMenuLightObjectsUnchanged: true;
  };
  dispose(): void;
}

export function createEaldholtVillageDaylight(): EaldholtVillageDaylight {
  const settings = EALDHOLT_VILLAGE_DAYLIGHT, object = new Group();
  object.name = 'Ealdholt source-space daylight';
  const sun = new DirectionalLight(settings.sunColor, settings.sunIntensity);
  sun.name = 'Ealdholt shadow-free daylight sun'; sun.castShadow = false;
  sun.target.name = 'Ealdholt daylight source target';
  sun.target.position.fromArray(settings.sourceTarget);
  sun.position.fromArray(settings.sourceTarget);
  sun.position.x += settings.sunOffset[0]; sun.position.y += settings.sunOffset[1]; sun.position.z += settings.sunOffset[2];
  object.add(sun, sun.target);
  let disposed = false;
  return { object, sun, get disposed() { return disposed; },
    get diagnostics() {
      let visible = !disposed && object.parent !== null;
      for (let parent: Object3D | null = sun; parent && visible; parent = parent.parent) visible = parent.visible;
      return Object.freeze({ ready: !disposed, activeVisibility: visible, sunIntensity: sun.intensity,
        sourceOffset: [sun.position.x-sun.target.position.x,sun.position.y-sun.target.position.y,sun.position.z-sun.target.position.z] as const, shadowPolicy: 'disabled' as const, sunCastsShadow: sun.castShadow, additionalHemisphere: false as const,
        coordinates: 'source-metres-parent-inherited-once' as const, globalMenuLightObjectsUnchanged: true as const });
    },
    dispose() {
      if (disposed) return; disposed = true;
      object.visible = false; object.removeFromParent(); sun.dispose(); object.clear();
    } };
}

/** The existing staged owner handles rollback and recycled entity guards.
 * This child has unit scale; the model entity supplies .02, focus and tilt. */
export function placeEaldholtVillageDaylight(world: Pick<World, 'createTransformEntity'>,
  model: EntityOwner, own: (release: () => void) => void): EaldholtVillageDaylight {
  if (!isCurrentEntityOwner(model)) throw Error('Village daylight source owner is no longer available.');
  const daylight = createEaldholtVillageDaylight();
  own(() => daylight.dispose());
  if (daylight.disposed) throw Object.assign(Error('Village daylight setup was cancelled.'), { name: 'AbortError' });
  const owner = captureEntityOwner(world.createTransformEntity(daylight.object, { parent: model.entity }));
  own(() => disposeOwnedEntity(owner));
  return daylight;
}
