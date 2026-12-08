# Living residents and contact-aware combat

The actual Crownfall life kernel calls `resident-safety.ts` for every resident
on the authoritative minute, including residents with no rendered model. The
existing Play combat runner calls `EngineCombatStage.sampleContact` at each
authored contact marker. These are live integration points, not demo worlds.
No Unreal renderer, binary plugin, Marketplace character, environment or
animation asset was imported.

## Inspected sources and rights

The following source revisions were inspected on 10 November 2026. Full MIT
notices are shipped under the canonical desktop `public/licenses/` directory;
the existing menu sync mirrors that directory for Quest.

| Repository and inspected revision | Rights and treatment |
| --- | --- |
| [KevinRusev/MedievalCombatGame, 5f7a458872e1ce63a93e51a923c4fa69b164dd26](https://github.com/KevinRusev/MedievalCombatGame/tree/5f7a458872e1ce63a93e51a923c4fa69b164dd26) | MIT, copyright 2026 Kevin Rusev. Mechanisms adapted independently into TypeScript: stamina permissions and regeneration delay, per-swing target deduplication, interruption of pending attack work, bounded replanning and last-known information. Notice: `main game/public/licenses/MedievalCombatGame-MIT.txt`. Its separately sourced assets were not imported. |
| [georgehuan1994/Unreal-Melee-Combat-System, dde95ebb68d2b355428acfbca0137ccc7080dd58](https://github.com/georgehuan1994/Unreal-Melee-Combat-System/tree/dde95ebb68d2b355428acfbca0137ccc7080dd58) | MIT, copyright 2022 George Huan. The documented state/action separation and explicit collision activation/deduplication informed Crownfall's typed action/contact windows. Notice: `main game/public/licenses/Unreal-Melee-Combat-System-MIT.txt`. The README's separately licensed Marketplace assets remain excluded. Blueprint binaries were not downloaded or decompiled. |
| [Cussk/Soulslike-Combat-System, 01cbbd509b0c4b74e826619e8fac3d179f7a99f5](https://github.com/Cussk/Soulslike-Combat-System/tree/01cbbd509b0c4b74e826619e8fac3d179f7a99f5) | No source licence was found in repository metadata, README or the recursive licence-file search. Conceptual inspection only; no code, graphs or assets copied. |
| [nbertoa/ue5-warrior-action-rpg, d3c94c98662800b76d39c809298e0e6896eff615](https://github.com/nbertoa/ue5-warrior-action-rpg/tree/d3c94c98662800b76d39c809298e0e6896eff615) | No source licence was found in metadata, README or the inspected tree. Conceptual inspection only; no code or assets copied. |

Relevant Kevin Rusev source: `testgame/Source/testgame/Combat/StaminaComponent.cpp`,
`Enemy/EnemyAIController.cpp`, `Enemy/EnemyCharacter.cpp`,
`Variant_Combat/Animation/AnimNotify_DoAttackTrace.cpp` and
`testgameCharacter.cpp`. George Huan's README documents
`BP_StateManagerComponent`, `BP_CollisionComponent`, `BP_CombatComponent`,
`CollisionTrace_ANS` and stat permissions. Engine-specific montage, GAS,
Blueprint, Chaos and Unreal navigation code was not transplanted.

## Shared action contract

`shared/legacy/aethelgard/characters/action-state.ts` supplies pure, serializable
action state. Eligibility, current action, stamina and cooldown are checked
before mutation. In particular, an unaffordable dodge cannot first cancel an
attack. Spending anchors regeneration to authoritative time, making subdivision
of time irrelevant. Contact windows are authored offsets; a target is claimed
once per window, allowing a parry and later thrust against the same opponent.
Explicit stagger/cancellation invalidates outstanding contact work.

Play uses a zero-cost presentation action. Stamina and geometric guard
eligibility never veto a legal chess move. `StageContactResolved` carries the
existing marker's genuine socket samples, stable plan seed and classified
model-facing information for optional material effects. It does not emit audio,
damage, blood, canonical deaths, standings or witnesses. Existing `impact`,
audio and GoreSystem paths retain their ownership. Skipped historic contact
samples are not replayed. Optional effect failures are counted in
`stage.status.contactFailures` and cannot undo a capture. Stagger invalidates
the affected body's old travel and outgoing contacts until its next attack.

## Resident safety contract

The life kernel and persistent feed own which incident facts enter the world.
`resident-safety.ts` consumes only explicit witness/report/alarm recipients.
Each resident retains at most 16 incident snapshots and 64 recently received
IDs. Personal snapshots keep only their own recipient ID and relevant affected
kin, while the authoritative feed retains the full report. Reports expire;
an all-clear must name its exact incident. Positions are last-known snapshots,
never live tracking of an unseen enemy.

Adults help affected kin reach a registered safe shelter, children seek shelter,
and guard occupations may watch the reported violence location. No named story
character receives privileged rules. Unavailable or hazardous destinations are
excluded. Replanning has a two-minute cooldown, bypassed when its previous
destination becomes unsafe. No escape building is invented when no authored
safe destination exists. An interrupted duty is retained and resumed when safe.
The helper creates intents, not proof of arrival, animation or a physical fight.
Physical reachability, stance availability and presentation remain the existing
navigation/presentation systems' responsibility.

No report is generated from Classic/replayed chess results, feud headlines,
unseen-player activity or random war. This implementation does not add resident
damage, death, inventory, weapons, a guard fight animation library or off-screen
combat. Those need explicit gameplay rules and suitable licensed authored clips.

## Verification and remaining limits

Focused action tests cover atomic rejection, stamina subdivision, cooldowns,
authored-window deduplication, interruption and guard facing. Safety tests cover
recipient knowledge, household protection, guard/child differentiation, report
expiry, recovery, bounded replanning and strict save data. Combat tests exercise
the actual runner/stage, its single decisive effect path, skip/cancel behavior,
real socket event contract and optional VFX failure isolation. Parent integration
runs the full character, Play, desktop/Quest typecheck, build and sync checks.

Automated tests do not establish visual animation quality, a 9/10 art score,
real-GPU performance or physical Quest behavior. Resident safety remains an
intent system until the host supplies a factual incident, and no unlicensed
Unreal animation asset has been substituted for Crownfall's own rigged clips.
