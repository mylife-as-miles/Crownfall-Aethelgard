# Regional river surface

The river-flow material uses source-space metres and the existing paired banks.
Its current opens west, follows the measured channel-centre tangent and slows
near the banks. Source pond materials and the sea retain their existing paths.

The previous normal field used coherent 2.1/4.7-radian-per-metre bands without
screen-footprint filtering. At coarse pixels those unresolved crests can alias
into regular stripes. Reconstructing each phase from a world-position dot
product with a changing tangent can also shift the phase between sections.
The actual `60fa6da` Riverside frame shows a banded surface; this source diagnosis
does not assign every visible line to a single cause.

The field uses continuous westward source X and the existing signed offset from
the actual channel centre. Version 6 fixed that aliasing and derivative issue,
but retained a dominant 1.45-radian/metre carrier: its bent crests still have
3.54–5.58m longitudinal spacing. At paused/reduced-motion time 0 the phase blend
selects one layer, so animation cannot hide those resolved rows.

Version 7 replaces only the broad carrier with two rotated 2D height octaves.
They adapt the reference's cubic corner interpolation. Two bounded corner
elevations limit rare highlight peaks; interpolation keeps both height and
analytic normal continuous. The integer mixing is the same family already used
by Crownfall's cloud-density source, avoiding transcendental hash drift.
The fine bent wave remains unchanged. Each broad octave filters its raw advected
lattice footprint, without differentiating its gradient or the channel tangent.
Both broad and fine scales have analytic height gradients, including
slower-bank advection. Speed is
westward source-X metres per second (0.25 at the bank to 1.15 in the centre),
not a constant arc-length speed around bends. Their
phase derivatives attenuate unresolved detail; the unresolved fraction raises
channel roughness by at most 0.07 above the existing 0.24 baseline. It cannot
lower map, rain or shore-contact roughness. Short, crossfaded six-second
advection prevents indefinite stretching at slower banks and hides resets at
zero blend weight. The existing water clock, pause/rewind handling and wind
normal contribution are unchanged.

The field and its restrained foam fade to zero at the existing measured shore
contact. This avoids adding a bright ripple/foam ridge over the wet-earth
contact colour. The shore patch's final roughness floor and weather sky-mix
guard still run in either supported hook order.

This is a lateral surface approximation. The current strip has no verified bed
depth or scene-refraction input. It remains opaque, with unchanged bank edges,
water levels, course, width, geometry, navigation and collision. A shader change
cannot erase a geometric soil seam or supply missing submerged-bed detail.
There are no new samplers, render passes, uniforms, textures or per-frame CPU
uploads. Shader arithmetic increases; device performance is not established.

The live material identity is
`:ealdholt-downstream-river-flow:v7-bounded-2d-broad` in both adapters. Static
occupancy, geometry, placement, persistent-bake and shore identities are unchanged.

Advection coordinates depend only on raw source position, interpolated bank
width/offset, time and the smoothstep speed. The derivative-built centre tangent
is used only after filtering, to transform the final gradient. Bank-speed shear
uses the analytic smoothstep derivative and first derivatives of the raw width
and offset; no derivative is taken of velocity, flow or any derivative-built
quantity. At the exact centre cusp, `sign(0)=0` selects the symmetric convention.
This corrects the earlier v5 shader's undefined higher-order derivative chain
in both explicit shear and phase-footprint filtering.

## Source and verification

The dual-phase advection, cubic 2D height interpolation, broad/fine irregular
structure and unresolved-roughness approach were studied in BakedVoxelLighting revision
`22f3dc468c951707ef46e07113758336e98257d5`, `src/river-kernels.js` and `src/river.js`.
Their SHA-256 hashes are respectively
`652e15f9eb5798b63bcb450134682a382afe37f9ee3881ac557d8e37e245a529`
and `1ffc5e24d9031173caa57728a7200beda7d06b40dea6371c27466ed5a30b56e5`.
Crownfall's bounded corner levels, two rotated sampler-free octaves, analytic
derivatives, contact adaptation and GLSL hooks are project adaptations. The
reference's hydrology depth, baked ripple texture, reflector
and demonstration river are not imported. The existing MIT notice and source
attribution are linked from
[BAKED_VOXEL_LIGHTING_SOURCE.md](../../../shared/legacy/aethelgard/environment/BAKED_VOXEL_LIGHTING_SOURCE.md).

Focused CPU tests cover both real material adapters, borrowed-resource ownership,
pause/source transforms, strict patch contracts and both weather orders. The
opt-in `CROWNFALL_VERIFY_WATER_GPU=1` test in
`main game/src/legacy/aethelgard/water-shore-color.gpu.test.ts` compiles actual
r185 PBR variants and reads scalar float buffers. It checks unresolved-band
suppression against pre-change shader arithmetic, retained resolved motion,
westward transport, independent central differences of the height field with
both curved-centre tangents and varying channel width, phase
handoffs, contact/sea isolation and full-rain contact roughness. A frozen test-only
version6 shader provides a separate actual-GLSL negative control for the broad
carrier. Across six scalar layer/phase samples, normalized carrier power falls
from 0.696–0.749 to 0.142–0.182. Actual resolved slope RMS remains 85–91% of the
control; the maximum stays within 111%. Normalized power is independent of
amplitude, so reducing normal strength cannot pass the carrier regression.
Independent CPU finite differences also cross a real lattice boundary and
sample negative coordinates. The focused 27 CPU/adapter checks and 3 opt-in GPU
checks pass. Reproduce with the `river-broad-field`, `river-flow-shader`,
`water-shore-color`, `water-ripples` and both `river-valley` test files, then run
`CROWNFALL_VERIFY_WATER_GPU=1` on `water-shore-color.gpu.test.ts` in an idle worker.
The check produces no
world scene, screenshot, visual score, frame-rate or physical Quest claim.

The remaining geometric bank/depth seam is outside this shader change. Visual
acceptance still requires a matching actual Crownfall capture. The
pre-change image was inspected once through a temporary JPEG and left unchanged:
SHA-256 `5f9228392cb6bcd23b126a555a09aafce1c06f5b0dce52dd05349968104d8ccc`.
