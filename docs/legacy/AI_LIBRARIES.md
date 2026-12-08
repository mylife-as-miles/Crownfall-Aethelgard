# AI libraries for the living village

Chosen by the creator on 16 November 2026 for Ealdholt's villagers, bandits and battles. Installed pinned, separately
in each app (`main game/` and `main-game-vr/`), never at the repository root: shared modules stay free of library and
platform imports (`scripts/check-legacy-environment.ts`), and each app's adapter imports these.

| Library | Version | Licence | Role in Crownfall |
| --- | --- | --- | --- |
| [Navcat](https://github.com/isaac-mason/navcat) (`navcat`) | 0.4.1 | MIT | Navigation: navmeshes built from the real village geometry, crowds, agent sizes, off-mesh links (gates, ladders). Its optional `navcat/three` helpers use each app's own Three.js (peer `three` 0.180 or later). Depends on `mathcat` 0.0.12 (MIT). |
| [Mistreevous](https://github.com/nikkorn/mistreevous) (`mistreevous`) | 4.3.1 | MIT | Behaviour trees for authored actions: combat moves, boss phases, work routines. Depends on `lotto-draw` 1.0.2 (MIT). |
| [A-Life SDK](https://github.com/eurusik/alife-sdk) (`@alife-sdk/core`, `@alife-sdk/ai`, `@alife-sdk/simulation`) | 0.4.2, 0.5.1, 0.4.1 | MIT | Goals, memory, perception, GOAP decisions, factions and off-screen simulation (S.T.A.L.K.E.R.-style A-Life), with nearby NPCs switched to detailed AI. Its engine-independent core is used through Crownfall's own adapter; the published Phaser adapter is not used. Early-stage, so pinned. |

Considered and kept as design references only (no browser runtime, or not a library):
- **BehaviorTree.CPP** (C++17, MIT) and its Groot2 editor; **Tencent Behaviac** (C++/C#): authoring and tooling
  ideas for large behaviour trees, boss phases and HTN planning.
- **CrashKonijn GOAP** (Unity) and **GOAP UnrealEngine** (castle-siege research): how to structure goals, actions and
  sensors, and attackers and defenders planning a siege.
- **goap-solver** (TypeScript): a light fallback planner if A-Life's GOAP does not fit.
- **Kinocat** (TypeScript, BSD-3-Clause, experimental, not on npm): predictive pursuit and interception; to be tested
  independently before use.
- **Rapier**: the desktop game already uses Jolt (pinned 1.1.1) for physics; a second physics engine is not added.
