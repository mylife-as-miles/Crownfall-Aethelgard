import type { Entity, Object3D } from '@iwsdk/core';

/** Entity handles can be recycled while an asynchronous environment is loading. */
export interface EntityOwner { entity: Entity; generation: number; object: Object3D }
export function captureEntityOwner(entity: Entity): EntityOwner {
  if (!entity.active || !entity.object3D) throw Error('Environment parent is no longer available');
  return { entity, generation: entity.generation, object: entity.object3D };
}
export function isCurrentEntityOwner(owner: EntityOwner): boolean {
  return owner.entity.active && owner.entity.generation === owner.generation && owner.entity.object3D === owner.object;
}
export function disposeOwnedEntity(owner: EntityOwner): void {
  if (isCurrentEntityOwner(owner)) owner.entity.dispose({ disposeResources: false });
}
