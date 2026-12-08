// The replay record of a game an encyclopedia article plays on the board (shared/chronicles/encyclopedia/replays.ts).
// Loaded only when Watch is pressed, so the menu does not carry chess.js or the lesson's game until then.
import type { EncyclopediaReplayId } from "../../../shared/chronicles/encyclopedia/replays";
import { ENCYCLOPEDIA_REPLAYS } from "../../../shared/chronicles/encyclopedia/replays";
import type { ReplayEntry } from "../../../shared/showcase/types";

export async function encyclopediaReplayEntry(id: EncyclopediaReplayId): Promise<ReplayEntry> {
  const [{ Chess }, { knightGambitPgn }, { replayEntryFromPGN }] = await Promise.all([
    import("chess.js"), import("../../../shared/play/tutorial/knights"), import("../../../shared/showcase/records"),
  ]);
  // One game today; the record carries its seed and both kingdoms, so the replay is exact.
  const pgn = { "knights-harrow": () => knightGambitPgn(Chess) }[id]();
  return replayEntryFromPGN(pgn, { id, source: "match", createdAt: new Date().toISOString(), title: ENCYCLOPEDIA_REPLAYS[id].title });
}
