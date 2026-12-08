# Match setup previews

`scene-01.webp` and `scene-02.webp` are screenshots of Crownfall's actual Eclipse and Violet Night battlefields, captured through the existing `GameplayStage` renderer with its cinematic camera. They are previews of the installed `gameport-2026-11-03` arena release, not substitute environment art.

Captured from the working tree based on `d7b6a66e76ce158b51d2aec8d071423784ae63fe`, then resized to 960 × 540 and encoded as WebP. Original verification captures remain in `artifacts/setup/`. The arena release's existing source and asset rights continue to apply; this file grants no new license.

`scene-01-selection.webp`, `scene-02-selection.webp`, and their `-overview.webp` counterparts are derived from the actual High-quality game captures in `artifacts/releases/setting{1,2}-high-{arena,board}-1080.png`. The arena captures use the cinematic camera; the board captures use the board camera. A central 1500 × 840 crop removes the captured HUD at the outside edges, then the image is resized to 1280 pixels wide and encoded as WebP at quality 88. These are game screenshots, with no generated or painted replacement artwork. The original source captures and the older preview assets are preserved.

`scene-01-card.webp` and `scene-02-card.webp` are the match setup's battlefield card art, chosen by the creator: the Setting 1 arena as rendered in Blender Cycles (the v035 hero render) and the creator's Setting 2 concept image. Both were resized from 1920 × 1080 to 1280 × 720 and encoded as WebP (quality 84). Unlike the files above they are not captures of the game renderer.

# The four kingdoms' reveal

`kingdoms/crown.webp`, `crown-open.webp` and `piece-0..3.webp` are an original gold crown in four pieces, modelled and rendered for Crownfall in Blender 5.2 (EEVEE) by a script, with no outside assets: each piece carries one kingdom's jewel. The piece files are strips of 24 frames of that piece turning once.

`kingdoms/flag-0..3.webp` are the four kingdoms' flags (Aethelgard, Solforiz, Korvenia, Kwind-09), also original and made the same way: cloth on a pole with the kingdom's finial, flying in a wind that repeats exactly, rendered as a 32-frame loop at 20 frames a second and stored as an animated WebP; `flag-0..3-still.webp` is one frame of each, shown where motion is reduced. The cloth is painted by a script, and the device on each flag is the game's own sigil for that kingdom (`KingdomSigil` in `src/play/MatchSetup.tsx`).

The scripts and working files are kept outside the repository (`scripts/crown_reveal.py`, `crown_reveal_pack.py`, `kingdom_flags_textures.py`, `kingdom_flags.py` and `kingdom_flags_pack.py` in the creator's Blender workspace). Nothing here is taken from another game.
