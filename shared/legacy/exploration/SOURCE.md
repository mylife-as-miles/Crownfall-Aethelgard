# Exploration provenance and boundaries

The navigation/session implementation is original Crownfall TypeScript. Its reference is Miles's
[Hello World](https://github.com/mylife-as-miles/hello-world) at commit
`03d937d69e8f6670e166395d17b582426d5cfab2`, inspected read-only:

- `packages/world-engine/src/world/layout.ts`: authored route graph and A* principles.
- `packages/world-engine/src/simulation/movement.ts`: distance-budget waypoint travel.
- `packages/world-engine/src/simulation/approach.ts`: approach before interaction.
- `packages/world-engine/src/core/sceneStore.ts`: separating view snapshots from domain state.

No source code or binary assets were copied. Hello World has no root license at that commit; this
record does not relabel its code or third-party assets as MIT. Its town coordinates, social economy,
needs, timers, dialogue, backend and forced timed-arrival behavior are not included.

Crownfall travels only on environment-authored, height/collider-validated routes. Missing navigation
data remains unavailable. World clicks select a nearby safe authored node; they do not create terrain
shortcuts. Cancellation preserves the actual position and known edge. Stalled frames discard excess
elapsed time, pauses accumulate no movement, and arrival requires completing the route. This module
also supports separately labelled fast travel to explicitly allowlisted, validated authored nodes;
it relocates only the selected member and never simulates a walk between disconnected hubs. It
owns intentional travel only; reduced ambient motion must not disable it. Positions and member
selection are ephemeral and cannot change or persist a house, match outcome or member condition.

## Walk mode

`walk.ts`, `walk-geometry.ts`, `walk-source.ts`, `walk-figure.ts` and `walk-xr.ts` are original Crownfall
TypeScript. The control model takes ideas, not code, from [pmndrs/ecctrl](https://github.com/pmndrs/ecctrl) (MIT): a
capsule floating a step height above the ground on a downward probe, and a follow camera that pulls in instead of
passing through geometry. There is no physics engine, gravity or jump: the walker is kinematic, stands only on probed
walkable ground inside the authored area, and stops at walls, steep slopes, deep edges and residents. `walk-bvh.ts`
adapts the capsule push-out of three-mesh-bvh's `characterMovement` example (MIT, Garrett Johnson); its header names it.

The walkable area is the environment's own: its route network widened by a margin, the ground those walkways enclose,
and only dry ground its height sampler covers. An environment without a route network, ground or collision world has
no walk mode (the snapshot says why), never a free plane. Walking is ephemeral like route travel: leaving returns the
member to the nearest safe authored node (`walkReturnNode`, via `nearestAuthoredNode`), and nothing is saved.

The figure is driven only through `WalkFigure` (`walk-figure.ts`): position, facing, speed, distance, running,
grounded and a locomotion blend (idle/walk/run weights and rates). The procedural envoy is its first implementation;
a skinned character with idle, walk and run clips implements the same interface.

Quest: `walk-xr.ts` holds the shared headset pieces (head-relative stick locomotion, snap turn, comfort vignette,
teleport validation and an allocation-free teleport arc), tested in node. The Quest app stands the viewer in the
holding at full size on this same walker: `main-game-vr/src/legacy/quest-walk.ts` (pure: the world's pose at the
table-top and 1:1, the fade sequence, aiming, the walk area limited to the land the table-top shows) and
`main-game-vr/src/legacy/environment/walk-view.ts` (the IWSDK adapter). See that environment's README. House Ealdholt's
village walk on Quest uses the same walker, sequence, aiming, landing rule and vignette, and the same drawing of the
fade, vignette and arc (`main-game-vr/src/legacy/walk-comfort-view.ts`), with its own ground read from the village
(`main-game-vr/src/legacy/aethelgard/village-walk.ts`); `walk-bvh.ts`'s mesh builder serves it.
