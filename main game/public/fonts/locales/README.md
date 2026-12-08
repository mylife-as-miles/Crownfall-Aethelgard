# Native menu language fonts

This directory is the canonical, Git-tracked source. The existing
`scripts/sync-menu-assets.mjs` copies it into Quest's ignored generated font
directory during setup/build, so a fresh checkout needs no font download.

Noto Sans Simplified Chinese and Noto Sans Japanese are distributed under the
SIL Open Font License; the complete licenses are beside the fonts.

Sources: Google Fonts official repository, downloaded 2026-11-08:

- https://github.com/google/fonts/blob/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf
- https://github.com/google/fonts/blob/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf

SHA-256 and byte sizes:

- `NotoSansSC.ttf`: 17,772,300 bytes;
  `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`
- `NotoSansJP.ttf`: 9,589,900 bytes;
  `c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f`

The Quest adapter loads only the selected language's font and generates an atlas
containing the shared translation catalog's characters. English retains Barlow.
Latin translations use the existing Barlow regular font with an extended atlas.
Do not replace these files with a printable-ASCII-only generated atlas.
