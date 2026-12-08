# Natural bank grass and meadow stems

This bounded addition uses two selected CC0 Poly Haven **A Verdant Trail**
sources: Rico Cilliers' [Grass Medium 02](https://polyhaven.com/a/grass_medium_02)
(`grass_medium_02_e`) and [Shrub 03](https://polyhaven.com/a/shrub_03)
(`shrub_03_b`). The narrow meadow stems accompany the grass; no claim is made
that either asset is a measured northern riparian species. No demo world,
settlement, terrain, road, collider or navigation data is imported.

The selected originals are naturally 40.324cm and 35.250cm tall. Original
position, normal, UV and index accessor values are retained. Catalogue display
offsets are omitted; the runtime uses uniform source scale 1, the existing
centre/yaw and measured minimum-Y contact compensation. Existing generated
grass rows, their old source-family IDs and all tree/shrub/rock matrices remain
byte-identical. New source selection is optional metadata over the existing
riparian tail, not a new population or a changed grass generator stream.

## Qualification and visible admission

The existing worker qualifies the complete source footprint, maximum shared
wind envelope, authored source/settlement setback, exact water course/stage,
actual single-triangle support, overlapping-plane ambiguity, slope, root/rock/
landmark exclusions and bounded burial. A candidate whose unchanged Y would
float remains ordinary grass. The original protected settlement envelope also
retains its authored buildings, entrances, internal roads and critical paths.
This visual qualification creates no collision or navigation authority.

The actual Desktop source replay qualified 201/227 bank rows (50 grass and 151
meadow stems), holding 24 floating contacts and2 unsupported/overlapping
footprints. Measured source-vertex maxima above the real ground were 31.19–39.38cm.
The separate released Native source/terrain replay qualified 1489/1536 rows
(465 grass and 1024 stems), holding 46 floating contacts and1 fixture overlap;
measured maxima were 35.04–40.31cm. These are CPU source/terrain results; no
renderer visibility or art score follows from them.

Admission is joint with the ordinary grass pack. The nearest visible qualified
bank IDs get priority; their real source triangle costs are charged first, then
ordinary grass fills the remaining **existing** ledger:

| Target | Maximum new source instances | Total grass triangles |
| --- | ---: | ---: |
| Desktop Low | 24 | 120,000 |
| Desktop Medium | 24 | 250,000 |
| Desktop High | 24 | 400,000 |
| Native, all presets | 6 | 24,000 |

The existing grass distances and spatial cells remain in control. Native uses
the actual eye frusta and distances, requiring the same eye to satisfy both;
its matrices are read without overwriting the eye poses. Before both canonical
source families, alpha chains and GPU preparation are ready, prioritized IDs
use their original short grass. The synchronous pack update admits each ID
once, preventing a double draw or an empty handoff. Missing, stale, cancelled,
unsupported or rejected source imports retain the original grass.

## PBR, alpha and ownership

The official glTFs reference JPEG diffuse images despite their alpha modes.
Using those alone would produce opaque cards. The converter verifies the
provider's separate **16-bit grayscale Alpha PNG**, normalizes by
`round(value/257)` and joins it to the matching albedo. The source mask coverage
at 0.5 is 10.1213% for grass and 25.1001% for stems. Colour filters in alpha-weighted
linear light; OpenGL normal vectors renormalize, and source ARM filters linearly.
All maps retain the original row/UV orientation with `flipY=false`.

Desktop uses 256px colour/alpha with 128px normal/ARM; Native uses 128px colour/
alpha with 64px normal/ARM. The complete explicit albedo mip chain retains the
closest representable source cutout coverage at each level. Subpixel 1x1 mips
remain transparent rather than becoming opaque cards. Runtime cutouts use
MASK 0.5, deliberately replacing the original grass's BLEND mode. This is not a
claim of exact original blended-edge rendering.

The loader verifies actual geometry accessor hashes, encoded PBR image hashes,
every RGBA mip hash, material factors/bindings, colour space, samplers,
dimensions, orientation and source frame
before publishing the pair. Geometry, material and texture wrappers used by
draws are owned clones; the source arrays/images remain unchanged. Partial
resources never enter the live scene. Uploads and shader preparation use the
existing bounded queue. A marker-scoped error hook preserves/restores earlier
callbacks and shader-check settings. Because Three's parallel compile promise
does not guarantee linking, both source-scoped public program records must
also return successful WebGL `LINK_STATUS` before ownership is published.
Silent or latent failures retain ordinary grass. Submitted resources remain alive through queue drain
and a GPU fence; unused rejected resources retire immediately. Teardown is
idempotent, including late source completion and partial upload failure.

The canonical meshes have exactly `POSITION`, `NORMAL` and `TEXCOORD_0`,
with Float32 attributes and Uint32 triangle indices, and no tangent accessor.
Three r185's actual `GLTFLoader.assignFinalMaterial` therefore clones their
materials for derivative tangents and changes normal-scale Y from +1 to −1.
The strict intake requires that exact primitive/accessor contract and the
loaded tangent-space normal scale `(1, -1)`; the owned clone preserves it.
Unexpected tangent/colour/extra-UV attributes, changed accessor semantics,
object-space normals and arbitrary sign changes are rejected. It does not
force the normal scale back to +1 or accept either sign.

The source reservation is carved from the existing generated vegetation base
**before** that pool is constructed. Total regional budgets remain 96MiB Desktop
and 32MiB Native:

| Scenario | Complete trees | Scanned shrubs | Generated normals | Natural plants | Generated base |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop, both existing source owners | 16 | 8 | 4 | 6 | 62 |
| Native, complete source absent | 0 | 4 | 1 | 2 | 25 |
| Native, complete source available | 8 | 4 | 1 | 2 | 17 |

Values are MiB. The canonical pair conservatively accounts 4,528,850 bytes Desktop
and 1,646,297 bytes Native within those 6/2MiB reservations, including retained
model/decoded data, CPU/GPU geometry, explicit alpha chains, normal/ARM GPU
copies, instance buffers and staging. These are application resource estimates,
not measurements of physical driver memory or headset performance. Existing
complete-tree and scanned-shrub pools are not enlarged.

The new cohort version and canonical source hashes identify only this optional
visual substitution. Original grass, forest/model/navigation and voxel source
identities stay unchanged. Sun movement and world-clock ticks do not create
new placement, source or persistent cache identities. NPC lives remain owned
by their existing simulation.

## Reproduction and outstanding evidence

Original downloads, official API snapshots, provider size/MD5 checks and full
source SHA-256 provenance stay in the private intake. Public canonical asset
hashes, material/accessor/mip hashes, budget accounting and CC0 legal code sit
beside `main game/public/assets/legacy/environment/aethelgard/natural-bank-plants-v1/`.
The existing environment sync produces Native's public mirror; do not hand-edit
that generated copy.

Rebuild into a new directory:

```sh
node scripts/environment/build-natural-riparian.mjs PRIVATE_SOURCE_INTAKE NEW_OUTPUT
```

Use `scripts/environment/audit-regional-layout.ts` with `--natural-riparian`
and the exact released Desktop model; use the separate released Native model
with `--native-world --natural-riparian` for Native. The audit preserves the
actual original-woodland-before-far-surround preparation order and compares
all old layout fields independently. Source-camera admission is a CPU
prediction, not an actual renderer submission.

Focused tests cover original 16-bit alpha, exact geometry/PBR/mips, all exclusion
guards, shared wind bounds, the full preoccupied grass ledger, readiness
handoff, eye union, abort/late completion and unresolved-fence retirement.
The final focused source/worker/admission/lifetime suite passes53/53 with no
skips, including silent shader failure and actual program-link-status contracts.
Both app typechecks pass with `--noEmit --incremental false`. The combined
Desktop audit also passes `--natural-riparian --scanned-undergrowth
--compare-baseline`, preserving both independent comparison contracts.

Neutral model preview did not reach browser startup in the isolated sparse
checkout because an existing menu card was absent; no neutral image is claimed.
Temporary read-only menu links were removed. The narrower real-browser intake
is available as `main game/scripts/verify-natural-riparian-intake.mjs`; set
`CROWNFALL_NATURAL_BANK_INTAKE_OUTPUT` to a new private directory outside the
checkout. It starts an isolated temporary Desktop module server and loads both
exact public GLBs through Crownfall's actual environment loader, then invokes
the real preparation adapter. Both files pass with loaded normal scale
`(1, -1)`, unchanged original geometry/materials and retired decoder resources.
It creates no application, renderer, scene, camera, canvas or screenshot.
Checking the Native file through the Desktop parser does not prove Native SDK
loading or physical-device behavior. Independent review, actual village plant
visibility, frame attribution and physical-device checks remain separate acceptance gates.
This addition does not establish 9/10 or AAA art acceptance.
