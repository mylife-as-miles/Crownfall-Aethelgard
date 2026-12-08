# Online play

Online Duel: two players, two devices, one match. Each player sees the whole match as they always do (the cinematic
duels, the HUD, the headset), and the moves travel between them. Nothing has been provisioned: this document says what
the creator must set up, what it costs, and how the pieces fit, so that provisioning is the only missing step.

## What is built

| Piece | Where |
|---|---|
| Room codes, the wire protocol, positions and hashes, clocks | `shared/play/online/room-code.ts`, `protocol.ts`, `position.ts`, `clock.ts` |
| The session (room, record, offers, reconnects) as a pure state machine | `shared/play/online/session.ts` |
| Transports: BroadcastChannel (two tabs, tests) and Supabase Realtime (raw WebSocket, no SDK) | `shared/play/online/broadcast-channel-transport.ts`, `supabase-realtime-transport.ts`, `transport.ts` |
| Server rules for a server-owned room (reference, used by the tests) | `shared/play/online/referee.ts` |
| Configuration | `shared/play/online/config.ts` (`VITE_CROWNFALL_ONLINE_URL`, `VITE_CROWNFALL_ONLINE_KEY`) |
| The match link (remote moves into the controller's one move path) | `main game/src/play/online/online-link.ts`; hooks marked `// [vr-online]` in `web/src/core/gameController.ts` and `main game/src/play/MatchExperience.tsx` |
| Lobby (create, join with a letter keypad, waiting room) and the HUD panel | `main game/src/play/online/OnlineLobby.tsx`, `OnlineMatchPanel.tsx` |
| Quest: the same lobby on the menu panel | `main-game-vr/src/play/online-availability.ts`; hooks in `quest-state.ts`, `crownfall-system.ts` |

### How a duel runs

1. The host opens **Play → Online Duel → Create room**, chooses the side (first move, second move or random), both
   kingdoms, the battlefield and the clock, and gets a five-letter code (13 consonants: no vowels, so no words; no
   letters mistaken for digits or for each other, so it reads aloud and types cleanly).
2. The guest chooses **Join room**, types the code on the keypad (or a keyboard) and is seated. A third player finds
   the room full.
3. The host presses **Begin duel**. Both clients load the battlefield; the game starts held and the clocks run only
   once both battlefields are up.
4. Moves travel as UCI (`e2e4`, `e7e8q`) with a sequence number (the ply) and the hash of the position after the move.
   Each client checks every move with the rules and compares the hash, so a desync is caught on the move where it
   happens, and repaired from the move list (the host's record wins a conflict; with a server, the server's).
5. The opponent's move enters the match through the same path as the local player's and the computer's moves
   (`GameController.play` → `commit`), so the duel is staged and performed identically: both games draw their duels
   from the same seed with the same kingdoms. Moves are authoritative, presentation is local: a move that arrives
   while a duel is still on screen waits and is played when the board is free.
6. On the opponent's turn the board takes no move (a piece can still be picked up and a move queued for when it is
   the player's turn, as against the computer), and the HUD's online panel says whose move it is. Undo is off.
7. Resign, offer a draw (accept or decline; a move withdraws the offer), and after the game ask for a rematch (the host
   starts it once both agree; same sides and kingdoms, a new seed). Leaving the room forfeits a game in progress.

### Gestures, replays and the shared table

- **Gestures**: Bow, Salute and Raise fist in the online panel send a small message (at most one every 1.5 s); the other
  player's panel shows the gesture with its mark for a few seconds. (Shown as an icon and a line; a figure gesture on
  the board is not done.)
- **Replays**: a finished online game is saved in the replay format the game already has (Watch Replay, Save Replay,
  Showcase → Match Replays), under the two players' names. Its moves are the record both players agreed on
  (`shared/play/online/replay-record.ts`): where this board's game is that game, its PGN is kept whole with every
  capture's combat record; where a repair left it different, the record's moves are written with the shared moves'
  combat records.
- **Co-located Mixed Reality** (two headsets, one real table): WebXR gives two headsets no shared frame, so each
  player places the board on the same table by eye with the Mixed Reality placement. The host's placed width is shared
  (`table` message) so both boards are the same size, and each headset seats its own player: their own side nearest
  them (`shared/play/online/colocated.ts`, tested). The call from the placement into it is not wired yet: the Mixed
  Reality placement lives on another branch; the hook is `link.shareTable(pose.width)` after the host places, and
  `colocatedPose(pose, head, side, session.tableWidth)` before `rigForBoard` on both headsets.

### Reliability

- Broadcast delivers at most once and in no guaranteed order. Every message carries the sender's counter: repeats are
  dropped, and messages that must arrive (moves, offers, results, records) are resent until acknowledged.
- A move that arrives ahead of a missing one waits; a gap that is not filled within 2.5 s asks for the record.
- A dropped player has **60 seconds** to come back (the transport reconnects on its own and the session resumes from
  the move list); after that the game is the other player's by forfeit. A client that is itself offline judges nothing.
- Clocks: each side's game times its own player while their board is free (a duel on screen charges nobody). A move
  carries the mover's clocks; the receiver adopts the mover's own figure. The opponent's running clock is credited half
  the measured round trip when their turn starts here. A player whose own clock runs out says so. An opponent who has
  dropped and whose clock is more than 15 s past zero by this side's estimate loses on time; an opponent who is still
  connected is never flagged by an estimate (their board may still be showing a long duel, which stops their clock;
  the two-tab run caught exactly this).
- Results: a client takes a result another client states only where that client may state it: its own resignation or
  flag, a draw this side offered, a forfeit only if this side's connection really dropped, anything from a server.
  Ends the rules decide (mate, stalemate, repetition, material, fifty moves) come from each side's own record.
- Versioning: every message carries the protocol version. A client of a version this build cannot read is reported
  ("Your opponent is playing another version of Crownfall"), never obeyed.
- Spectators are supported by the session (they follow the record and never act); the menus do not offer them yet.

## What the creator must provision (Supabase)

Nothing below has been done. It takes about ten minutes.

1. **A free-tier Supabase project.** Any region near the players. No database tables are needed: Realtime Broadcast and
   Presence work without them.
2. **Realtime is on by default.** In *Project Settings → Realtime*, leave "Allow public access" on for the simple
   setup below (public channels), or turn it off and use the private-channel rules further down.
3. **The two build settings**, from *Project Settings → API Keys* (or *Data API*):
   ```sh
   VITE_CROWNFALL_ONLINE_URL=https://<project-ref>.supabase.co
   VITE_CROWNFALL_ONLINE_KEY=sb_publishable_...   # the publishable key (or the legacy anon key)
   ```
   Put them in `main game/.env.local` **and** `main-game-vr/.env.local` (the Quest app embeds the desktop build), then
   build. The build refuses a secret or service-role key and falls back to "unavailable".
4. Without them, a release build keeps Online Duel's card as it has always been ("Unavailable in this build"); a
   development build offers only the local transport (two tabs or windows of one browser).

### Optional: private channels (sign-in required)

Public channels let anyone who knows a room code join or listen to it. That is acceptable for casual duels (codes live
minutes, one guest is seated, and every move is checked by the rules). To require signed-in players, turn off "Allow
public access", sign players in (Supabase Auth, e.g. anonymous sign-in), pass the user's access token to the transport
(`accessToken`, `privateChannel: true` in `createSupabaseRealtimeTransport`), and add row-level rules on
`realtime.messages`:

```sql
-- Signed-in players may receive and send broadcasts and presence on Crownfall room topics.
create policy "crownfall players read rooms" on realtime.messages for select to authenticated
  using (realtime.topic() like 'crownfall-%' and realtime.messages.extension in ('broadcast', 'presence'));
create policy "crownfall players write rooms" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'crownfall-%' and realtime.messages.extension in ('broadcast', 'presence'));
```

A stricter rule would check a `room_players` table written by the host. The app code for sign-in is not written yet.

## Security notes

- Only the publishable key ships in the app; it grants Realtime access as the project's settings allow, nothing more.
  `config.ts` refuses keys that look secret (`sb_secret_…`, a service-role JWT).
- Messages are validated field by field before anything acts on them (`protocol.ts`): unknown kinds, malformed moves,
  oversized names or records are dropped.
- Peers check every move with the rules and every position by hash; a doctored client cannot make an illegal move
  stick. In a peer room a doctored client *can* lie about its own clock or refuse to flag; a server-owned room (below)
  closes that.
- Room codes are not secrets; with public channels anyone with the code can watch. Nothing personal is sent: a chosen
  display name, a random per-visit peer id, moves.
- No data is stored: Broadcast is relayed, Presence lives with the socket.

## Cost

- **Supabase Free**: $0. 200 concurrent Realtime connections, 2 million Realtime messages a month, 100 messages per
  second, 256 KB per broadcast. Two active free projects per organization. **A free project pauses after a week without
  activity**; it is resumed from the dashboard (or keep it active, or move to Pro).
- **Supabase Pro**: from $25 a month: 500 connections and 5 million messages included, then $10 per 1,000 peak
  connections and $2.50 per million messages.
- A duel costs about 2 connections and, for a 40-move game, roughly 400 to 800 messages (moves, acknowledgements,
  pings every 4 s, presence). 2 million messages is on the order of 3,000 duels a month.

## Supabase Realtime or Colyseus?

The transport interface takes either. Today's code is written for Supabase (no server to run); this compares it with
a Colyseus server, which the creator asked about. No Colyseus package has been added and no server stood up.

| | Supabase Realtime (as built) | Colyseus |
|---|---|---|
| Hosting | Nothing to run: a managed relay. | A Node.js server that must stay up (a VM or container: Fly.io, Render, Railway, a VPS), or Colyseus Cloud (paid). |
| Cost on free tiers | $0 within 200 connections / 2 M messages a month; the project pauses after a week idle. | The framework is free (MIT). Free container tiers are small and tend to sleep when idle (a cold start before a room opens) or have ended; a small always-on VM is a few dollars a month. |
| Who validates moves | Both clients (rules and hash on every move); the host's record wins a conflict. Clocks are each side's own word. | The server: it checks each move with chess.js and owns the clocks; clients send intents and receive confirmed moves or a refusal. |
| Reconnection | The transport reconnects and rejoins; the session resumes from the move list; 60 s window, then forfeit. | Built in: `allowReconnection(client, seconds)` on the server, `client.reconnect(token)` on the client; the server holds the room state while the player is gone. |
| Matchmaking | Room codes only (any lobby or queue would need a table and a function). | Built in: `joinOrCreate`, room filters, `joinById` for codes, room listings. |
| What the creator provides | A free project and two build settings (above). | A server deployment (Node 20+, a domain with TLS for `wss://`), its upkeep and logs, and one build setting for its address. |

### How a Colyseus transport would slot in

The session already distinguishes pending from confirmed moves and accepts a server's verdict (`authority: "server"`).
`shared/play/online/referee.ts` is the server's rules, proven against the clients in `session.test.ts` ("with a server
that owns the room…"). A Colyseus transport is a thin adapter:

```ts
// Client side (would need the colyseus.js package; not added).
const client = new Client(import.meta.env.VITE_CROWNFALL_SERVER_URL);
function createColyseusTransport(): OnlineTransport {
  let room: Room | null = null;
  return {
    kind: "server", authority: "server", lossy: false,          // the socket delivers in order; no resends
    connect(code, self) {
      // A room per code: the host creates it with the code as its id, the guest joins by id.
      const join = self.role === "host" ? client.create("duel", { code, name: self.name }) : client.joinById(code, { name: self.name });
      join.then(r => {
        room = r; emit({ type: "status", status: "open" });
        r.onMessage("cf", data => emit({ type: "message", data }));          // every envelope, confirmed moves included
        r.onMessage("peers", peers => emit({ type: "peers", peers }));
        r.onLeave(() => reconnect(r.reconnectionToken));                    // client.reconnect(token), with backoff
      });
    },
    send(envelope) { room?.send("cf", envelope); },
    close() { room?.leave(true); },
    subscribe,
  };
}

// Server side (a Colyseus Room; would need the colyseus package; not added).
class DuelRoom extends Room {
  referee = new Referee({ room: this.roomId, serverId: "server", send: (env, to, except) =>
    to ? this.clients.find(c => c.userData.peer === to)?.send("cf", env) : this.broadcast("cf", env, { except: this.clients.find(c => c.userData.peer === except) }) });
  onCreate() { this.roomId = this.metadata.code; this.maxClients = 2; this.onMessage("cf", (client, env) => this.referee.receive(env)); }
  async onLeave(client, consented) {
    if (!consented) try { await this.allowReconnection(client, 60); return; } catch { /* window over */ }
    this.referee.receive({ /* "over": the one who stayed wins by forfeit */ });
  }
}
```

The Referee would gain server-side clocks (it passes the mover's figures through today) and the forfeit on
`allowReconnection` running out. The lobby, the match link and the HUD would not change.

## Verified, and not

- Unit tests (node's runner through tsx): protocol and envelopes, room codes, configuration, the session (seating, a
  full game to mate, out-of-order and repeated delivery, a third of all messages lost, desync caught by hash and
  repaired, a gap filled from the record, reconnect within the window, forfeit after it, leaving, resign, draws,
  rematch, version mismatch, clocks and a silent flag, spectators, a server-owned room with confirmation and refusal),
  the Supabase framing against a fake socket (join, presence, broadcast, heartbeat, reconnect with backoff, refusal),
  and two real `GameController`s playing through the link (the same duels, queued moves while a duel is on screen,
  repair without replay, resign, draw, rematch, clocks).
- Two tabs of the desktop dev server in one headless Chromium (SwiftShader, no GPU) over BroadcastChannel, driven by
  Playwright through the real menus and the board's keyboard path: Online Duel, Create room (code shown), Join room on
  the keypad, waiting room, Begin duel, both battlefields up with the opponent's turn announced, e4, d5, exd5 with the
  pawn duel staged on both screens at once (each from its own side, same fighters, both clocks agreeing), a gesture
  received, Qxd5 reaching both (one run), and a resignation from the HUD that brought up the result on both tabs (the
  result frames could not be written: the machine's disk was full at that moment). One run also caught a real bug,
  since fixed and tested: a connected opponent flagged by estimate while their board was still showing a long capture. Frames and a side-by-side clip are in the vr-online thread's proof folder. Two software-rendered battlefields on
  a shared 4-core machine run at a few frames a minute, so the runs are slow; presence had to be made tolerant of a tab
  that holds its timers for seconds (10 s window, any message counts).
- **Not verified:** the Supabase transport against a real project (none exists); two physical Quests; the Quest
  menu's online card in the IWSDK runtime (the lobby there is the desktop's own screen on the menu panel, whose keypad
  sizes are held to the Quest comfort gates by `main game/src/play/online/keypad.test.ts`).
