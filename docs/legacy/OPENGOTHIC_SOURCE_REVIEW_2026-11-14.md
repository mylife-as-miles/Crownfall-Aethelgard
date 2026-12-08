# OpenGothic source selection — 14 November 2026

Source: `Try/OpenGothic`, `master` pinned to
[`14a865a5182f52d596c83f1d99bd1abb4f6afb50`][pin]. Actual implementation bodies
were inspected. The selected queue/retry logic is adapted into Crownfall's shared
resident action module, with the original MIT notice preserved. The native engine,
assets and original game scripts are not dependencies of that module.

## Source reuse is available

The root [LICENSE][license] is MIT, copyright 2019 Try. The inspected own files
`common/world/aiqueue.{h,cpp}` and `common/world/objects/{npc,interactive}.cpp`
have no conflicting file-level licence notice. A TypeScript adaptation of their
own queue code can retain MIT compatibility with Crownfall by preserving the
copyright and full permission/disclaimer notice alongside the adapted source.
No change to Crownfall's project licence is required for that selection.

This does not license Gothic's commercial data/scripts, which the [README][readme]
requires separately, or automatically cover every external library/submodule.
No original-game data or dependency implementation is needed for the selected
deque/retry adaptation. OpenGothic's claimed game completeness was not reproduced.

## Selected material implementation

Adapt the **serializable resident command deque and retained-front retry**:

- [AiQueue save/load][queue-save] serializes pending actions in order.
- [pushBack/pushFront/pop][queue-order] preserve order; adjacent NPC look commands
  coalesce, while normal work commands do not. Removed world items invalidate
  their queued reference instead of leaving a dangling pointer.
- [Npc action dispatch][dispatch] pops one action and pushes that same action
  back to the front when prerequisites are unfinished.
- [Npc queue priority][priority] runs explicit queued actions before the ordinary
  routine. [AI-state persistence][state-save] also saves active wait/deadline
  state; saving the deque alone would not reproduce this behavior.

The Crownfall application is a saved approach → reserve → face → perform → release
sequence for ordinary household/work interactions, with urgent safety actions
preempting routine work. Stable resident/place/asset IDs replace C++ pointers.
Actual navigation and animation/contact receipts remain the authority for step
completion; a blocked approach retries without inventing arrival or work credit.
The retained routine deadline and interrupted cursor must survive save/reload.
The queue and its consumed world-clock wait helper are implemented in
`shared/legacy/aethelgard/characters/resident-action-queue.ts` and
`resident-action-wait.ts`, with focused tests and strict ES2020 typechecking.
The [100-resident runtime adapter](RESIDENT_ROUTINE_ACTION_INTEGRATION_2026-11-14.md)
now consumes these queues in the existing life, navigation and disaster cursors.
Physical interaction providers and the ordinary workstation catalogue remain
unfinished; queue progression alone does not establish completed villager jobs.

## Relevant code that must not be copied blindly

`Npc::currentRoutine`/`endTime` ([source][routine]) handle midnight and uncovered
schedule gaps, but Crownfall's present authored roster already covers 24 hours;
porting only that selector would have little visible effect.

[Interactive attachment][attach] checks free positions/use conditions, but its
distance check returns early only for the player and then calls `setPos` for an
NPC. That behavior conflicts with Crownfall's certified journeys. Retain real
approach/clearance and arrival evidence; do not import the NPC snap-to-station.
Gothic-specific teleport, dialogue, state-symbol and animation-name behavior is
outside the selected adaptation.

## Integration boundary

Crownfall already has high-level routine/safety interruption and an action-state
module for stamina/contact windows. The selected queue would coordinate physical
ordinary-job steps through those owners, rather than replace lives, household
relationships, source navigation, animation rigs, the renderer or the world clock.
Runtime ownership and scene wiring require coordination before edits. Tests should
cover blocked-front retry, single completion, interrupted/save-restored waits,
stale target invalidation and no work credit before the actual source arrival.

[pin]: https://github.com/Try/OpenGothic/commit/14a865a5182f52d596c83f1d99bd1abb4f6afb50
[license]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/LICENSE
[readme]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/README.md
[queue-save]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/aiqueue.cpp#L9
[queue-order]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/aiqueue.cpp#L33
[dispatch]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/objects/npc.cpp#L2419
[priority]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/objects/npc.cpp#L1882
[state-save]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/objects/npc.cpp#L337
[routine]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/objects/npc.cpp#L3242
[attach]: https://github.com/Try/OpenGothic/blob/14a865a5182f52d596c83f1d99bd1abb4f6afb50/common/world/objects/interactive.cpp#L774
