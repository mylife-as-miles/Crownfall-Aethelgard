# Chronicles book materials

The existing bound book, original Atlas artwork, centre calculation, hinge physics,
map picking and record layout are retained. Covers and fittings now have physical
bevels and UVs at a consistent surface scale. The bound model has 5,244 triangles,
eight mesh batches and one shared material per platform.

The hinge now has a slower, heavily damped lift: the main 10-to-90-percent movement
takes about 0.9 seconds instead of 0.16 seconds, with roughly 3 seconds to settle
after a toggle (3.6 seconds including the first-entry hold). Pointer dragging still
follows the hand immediately and preserves release momentum. Reduced motion snaps
directly to the chosen position. Both platforms use the same shared simulation.

## Source and bake

The source material photographs/PBR maps are CC0 assets from Poly Haven:

- [Brown Leather](https://polyhaven.com/a/brown_leather), Rob Tuytel: albedo,
  OpenGL normal and AO/roughness/metallic maps, 2K.
- [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04), Amal Kumar: the same
  maps, used for restrained pitting and weathering. Its colour is reworked into
  bronze; this is an authored finish, not a measured bronze scan.
- [CC0 licence](https://polyhaven.com/license).

The canonical files live in `main game/public/assets/chronicles/book-cover-v1/`.
`sources.json` records exact download URLs, source MD5 hashes, output SHA-256 hashes,
image dimensions and byte sizes. The offline bake adds blind-tooled borders,
burnished edge wear and paper fibres. It packs padded UV islands shared by both
renderers. No runtime procedural grain, transparency or displacement is used.

| File | Pixels | Purpose | Bytes |
| --- | --- | --- | ---: |
| book-basecolor.webp | 2048 x 2048 | sRGB albedo | 1,022,790 |
| book-normal.webp | 2048 x 2048 | OpenGL tangent normal, quality 97 WebP | 1,378,080 |
| book-orm.webp | 1024 x 1024 | Linear R=AO, G=roughness, B=metallic | 1,004,754 |
| book-quest.webp | 1024 x 1024 | sRGB lit colour bake | 214,226 |

Desktop loads the first three files (3,405,624 bytes) with MeshStandardMaterial.
A 64-pixel local reflection probe lets the aged metal catch light without changing
map illumination. Roughness and AO retain variation in the leather and fittings.
All textures and the probe are released with the book.

Quest loads only the 214,226-byte colour bake through its lazy asset manifest.
It uses the same bevelled geometry and UVs with baked lighting and vertex shading,
matching the existing archive renderer. It does not run the desktop PBR shader.
Canonical assets are mirrored by `syncMenuAssets`; never edit the generated copy.
The asynchronous loader rejects failures safely and ignores results from a closed
visit. No physical Quest visual, hand-tracking or performance claim is made.

Rebuild from the pinned source maps on a fresh checkout:

```powershell
node scripts/bake-book-materials.mjs --fetch
node --input-type=module -e "import { syncMenuAssets } from './scripts/sync-menu-assets.mjs'; syncMenuAssets();"
```

Subsequent offline rebakes can omit `--fetch` while the ignored source cache remains
under `artifacts/source-textures/book-cover-v1/`.

## Verification

Run the book interaction verifier against the desktop dev server, then the material
inspection. The latter creates an ignored local HTML route using the actual book
factory; it is not shipped in the production build.

```powershell
node "main game/scripts/verify-chronicles-book.mjs"
node "main game/scripts/verify-book-materials.mjs"
node main-game-vr/node_modules/tsx/dist/cli.mjs --test shared/chronicles/archive/book*.test.ts main-game-vr/src/chronicles/archive-loading.test.ts
npm run build
npm run check:sync
```

Screenshots and network/render statistics are saved under
`artifacts/chronicles-book/`. Inspect the closed book in the actual menu, plus front,
quarter, spine and close views. The shared surface tests check outward winding,
finite normals, atlas boundaries and consistent scaling between desktop and Quest.

The separate board bake has since completed. Its integration and cost are documented
in `docs/PLAY_LOOK_PORT.md`; it is independent of the archive book materials.
