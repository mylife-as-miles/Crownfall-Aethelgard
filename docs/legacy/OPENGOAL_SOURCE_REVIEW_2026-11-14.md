# OpenGOAL source review — 14 November 2026

Reference: `open-goal/jak-project`, master pinned to
[`da5d348676b521d77ebdc63908892afb231383b7`][commit].
Actual runtime scheduling, worker, reconstructed process/state sources, README and
licences were inspected. The selected original PC-runtime wait/wake bookkeeping
is now adapted into a serializable Crownfall module with its full ISC notice.
No game build or independent reconstruction-status test was performed.

## What the source establishes

The [README][readme] describes reconstructing original GOAL game logic, compiling it
for x86-64 and reproducing a live-edit REPL workflow. Its current-status claims are
Jak 1 polished/complete, Jak 2 beta/essentially complete and Jak 3 with work remaining.
Those are the project's claims, not Crownfall test results. Running the games requires
the user's legitimately obtained PS2 game assets. This is not a browser NPC library.

The actual [GOAL kernel][kernel] provides process pools, resumable main threads,
suspend/resume and process-tree dispatch. The [state system][states] separates enter,
transition, resumable code and exit handlers; state changes run cleanup/protection
handlers. These are reconstructed game sources under `goal_src`, not proof that a
portable persistent-world SDK is available. In that system, returning from process
code can terminate the process; finishing a Crownfall duty must not delete a resident.

## Compatible implementation candidate

The PC runtime's [IOP scheduler][scheduler] has explicit ready/wait/delay states,
delayed wakeups, priority selection and a next-wakeup result when idle. Its separate
[background worker][worker] transfers an inbox quickly before slow jobs run. That
worker currently drains its job queue, so it is not a bounded-per-frame AI scheduler.

A scoped adaptation in `shared/legacy/aethelgard/characters/resident-action-wait.ts`
lets Crownfall tasks explicitly wait for a resource, source change or world-time deadline.
Use stable resident/task IDs and serializable records, not captured native stacks,
wall-clock sleeps, PS2 memory structures or renderer frame time. Apply it within the
existing queue/life owner rather than introduce another competing simulation engine.
The current source-qualified refuge/collision work remains necessary: waking a task
cannot create missing safe space or grant an arrival/work receipt.

## Licence and provenance boundary

The [root ISC licence][license] names the OpenGOAL Team (2020–2026) and requires its
copyright/permission notice on copied software. The native coroutine dependency has
[its own ISC notice][libco]. No root `NOTICE` was present in the inspected root listing;
third-party material retains its own terms.

The [methodology][methodology] explicitly says original game code is decompiled and
saved in `goal_src`. Do not treat a licence naming the OpenGOAL Team as a blanket grant
to reuse Sony/Naughty Dog game expression or assets. Keep reconstructed actor/kernel
bodies as research unless their reuse rights are established. Prefer the original
PC-runtime implementation for any scoped ISC adaptation, preserving notices. Such an
adaptation preserves the full ISC notice inline and in `LICENSE.opengoal.txt`.
The helper is consumed by the saved queues in the production 100-resident runtime;
see [the integration and acceptance report](RESIDENT_ROUTINE_ACTION_INTEGRATION_2026-11-14.md).
A wake or timeout cannot grant work credit. Complete physical occupations and
normal-speed visual acceptance remain unfinished.

[commit]: https://github.com/open-goal/jak-project/commit/da5d348676b521d77ebdc63908892afb231383b7
[readme]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/README.md
[methodology]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/README.md#methodology
[kernel]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/goal_src/jak1/kernel/gkernel.gc#L147
[states]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/goal_src/jak1/kernel/gstate.gc#L7
[scheduler]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/game/system/IOP_Kernel.cpp#L331
[worker]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/game/system/background_worker.cpp#L7
[license]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/LICENSE
[libco]: https://github.com/open-goal/jak-project/blob/da5d348676b521d77ebdc63908892afb231383b7/third-party/libco/LICENSE
