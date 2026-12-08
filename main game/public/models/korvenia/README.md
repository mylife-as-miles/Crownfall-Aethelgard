# Korvenia: the Grand Duchy under the eclipse

These six figures replace the Rork-hosted Grande Armée, following the creator's art direction of 10 November 2026:
- Crownfall's wealthiest and most magically sophisticated kingdom, beautiful before it is frightening;
- Victorian occult aristocracy, Belle Époque luxury and Gothic-academy magic;
- a Napoleonic-era army's powder and steel;
- obsidian, ivory, royal violet, silver, antique gold and stained glass.

The game roles are unchanged, as in `ARMY_SKINS.empire`, the props in `web/src/scene/weapons.ts` (`LOADOUT.empire`)
and the gun scenes in `sceneEngine.ts`.

| Kind | Figure | Strike | Extra clips | Death |
| --- | --- | --- | --- | --- |
| `k` | The Sovereign Grand Duke | Cowboy Quick Draw Shooting (pistol) | aim | Dead |
| `q` | The Archmagistra (elven) | Cowboy Quick Draw Shooting (pistol) | aim, reload | Dying Backwards |
| `b` | The Astral Marksman (elven) | none: fires from the kneeling aim | aim (Crouch Look Around Bow), rise, reload | Dead |
| `n` | The Eclipse Cuirassier | Charged Slash (sabre) | run | Dying Backwards |
| `r` | The Battery Magister | Step Forward and Push (the field gun) | reload | Knock Down |
| `p` | The Violet Fusilier | Draw and Shoot from Back (musket) | aim, reload, thrust | Knock Down 1 |

Idles:
- King, Queen and Rook: Idle;
- Bishop: Lower Weapon, Look, Raise;
- Knight and Pawn: Combat Stance.

## Files

- **`<kind>-rigged.glb`**: the figure.
  - About 15k triangles, the 24-bone Meshy humanoid rig (`LeftHand`/`RightHand` carry the props) and a 2K WebP base
    colour.
  - It carries no animation.
- **`<kind>-<clip>.glb`**: one clip each.
  - Skeleton only, bound onto the rigged figure by bone name.
  - Every clip's limb translations are set to its own rig's rest. Meshy's retarget left the hip joints 1–4 cm off.
- **`p-thrust.glb`**: the source of the Pawn's `combat-v1` duel library (`ep`). The game never plays it directly.
- **`<kind>-still.glb`**: the idle pose baked in, no skeleton.
  - It is downloaded only if the rig fails, so a failed rig never shows a T-pose.

The legacy web shell does not serve this folder, so its muster no longer offers Korvenia (`ARMY_SKIN_ORDER`).

## How it was made

- **References:** ChatGPT, in the creator's own account at the creator's request; original designs.
- **Models:** Meshy image-to-3D with smart topology (meshy-t2.5, 15k triangles, meshy-n1 texture).
- **Rigs and clips:** Meshy auto-rig and library clips.
- **Game files:** exported by the creator's `army_game_export.py` in Blender 5.2.
- **Cost:** 201 Meshy credits.
- **Records:** the task IDs and references are kept in the creator's workspace (`assets/korvenia/`).
