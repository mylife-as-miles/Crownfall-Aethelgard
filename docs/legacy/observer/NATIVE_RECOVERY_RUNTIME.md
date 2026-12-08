# Shared raid timeline and Native recovery wiring

The same pure `advanceObserverRaidRecovery` in
`shared/legacy/aethelgard/observer/observer-recovery-runtime.ts` serves Desktop
and Native. It owns no clock, storage, source mesh, route, resident life or UI.
Pass the current `ObserverSave`, exact `worldKey`, source `profile`, authored
population, authoritative `targetMinute`, population pending milliseconds,
verified catalogue `sites()` and optionally the existing chronicle. It returns
`save`, `chronicle`, `status`, `error`, `processedMinute`, `targetMinute`,
`pendingMinutes`, routine-only `residents` and timestamped `realmEvents`.

Apply its returned chronicle/raid/realm/damage/cursor once; do not also run the
old realm/raid poll. Keep the existing clock offsets, powers, follow and voice
owners. `projectObserverRecoveryResidents(save, minute, liveRows, raidRoster)`
applies the current logical outing/raid overlay to the caller's own live sample.
Engine residents are authored-routine projections, never physical body facts.
For visitor dialogue, use returned realm events with their actual `minute` and
existing `happening`/`houseId`; only keep a visitor while current minute is less
than `event.minute + 75`, so old offline arrivals are not resurrected.

Do not clear a saved sky command before processing old checkpoints. The engine
uses only its known 240-minute window and clears it after `processedMinute`
reaches its end. Routine, seeded-weather, phase/rain and outing checkpoints keep
bulk and sliced results equal. No complete weather-command history is invented.
Missing nightly cursors migrate at current time after population catch-up, never
from day0 or `lastRaidDay`. Four calendar days are processed per call; remaining
days stay deferred. Invalid/foreign/future records remain preserved and blocked.
Always call `parseObserverSave(raw, worldKey)` with the expected world identity.

## Native caller changes (root-owned preview file)

The adapter is `main-game-vr/src/legacy/aethelgard/native-observer-recovery.ts`.
It reads the existing population clock, uses the same observer sidecar key,
compares storage before writing, and has no timer. The generated near-hand tray
and target contract include the real controls below; the model/reader/tray pose,
fonts, Home/Play/Pause/Back and other interactions are retained.

1. Import `createNativeObserverRecovery` and `describeNativeRecovery`. Add a
   nullable owner and selected building-key field. Extend `villageSection` with
   `rebuild`, and add `TouchRebuild` to `CONTEXT_NAMES`.
2. When the saved-entry population store is created, create the owner using
   `{worldKey, storage, readPopulation:()=>store.getSnapshot(),
   readSites:()=>this.buildingDamageVisuals?.sites()??null, changed:()=>...}`.
   The visual-owner field name can follow the root's existing integration.
   After the existing 250ms `store.advance()`, call `recovery.advance()`.
   No second interval or observed clock is needed.
3. On change, apply `snapshot.damage.state.buildings` only when its envelope is
   valid to the current exact-source damage visual owner, then render. Reapply
   that valid saved state when a *new* model/visual owner is assigned even if the
   world minute has not changed. Foreign Desktop source bindings stay saved and
   are held by the Quest visual owner; never remap by index/label or claim burn
   projection for them. Source catalogue installation and GPU retirement follow
   the visual author's lifecycle; this adapter never disposes its resources.
4. Bind `TouchRebuild` to toggle the existing `rebuild` tray section. Previous/
   Next buttons select actual `snapshot.rows` keys. For `TouchRepairStart`, read
   `describeNativeRecovery(snapshot, selectedKey)` and, only if `canRebuild` and
   the row has a crew ID, invoke `rebuild(row.key,row.crewId)`. The command checks
   again and commits exactly 12 timber/180 worker-minutes. It never grants
   stock or creates a worker. Only real delivered finite crews can work08–18.
   Both the button and command require a current exact Quest catalogue key;
   foreign or retired-source records remain saved without spending resources.
5. In render, show `TouchRecoveryStatus` only for that section and set its text
   to the description's `reading` with preserved line breaks. Show/enable
   `TouchRepairPrevious`, `TouchRepairNext`, `TouchRepairStart` from
   `canPrevious`, `canNext`, `canRebuild`. `TouchRebuild` is for real saved entry
   only. Existing `bind`/visibility authority prevents hidden controls acting.
6. Flush alongside the existing pagehide/stop flush, then dispose this owner
   before discarding its population store. No original save is reset or rebound.

Native's existing renderer did not read saved observer sky overrides. When wiring,
carry `recovery.environmentOverrideAt(absoluteWorldMinute)` with the existing
world-clock reading and pass it to the third argument of `sampleWorldEnvironment`
in Native `world-environment.ts`. Keep one clock; do not add a sky UI or substitute
Desktop rendering. This makes a still-active saved command and raid rain agree.

The pure tests use source-shaped identity fixtures, not a private model or actual
certified doorway. Generated controls/clock/persistence tests are not headset
interaction, hardware, source visibility or a real burning/rebuild screenshot.
Those remain central integration and actual-runtime gates.
