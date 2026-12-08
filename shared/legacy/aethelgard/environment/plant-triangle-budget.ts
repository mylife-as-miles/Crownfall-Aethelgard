/** Plant triangle budgets for the desktop village: how many triangles of trees, source groundcover and regional grass
 * the view may draw at each quality. Native (Quest) keeps its own budgets.
 *
 * These are the budgets the village was built, approved and filmed with. Audit L-12 (13 Nov 2026) derived much
 * smaller ones from the in-view targets in docs/legacy/PERFORMANCE.md (High trees 510k instead of 9M), without
 * looking at the licensed village; with them the woodland inside and around Ealdholt thinned to a few trees. The
 * former budgets are restored. They are ceilings, not what is drawn: each kind admits cells nearest first and stops
 * at its budget, so a view with fewer plants draws fewer. The riverbank's 24 authored plants fit whole on Low
 * (regional grass 120k), which was L-12's later concern.
 *
 * Extra High (`ultra`) keeps those budgets whole. High draws two thirds of the trees and groundcover and four fifths of
 * the regional grass, for a mid-range discrete card (a Quadro T1000 at 1920 x 1080); the nearest plants are admitted
 * first, so what is lost is at the far edge of the view. */
export type PlantQuality = 'low' | 'medium' | 'high' | 'ultra';
export type PlantBudgetKind = 'trees' | 'groundcover' | 'regionalGroundcover';
export const EALDHOLT_PLANT_TRIANGLE_BUDGETS: Readonly<Record<PlantBudgetKind, Readonly<Record<PlantQuality, number>>>> = Object.freeze({
  trees: Object.freeze({ low: 700_000, medium: 3_000_000, high: 6_000_000, ultra: 9_000_000 }),
  groundcover: Object.freeze({ low: 200_000, medium: 900_000, high: 2_000_000, ultra: 3_000_000 }),
  regionalGroundcover: Object.freeze({ low: 120_000, medium: 250_000, high: 320_000, ultra: 400_000 }),
});
export function ealdholtPlantTriangleBudget(kind: PlantBudgetKind, quality: PlantQuality): number {
  return EALDHOLT_PLANT_TRIANGLE_BUDGETS[kind][quality];
}
