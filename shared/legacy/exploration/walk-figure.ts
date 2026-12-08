/**
 * How walk mode drives whatever draws the walking member. The walk controller (walk.ts) never sees the figure: the
 * platform turns the walker's state into a WalkFigurePose each frame and hands it to a WalkFigure. Today's figure is
 * the procedural house envoy (figures.js, adapted by `proceduralWalkFigure`); a skinned character with idle, walk
 * and run clips implements the same interface, reading `locomotion` for its clip weights and playback rates.
 * Pure: no three.
 */
import { locomotionBlend } from "./walk";
import type { LocomotionBlend, LocomotionClips, WalkCharacterState } from "./walk";
import type { LegacyExplorationSnapshot } from "./contract";

export interface WalkFigurePose {
  /** Feet position, already eased over step-ups. */
  x: number;
  y: number;
  z: number;
  /** Facing, radians; 0 faces +z (three.js rotation.y). */
  yaw: number;
  /** Ground speed, metres per second. */
  speed: number;
  /** Metres walked since entering walk mode, for distance-matched gait cycles. */
  distance: number;
  running: boolean;
  /** Always true today: the walker is kinematic and never leaves walkable ground. Present for figures with a fall. */
  grounded: boolean;
  /** Clip weights and playback rates for this speed and the figure's own clip speeds. */
  locomotion: LocomotionBlend;
}
export interface WalkFigure {
  /** The ground speeds at which the figure's walk (and run) cycles keep its feet planted. */
  readonly clips: LocomotionClips;
  /** One frame: a pose while walking, null when walk mode is not driving the figure. */
  update(pose: WalkFigurePose | null, deltaSeconds: number, reducedMotion: boolean): void;
  dispose(): void;
}

export function walkFigurePose(state: WalkCharacterState, clips: LocomotionClips): WalkFigurePose {
  return { x: state.position.x, y: state.visualY, z: state.position.z, yaw: state.yaw, speed: state.speed, distance: state.distance,
    running: state.running, grounded: true, locomotion: locomotionBlend(state.speed, clips) };
}

/** The procedural envoy as returned by createExplorationFigure (figures.js). */
interface ProceduralEnvoy {
  readonly stride: number;
  update(snapshot: LegacyExplorationSnapshot, delta: number, reducedMotion?: boolean, walk?: { x: number; y: number; z: number; yaw: number; speed: number; distance: number } | null): void;
  dispose(): void;
}
/**
 * Today's walking figure: the procedural envoy, whose single gait cycle advances by distance over its measured
 * stride. It still follows route travel from the snapshot when walk mode is off.
 */
export function proceduralWalkFigure(envoy: ProceduralEnvoy, snapshot: () => LegacyExplorationSnapshot): WalkFigure {
  // One cycle per stride at an ordinary walking cadence (about one stride a second).
  const clips: LocomotionClips = { walkSpeed: envoy.stride };
  return {
    clips,
    update(pose, delta, reducedMotion) {
      envoy.update(snapshot(), delta, reducedMotion, pose ? { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, speed: pose.speed, distance: pose.distance } : null);
    },
    dispose() { envoy.dispose(); },
  };
}
