# Kwind-09: the fourth army

The Kwind Zaibatsu, Crownfall's industrial corporate nation (`docs/legacy/environment/NATION_KWIND-09.md`): soot black,
verdigris copper, brass, sodium-amber lamps and small cyan accents.

| Kind | Figure | Strike (engine style) | Death |
| --- | --- | --- | --- |
| `k` | The Chairman | Sword Judgment, arc cane (melee) | Dead |
| `q` | The Charter Holder | Charged Spell Cast, charge rod (spell) | Dying Backwards |
| `b` | The Signal Officer | Mage Spell Cast 3, signal staff (spell) | Electrocuted Fall |
| `n` | The Expressway Courier | Lunge Roundhouse Kick, empty-handed (melee) | Knock Down |
| `r` | The Foundry Bulwark | Charged Ground Slam, steam maul (melee) | Fall Dead from Abdominal Injury |
| `p` | The Levy Trooper | Thrust Slash, shock pike (melee) | Knock Down 1 |

## Files

The army is wired in `web/src/assets/generated.ts` (`ARMY_SKINS.kwind`, `KWIND_BASE`). The props are in
`web/src/scene/weapons.ts` (`LOADOUT.kwind`).

- **`<kind>-rigged.glb`**: the figure.
  - About 15k triangles, a 24-bone humanoid rig (`LeftHand`/`RightHand` carry the props) and a 2K WebP base colour.
  - It carries no animation.
- **`<kind>-idle.glb`, `-attack.glb`, `-death.glb`, `-walk.glb`** (and `n-run.glb`): one clip each.
  - Skeleton only, no mesh. The engine binds them onto the rigged figure by bone name.
  - The clips carry root motion. The engine holds the figure on its square for everything but the death.
- **`<kind>-still.glb`**: the figure with its idle pose baked in and no skeleton.
  - It is downloaded only if the rigged figure fails, so a failed rig never shows a T-pose.

## How it was made

All of this was generated for Crownfall at the creator's request, in the creator's own accounts. No third-party artwork
or models went in.

1. **Reference images:** made with ChatGPT's image model, 10 November 2026: an army lineup, then one front-view
   A-pose reference per figure.
2. **Models:** made with Meshy (image to 3D, smart topology meshy-t2.5, texture meshy-n1), then auto-rigged.
3. **Clips:** from Meshy's animation library.
4. **Export:** `scripts/kwind_game_export.py` in the Claude workspace made these files. The Meshy sources, task IDs and
   preview renders are in `assets/kwind09/` there.

## Voices

In a match Kwind-09 speaks in a cast of its own (`web/sound-design/gambit`): Laura and Harry for the troopers and Chris for
the signal officer, through their comm radios; Callum for the Foundry Bulwark, inside its sealed helmet; Jessica for the
courier, Matilda for the Charter Holder and Bill for the Chairman. The legacy shell's `DEATH_CRIES.kwind` table still
borrows the Grande Armée's impact cries; the match does not use it.
