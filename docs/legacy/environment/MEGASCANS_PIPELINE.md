# Private scan compression pipeline

`megascans-convert.mjs` creates private runtime derivatives from explicitly supplied,
licensed GLB inputs or explicit standalone image-set descriptors. It neither acquires assets nor proves a licence entitlement.
The Fab shortlist is recorded in `MEGASCANS_SELECTION_2026-11-11.md`; no new
Megascans originals were acquired during this pass. The completed conversion proof
uses Crownfall's existing **CC0 Poly Haven Namaqualand boulder scans**, rather than
claiming they are new Quixel assets.

## Offline tools and invocation

No renderer or repository dependencies are upgraded. Supply an isolated, pinned
`draco3d@1.5.7` module and official Khronos **KTX-Software 4.4.2** executables.
Draco is Apache-2.0; KTX-Software is Apache-2.0. Keep their notices with the offline
tools. The tested Linux x86_64 KTX archive from the official GitHub release has
SHA-256 `a8781bad05f9624edbf910b7f258cd0a4ba7d3e63b49ecc0a0ab440bf6a0a245`.
The converter itself never downloads or installs anything.

```sh
node scripts/environment/megascans-convert.mjs \
  --input /private/original/model.glb \
  --provenance /private/original/source.json \
  --output /private/derived/model-v1 \
  --draco-module "$CF_DRACO_MODULE" \
  --ktx-bin "$CF_KTX_BIN"

node scripts/environment/megascans-validate.mjs \
  --manifest /private/derived/model-v1/manifest.json \
  --draco-module "$CF_DRACO_MODULE" \
  --ktx-bin "$CF_KTX_BIN"
```

Both tool paths and every input/output are explicit. The output directory must
be new and outside the repository, including through a symlink alias. Originals
are never overwritten. A failed job may leave a `FAILED.txt` diagnostic. Accept only a directory with
a complete, independently validated manifest; do not install partial output.

The source JSON contains `assetKind: "mesh"`, the exact GLB `sourceSha256`, an
official `sourceUrl`, the actual `license`, and `rights.confirmed: true` with a
reviewed basis. This declaration is a project input, not an automatic legal
finding. Preserve the original purchase/download/licence evidence separately.
External images receive their own measured SHA-256 pins in the derived manifest;
source identities are rechecked after conversion and during validation.

## Preservation and compression

* **Geometry:** `KHR_draco_mesh_compression`, sequential encoding, no
  quantization. Every decoded vertex attribute, triangle index and winding is
  compared exactly against its original. This includes UVs, normals, tangents,
  normalized colours, joints and weights. Node transforms, material bindings,
  morph data, skinning, animations and GPU-instancing references are preserved;
  retained nongeometry buffers are compared byte-for-byte. This conservative
  profile prioritizes exact appearance over the smallest possible file.
* **Textures:** UASTC quality 2, lossless Zstd level 18, full mip chains and
  `KHR_texture_basisu`. Albedo/emissive use sRGB; normal/ORM and other data maps use
  linear metadata. The source size and material channels remain intact. sRGB
  mips filter in linear light with alpha-aware colour; normal mips renormalize;
  ORM channels filter independently. Masked mips preserve alpha coverage,
  including equal-alpha ties. No DirectX/OpenGL normal inversion or guessed
  channel packing occurs.
* **Quality gates:** every KTX mip is transcoded to raw RGBA and checked against
  its prepared source. RGB RMSE is at most 4 byte values/channel, alpha RMSE 2,
  alpha maximum error 12, normal angular RMS 3 degrees and maximum 20 degrees.
  Alpha-tested coverage may differ by at most one pixel or 0.5%. Maps that fail
  remain original or become a pixel-exact lossless PNG derivative. The manifest
  records the rejected compression measurements and reason. It never silently
  loosens a gate or claims all textures were GPU-compressed.
* **Fallbacks:** KTX is optional and retains the original glTF image references.
  Rejected external PNG maps may be losslessly recompressed with identical
  pixels. Draco geometry requires a decoder: retain the complete unchanged
  original GLB package as the geometry fallback. Never replace the identity-bound
  Elderbloom source GLB, population-site metadata or saved journeys with a
  derivative.

Inputs are bounded to 128 MiB/file, 2 million vertices/accessor, 256 primitives,
64 images, 10,000 nodes and 4096×4096 pixels/image. Images currently require
reviewed power-of-two runtime dimensions. Sparse geometry and precompressed
sources fail explicitly. Nontriangle primitives remain unchanged and are listed.
The CLI uses a separate 1536 MiB JavaScript-heap process, two encoder threads,
120-second subprocess limits and a five-minute process-group job limit. Native
encoder memory is additional; this is not a total operating-system RAM guarantee.

FBX/OBJ scans need a reviewed glTF PBR authoring/export step first. Material sets
and decal atlases are not guessed into geometry. Sculpt/paint brushes are
**authoring inputs**, never Draco runtime meshes; bake their intended result into
a reviewed mesh or texture before this pipeline. Licence obligations still apply
to every private derivative and collaborator download.

## Standalone materials, decals, atlases and brushes

For an image-only package, supply a `crownfall-texture-set-v1` JSON descriptor
with `assetKind` set to `material`, `decal`, `atlas` or `brush`. Each entry in
`maps` must explicitly name its relative `path`, original `bytes` and `sha256`,
`role` (`srgb`, `linear`, `normal`, `orm`), `alphaMode` (`opaque`, `mask`, `blend`)
and `precision` (`uint8`, `uint16`, `float32`). A mask requires `alphaCutoff`;
a normal map requires `normalOrientation` (`opengl` or `directx`) either on its
entry or on the descriptor. No map roles, licences or normal conventions are
inferred from filenames.

```sh
node scripts/environment/megascans-convert.mjs \
  --input /private/material/descriptor.json \
  --provenance /private/material/source.json \
  --asset-root /private/material/originals \
  --output /private/derived/material-v1 \
  --ktx-bin "$CF_KTX_BIN"

node scripts/environment/megascans-validate.mjs \
  --manifest /private/derived/material-v1/manifest.json \
  --ktx-bin "$CF_KTX_BIN"
```

The provenance SHA pins the descriptor; its image entries separately pin every
original. Declared `physicalSizeMetres`, UV transforms, channel packing, source
metadata and normal orientation are preserved verbatim in
`derived-texture-set.json` and the manifest. Unknown physical scale may remain
explicitly null. DirectX normals are retained as DirectX; the tool does not
silently invert channels. The same colour, alpha and normal quality gates are
used without fabricating a mesh or scene. A rejected PNG candidate is kept only
when its lossless re-encoding is smaller; otherwise the original is retained.

Scalar brush maps must declare `linear`. A colour brush may declare `srgb` only
with `purpose: "colour"`. Sixteen-bit/float image data remains bit-exact in its
original format because UASTC's eight-bit representation would reduce precision.
Such maps are reported as `precision-original`, without a compression claim.
Brush packages are marked `authoringOnly`; they never become runtime meshes.
Twelve tests cover all four package kinds, exact metadata, original image pin
failures and sixteen-bit brush preservation. Multiframe images require an
explicit reviewed atlas/export first.

Actual standalone proofs use the existing CC0 Forest Ground 01 material (its
known 2 m tile and source-row UV convention are retained) and Namaqualand Boulder
04's scanned PBR maps. They are not new Megascans imports. The Forest Ground maps
fail the conservative UASTC gates and remain unchanged. The scanned Boulder 04
material set shrinks from 1,111,378 to 693,522 bytes (37.60%); two maps pass KTX
gates and one retains its original. These are standalone textures, with no GLB. Installing a decal, atlas
or material into an authored world remains an explicit integration action.

## Runtime compatibility

Three.js supports these formats without an engine replacement. Configure
`GLTFLoader` with `DRACOLoader` and a renderer-supported `KTX2Loader`, and dispose
both loader workers on teardown. Play already had that setup; Native's
AssetManager has decoder support. Desktop's regional loader now has a dedicated
adapter; its emitted Basis WASM/JS and existing Draco files must remain available
under subpath hosting. Bare GLTFLoader cannot read required Draco geometry.

Desktop explicitly resolves Basis through `BASE_URL + 'decoders/basis/'`.
The canonical public directory pins the installed Three.js JS/WASM and retains
Three.js/Basis licences, notices and source hashes. The menu-asset synchronizer
generates Native's mirror; do not manually edit its ignored generated files.
This fixes a verified development failure: the default module-relative Basis
URL escaped Vite's allowed module tree and returned 403, leaving texture loads
empty. No Vite filesystem allowlist or Fab download restriction was bypassed.

KTX2 can improve GPU texture residency when the device accepts a compressed
transcode target. A software or unsupported device may use RGBA fallback. File
size, texture memory and decoder cold-start cost are separate measurements.
No physical Quest performance or visual-quality result is inferred from this
pipeline's CPU checks.

## Verification

```sh
node --test scripts/environment/megascans-pipeline.test.mjs scripts/environment/megascans-texture-set.test.mjs
CROWNFALL_DRACO_MODULE="$CF_DRACO_MODULE" CROWNFALL_KTX_BIN="$CF_KTX_BIN" \
  node --test scripts/environment/megascans-pipeline.test.mjs scripts/environment/megascans-texture-set.test.mjs
```

The plain run covers path containment, source rights/hash rejection, data/colour
roles, mip filtering, alpha/error gates and changed-file rejection. Supplying
the two offline tools also runs an exact indexed skin/morph/animation/instancing
round trip and an actual alpha-cutout KTX encode/decode. Twelve tests pass with
both tools enabled. Full asset validation independently decodes every compressed
primitive and every KTX mip and verifies manifest/file/source identities.

The immutable Desktop Namaqualand v4 proof retains all three source rock prototypes:
GLB 194,488 → 162,684 bytes; preferred textures 3,748,604 → 3,375,333 bytes;
preferred combined payload 3,943,092 → 3,538,017 bytes (10.27% smaller). Six maps
pass KTX gates; three use a pixel-exact fallback. The package also retains source
texture fallbacks, so its complete archive is larger than its preferred download
payload. These measurements are compression results, not an AAA score or proof
that a new Megascans asset is visible in the game.

The actual browser decoder/upload check passes against that immutable v4
package: three Draco meshes, nine PBR maps, six preferred compressed textures
with ten mip levels, and zero WebGL errors. It checks colour/data roles and
uses the real regional loader; disposal releases its fixture, worker pool,
detached context and temporary routes. The check creates no world, render or
image, and does not install these derivatives into the village. Its machine
record is [environment asset verification](../evidence/environment-assets-2026-11-11.json).
