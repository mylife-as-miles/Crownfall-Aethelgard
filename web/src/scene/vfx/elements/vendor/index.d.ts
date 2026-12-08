// Crownfall: types for vendor/index.js. The library is plain JavaScript and is not type-checked; these name what
// world.ts uses, loosely, so the match's strict settings stay as they are for everything else.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type * as THREE from "three";

export type TierName = "low" | "medium" | "high" | "ultra";
export interface Tier {
  resolution: number; msaa: number; fxScale: number; particles: [number, number]; debris: number; volumeSteps: number;
  noiseSize: number; groundSize: number; reflections: boolean; reflectionScale: number; reflectFx: boolean; maxLights: number;
  shadowLights: number; bloomLevels: number; emission: number; fluidIterations?: number; fluid?: boolean; anamorphic?: boolean;
}
export const TIERS: Record<TierName, Tier>;
export const Q: Tier & { tier: TierName; mobile: boolean; autoResolution: boolean; auto: { emission: number; steps: number } };
export function setTier(name: TierName, overrides?: Partial<Tier>): typeof Q;

export const SkySystem: any;
export function configureWorldFetch(renderer: THREE.WebGLRenderer): void;
export const arenaUniforms: Record<string, THREE.IUniform>;

export const U: Record<string, THREE.IUniform<any>>;
export const ARENA: any;
export function packWorld(dt: number, options?: { maxLights?: number; maxShadowed?: number }): void;
export interface PoolLight { active: boolean; pos: THREE.Vector3; range: number; color: THREE.Color; intensity: number; type: number; release(): void }
export const lights: { items: PoolLight[]; acquire(): PoolLight | null };
export const forces: { items: any[]; acquire(): any };
export const impacts: { add(...args: any[]): any; clear(): void };
export interface Occluder { a: THREE.Vector3; b: THREE.Vector3; radius: number; kind: number; release(): void }
export const occluders: { list: Occluder[]; add(a: THREE.Vector3, b: THREE.Vector3, radius: number, kind?: number): Occluder | null };
export function arenaSDF(p: THREE.Vector3): number;

export function bakeNoise(renderer: THREE.WebGLRenderer, options?: { noiseSize?: number }): void;
export const GroundField: any;
export const Particles: any;
export const TrailRibbons: any;
export const AnalyticRibbons: any;
export const Bolts: any;
export const Volumes: any;
export const Shockwaves: any;
export const FxTarget: any;
export const Lens: any;
export const Spikes: any;
export const Sigils: any;
export const Metaballs: any;
export function bakeFoam(renderer: THREE.WebGLRenderer): Promise<void>;
export const Casts: any;

/** A spell module (spells/<element>.js): its settings, its particle kinds and its create(). */
export interface SpellModule {
  id: string; name: string; element: string; forms?: string[]; shape?: string; timing?: Record<string, number>;
  params: Record<string, number | string>; ranges?: Record<string, unknown>; presets?: Record<string, Record<string, number | string>>;
  kinds?: Record<string, unknown>;
  create(fx: any): any;
  [key: string]: any;
}
export const SPELLS: SpellModule[];
export const ENTRIES: { spell: SpellModule; form: string; name: string; element: string; key: string }[];
