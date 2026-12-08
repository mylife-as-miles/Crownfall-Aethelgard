// Games an encyclopedia article can play on the board. An article names one in its front matter
// (`replay: knights-harrow`); the build refuses any other name, and both readers offer the same control.
// The interface wording is in interface.ts. The game itself lives with the lesson that teaches it
// (shared/play/tutorial/knights.ts), and the desktop app builds its replay record from there.

export type EncyclopediaReplayId = "knights-harrow";

export const ENCYCLOPEDIA_REPLAYS: Readonly<Record<EncyclopediaReplayId, { readonly title: string; readonly moves: number }>> = Object.freeze({
  // The Knight's Harrow: exact, with the seed and both kingdoms in its record. 108 moves, a draw by stalemate.
  "knights-harrow": Object.freeze({ title: "The Knight's Harrow", moves: 108 }),
});

export const isEncyclopediaReplay = (id: unknown): id is EncyclopediaReplayId =>
  typeof id === "string" && Object.prototype.hasOwnProperty.call(ENCYCLOPEDIA_REPLAYS, id);
