# Solforiz: the Scorched Caliphate

These six figures replace the Rork-hosted sun-empire figures, following the creator's art direction of 10 November
2026:
- a resource-rich desert empire of sulfur wastes, ancient dynasties and terraced fortress cities;
- monumental desert mysticism fused with industrial wasteland engineering;
- weathered layered textiles, engraved copper and bronze, ornate respirators, sulfur stains, bone and sandstone;
- rank and wealth visible in the craftsmanship.

The designs are original, and the two mood references (Dune, Mad Max: Fury Road) are not copied.

The game roles are the old ones: the Queen and the Bishop cast (the engine's spell), everyone else closes and strikes.
The props are new, in `web/src/scene/weapons.ts` (`LOADOUT.sun`).

| Kind | Figure | Strike | Prop | Death |
| --- | --- | --- | --- | --- |
| `k` | The Scorched Sovereign | Sword Judgment | sovereign's sunblade | Dead |
| `q` | The Ash Matriarch | Charged Spell Cast | ash censer | Dying Backwards |
| `b` | The Sulfur Oracle | Charged Spell Cast 1 | alembic staff | Fall Dead from Abdominal Injury |
| `n` | The Dune Reaver (also runs) | Charged Slash | reaver's cleaver and riveted buckler | Dying Backwards |
| `r` | The Furnace Bastion | Heavy Hammer Swing | piston maul and furnace shield | Knock Down |
| `p` | The Ash Legionnaire | Thrust Slash | ash spear and riveted shield | Knock Down |

Idles:
- King, Queen and Bishop: Idle;
- the rest: Combat Stance.

## Files

- **`<kind>-rigged.glb`**: the figure.
  - About 15k triangles, the 24-bone Meshy humanoid rig (`LeftHand`/`RightHand` carry the props) and a 2K WebP base
    colour.
  - It carries no animation.
- **`<kind>-idle.glb`, `-attack.glb`, `-death.glb`, `-walk.glb`** (and `n-run.glb`): one clip each.
  - Skeleton only, bound onto the rigged figure by bone name.
  - Every clip's limb translations are set to its own rig's rest. Meshy's retarget left the hip joints 1–6 cm off.
- **`<kind>-still.glb`**: the idle pose baked in, no skeleton.
  - It is downloaded only if the rig fails, so a failed rig never shows a T-pose.

The Pawn's `combat-v1` duel library (`bp`) is baked from `p-rigged`, `p-idle`, `p-attack` and `p-death`, with its sockets
in `prop-sockets-kingdoms.json`. The legacy web shell serves this folder too (`web/vite.config.ts`, `sharedArmyModels`).

## How it was made

- **References:** ChatGPT, in the creator's own account at the creator's request.
- **Models:** Meshy image-to-3D with smart topology (meshy-t2.5, 15k triangles, meshy-n1 texture).
- **Rigs and clips:** Meshy auto-rig and library clips.
- **Game files:** exported by the creator's `army_game_export.py` in Blender 5.2.
- **Cost:** 174 Meshy credits.
- **Records:** the task IDs and references are kept in the creator's workspace (`assets/solforiz/`).
