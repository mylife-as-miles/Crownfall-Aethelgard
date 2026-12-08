import type { LegacyExplorationSnapshot } from './contract';
export function createExplorationFigure<T extends { Group: new (...args: any[]) => any }>(three: T, options?: { miniature?: boolean; atlas?: unknown }): {
  root: InstanceType<T['Group']>;
  /** Metres covered by one full gait cycle (two steps). */
  readonly stride: number;
  /** With `walk`, walk mode drives position, facing and a distance-matched gait instead of the snapshot. */
  update(snapshot: LegacyExplorationSnapshot, delta: number, reducedMotion?: boolean, walk?: { x: number; y: number; z: number; yaw: number; speed: number; distance: number } | null): void;
  dispose(): void;
};
