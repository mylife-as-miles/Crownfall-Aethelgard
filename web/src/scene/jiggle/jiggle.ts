import * as THREE from "three";
import {
  ClothSolver, JiggleClock, JiggleSquish, bareBoneName, findClothChains, type ChainTuning, type JiggleCapsule, CLOTH_TUNING,
} from "./jiggleMethod";

/**
 * Jiggle physics for the figures (docs/MOTIONBRICKS_INTAKE.md, "Jiggle"). The method is after JigglePhysics by
 * Naelstrof (MIT, github.com/naelstrof/JigglePhysics); jiggleMethod.ts holds it, this file puts it on the figures.
 *
 * - The squish: a carved figure gives a little under a heavy blow, a landing, its body's fall and (very lightly) each
 *   foot plant, and springs back past rest once. Drawn as the figure's squash (PieceView.setJiggleSquash).
 * - The cloth: a Verlet chain on a figure's own cape, tabard, plume, banner, mane or tassel bones, kept off its body
 *   (capsules on its trunk, head and limbs) and off the board. No bones are added: a rig without such bones has no
 *   chain (none of the 24 rigged figures has any yet).
 */
export * from "./jiggleMethod";

const scratchFrom = new THREE.Vector3(), scratchTo = new THREE.Vector3(), applyHead = new THREE.Vector3(), applyChild = new THREE.Vector3();
const turn = new THREE.Quaternion(), boneWorld = new THREE.Quaternion(), parentWorld = new THREE.Quaternion();

/**
 * A cloth chain on a run of bones. The first bone's head follows the animation; the heads of the later bones and a tip
 * past the last chase where the animation puts them (ClothSolver). The bones are then turned to point at the drawn points.
 */
export class JiggleChain {
  private readonly solver: ClothSolver;
  /** Where the animation puts each point this frame. */
  private readonly targets: THREE.Vector3[];
  /** The bones' own local turn when the chain was made: put back before reading a frame no clip drives. */
  private readonly rest: THREE.Quaternion[];
  /** The local turn the chain last wrote, to tell whether a clip has written over it since. */
  private readonly written: THREE.Quaternion[];
  private readonly tipOffset: THREE.Vector3;

  constructor(readonly bones: readonly THREE.Bone[], tuning: ChainTuning = CLOTH_TUNING) {
    this.solver = new ClothSolver(bones.length + 1, tuning);
    this.targets = Array.from({ length: bones.length + 1 }, () => new THREE.Vector3());
    this.rest = bones.map(bone => bone.quaternion.clone());
    this.written = bones.map(bone => bone.quaternion.clone());
    // The tip past the last bone: toward its child if it has one, else on along it from its parent.
    const last = bones[bones.length - 1];
    this.tipOffset = last.children[0]?.position.clone() ?? (last.position.lengthSq() > 1e-10 ? last.position.clone() : new THREE.Vector3(0, .1, 0));
  }

  /** Reads the animated pose (after the clips and a ragdoll, before `step`). */
  read(): void {
    this.bones.forEach((bone, i) => { if (bone.quaternion.equals(this.written[i])) bone.quaternion.copy(this.rest[i]); });
    this.bones[0].parent?.updateWorldMatrix(true, false);
    this.bones[0].updateMatrixWorld(true);
    this.bones.forEach((bone, i) => this.targets[i].setFromMatrixPosition(bone.matrixWorld));
    this.targets[this.bones.length].copy(this.tipOffset).applyMatrix4(this.bones[this.bones.length - 1].matrixWorld);
  }

  step(capsules: readonly JiggleCapsule[], floorY: number, unit: number): void { this.solver.step(this.targets, capsules, floorY, unit); }

  /** Turns the bones to point at the drawn points, `alpha` of the way from the last step to the next. */
  apply(alpha: number): void {
    if (!this.solver.isPrimed) return;
    const last = this.bones.length - 1;
    for (let i = 0; i <= last; i++) {
      const bone = this.bones[i], parent = bone.parent;
      if (!parent) continue;
      // The bones above have just been turned: this one is read as it now stands.
      parent.updateWorldMatrix(true, false);
      bone.updateMatrixWorld(true);
      applyHead.setFromMatrixPosition(bone.matrixWorld);
      if (i < last) applyChild.setFromMatrixPosition(this.bones[i + 1].matrixWorld); else applyChild.copy(this.tipOffset).applyMatrix4(bone.matrixWorld);
      const from = scratchFrom.subVectors(applyChild, applyHead);
      this.solver.drawn(i + 1, alpha, scratchTo);
      const to = scratchTo.sub(applyHead);
      if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) { this.written[i].copy(bone.quaternion); continue; }
      // From where the bone points now to the drawn point below it, as a turn in the world; local = parent^-1 * turn * world.
      turn.setFromUnitVectors(from.normalize(), to.normalize());
      bone.getWorldQuaternion(boneWorld);
      parent.getWorldQuaternion(parentWorld);
      bone.quaternion.copy(parentWorld.invert().multiply(turn.multiply(boneWorld)));
      this.written[i].copy(bone.quaternion);
    }
    this.bones[0].updateMatrixWorld(true);
  }

  /** The bones back to their animated (or rest) turn, and the chain forgotten (a figure taken off the board). */
  reset(): void {
    this.bones.forEach((bone, i) => { if (bone.quaternion.equals(this.written[i])) bone.quaternion.copy(this.rest[i]); });
    this.solver.forget();
  }
}

/** Capsules on a figure's trunk, head and limbs from its own joints: [from, to, radius as a share of its height]. */
const LIMBS: [string, string, number][] = [
  ["hips", "spine02", .11], ["spine02", "neck", .1], ["neck", "head", .05], ["head", "head_end", .07],
  ["leftupleg", "leftleg", .055], ["leftleg", "leftfoot", .045], ["rightupleg", "rightleg", .055], ["rightleg", "rightfoot", .045],
  ["leftarm", "leftforearm", .04], ["leftforearm", "lefthand", .035], ["rightarm", "rightforearm", .04], ["rightforearm", "righthand", .035],
];
const ALIASES: Record<string, string[]> = { spine02: ["spine2", "chest", "upperchest"], head_end: ["headtop_end", "headend"] };

export class JiggleBodyCapsules {
  readonly capsules: { a: THREE.Vector3; b: THREE.Vector3; radius: number }[] = [];
  private readonly ends: [THREE.Object3D, THREE.Object3D, number][] = [];

  constructor(bones: readonly THREE.Bone[]) {
    const byName = new Map(bones.map(bone => [bareBoneName(bone.name), bone] as const));
    const find = (name: string) => byName.get(name) ?? ALIASES[name]?.map(alias => byName.get(alias)).find(Boolean);
    for (const [a, b, radius] of LIMBS) {
      const from = find(a), to = find(b);
      if (!from || !to) continue;
      this.ends.push([from, to, radius]);
      this.capsules.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), radius });
    }
  }

  /** The capsules where this frame's pose puts them (`unit` the figure's height in world units). */
  update(unit: number): void {
    this.ends.forEach(([from, to, share], i) => {
      const capsule = this.capsules[i];
      capsule.a.setFromMatrixPosition(from.matrixWorld);
      capsule.b.setFromMatrixPosition(to.matrixWorld);
      capsule.radius = share * unit;
    });
  }
}

/** What the system needs from a figure (a PieceView is one). */
export interface JiggleFigure {
  readonly visual: THREE.Object3D;
  /** Draws the squish (added to the figure's own landing and crouch squash). */
  setJiggleSquash(amount: number): void;
  /** The figure's height in world units (its capsules and cloth radius scale with it). */
  readonly jiggleUnit: number;
}

interface FigureState {
  /** The update this figure was last seen on: one not seen is forgotten. */
  seen: number;
  squish: JiggleSquish;
  chains: JiggleChain[];
  body: JiggleBodyCapsules | null;
}

export interface JiggleStats { figures: number; chains: number; steps: number; milliseconds: number }

/** The jiggle of every figure on the board, stepped together. `cloth` false keeps only the squish. */
export class JiggleSystem {
  private readonly figures = new Map<JiggleFigure, FigureState>();
  private readonly clock = new JiggleClock();
  private frame = 0;
  /** The last frame's cost, for the cost measure. */
  readonly stats: JiggleStats = { figures: 0, chains: 0, steps: 0, milliseconds: 0 };
  enabled = true;
  cloth = true;

  constructor(private readonly floorY: () => number) {}

  private state(figure: JiggleFigure): FigureState {
    let state = this.figures.get(figure);
    if (!state) {
      const bones: THREE.Bone[] = [];
      figure.visual.traverse(node => { if ((node as THREE.Bone).isBone) bones.push(node as THREE.Bone); });
      const chains = findClothChains(bones).map(chain => new JiggleChain(chain));
      state = { seen: this.frame, squish: new JiggleSquish(), chains, body: chains.length ? new JiggleBodyCapsules(bones) : null };
      this.figures.set(figure, state);
    }
    return state;
  }

  /** The cloth chains a figure has (none on a rig without cloth bones). */
  chainsOf(figure: JiggleFigure): number { return this.state(figure).chains.length; }

  /** A blow, a landing or a fall's impact: the figure compresses by about `amount` (setSquash units) and springs back. */
  kick(figure: JiggleFigure, amount: number): void {
    if (this.enabled) this.state(figure).squish.kick(amount);
  }

  /** A figure leaving the board (captured and gone, swapped, disposed). */
  forget(figure: JiggleFigure): void {
    const state = this.figures.get(figure);
    if (!state) return;
    state.chains.forEach(chain => chain.reset());
    figure.setJiggleSquash(0);
    this.figures.delete(figure);
  }

  /** After the clips (and a ragdoll) have posed every figure this frame. */
  update(delta: number, figures: Iterable<JiggleFigure>): void {
    const started = performance.now();
    if (!this.enabled) {
      for (const figure of [...this.figures.keys()]) this.forget(figure);
      this.clock.reset();
      this.stats.figures = this.stats.chains = this.stats.steps = 0; this.stats.milliseconds = 0;
      return;
    }
    this.clock.advance(delta);
    const { steps, alpha } = this.clock, floor = this.floorY(), frame = ++this.frame;
    let chains = 0, count = 0;
    for (const figure of figures) {
      const state = this.state(figure);
      state.seen = frame; count++;
      for (let i = 0; i < steps; i++) state.squish.step();
      figure.setJiggleSquash(state.squish.sample(alpha));
      if (!state.chains.length) continue;
      if (!this.cloth) { state.chains.forEach(chain => chain.reset()); continue; }
      const unit = figure.jiggleUnit;
      state.body?.update(unit);
      for (const chain of state.chains) {
        chain.read();
        for (let i = 0; i < steps; i++) chain.step(state.body?.capsules ?? [], floor, unit);
        chain.apply(alpha);
        chains++;
      }
    }
    for (const [figure, state] of this.figures) if (state.seen !== frame) this.forget(figure);
    this.stats.figures = count; this.stats.chains = chains; this.stats.steps = steps;
    this.stats.milliseconds = performance.now() - started;
  }
}
