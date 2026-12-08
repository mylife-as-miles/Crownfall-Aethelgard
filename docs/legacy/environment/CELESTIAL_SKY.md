# Cove sky and the existing calendar

The sky remains part of the real Crownfall atmosphere, not a separate scene.
`sampleWorldEnvironment` derives the celestial state from the same saved world
minute that drives sunlight, weather and resident schedules. No saved field,
world identity, geography, time scale, second clock or source asset changes.

## WebGL atmosphere adaptation

The current Desktop and Quest village renderers use WebGL. The
`pmndrs/sky` source at `5a72017a5916f65e3d0077e019fb553fe2a21b63` uses
Three WebGPU, TSL and WGSL compute passes, so it cannot run directly in either
renderer. `webgl-atmosphere.ts` ports its Earth-preset Rayleigh, Mie and ozone
solar transmittance calculation and geometric solar-disc horizon fade to the
existing saved-clock state. The shared GLSL sky shader ports its Rayleigh and
Henyey–Greenstein scattering phase terms. The same extinguished sun colour
feeds the visible disc, clouds and both adapters' directional lights. The
existing moon, stars, volumetric clouds, weather and HDR probe remain in place.
The MIT source notice is in `LICENSE.pmndrs-sky.txt` beside the port.

This is a compatible **subset** of `pmndrs/sky`, not its full Hillaire sky.
The sky still uses Crownfall's authored zenith/horizon gradient; there is no
WebGL version of the source's transmittance, multi-scattering, sky-view or aerial
perspective GPU lookup-table baker. The CPU integration has 40 samples when
sampling the world state, with no new GPU pass or persistent cache. Focused
tests check numerical transmittance, disc fade and shared clock wiring; actual
visual quality and Quest frame time still need scene and device verification.

The existing sun path is preserved: dawn is toward positive source X, and sunset
is toward negative source X. The western sea and cove stay where the map places
them. Dawn lights the cove from the east; the implementation does not relocate
the sea or turn a western sunset into sunrise.

The initial visual calendar epoch is waxing gibbous (`phase=0.375`). A configurable
future lunar calendar can replace that default, but this implementation uses a
29.530588-world-day cycle. Phase 0 is new, phase 0.5 is full. Day 0 at midnight has a
visible gibbous moon; day 18 at midnight has a nearly new moon below the horizon.
The phase and directions change continuously across day boundaries and reloads.

The moon is a shaded spherical disc in the existing sky shader, with a sun-facing
terminator, restrained surface variation and earthshine. Its 1.43° apparent
diameter is enlarged for the small game canvas; this is an art choice, not an
astronomical-size claim. Its directional light and visible disc use the same
world direction. Sun-parent and source-root transforms are treated separately:
the orbital tangent is projected in the actual sun's world frame, and the owned
moon light is placed back through the GLB root inverse. Nonuniform root scale
cannot turn a gibbous phase into an always-full opposite-sun spot.

Stars and a procedural Milky Way sit on a fixed celestial sphere. Saved time
drives sidereal rotation, independent of the camera and cloud/wind animation
seconds. A small fixed neighbouring-cell star search avoids clipped cell-edge
points. The galactic glow and dust lane are bounded analytic approximations;
there is no catalogue, downloaded photograph, texture or fractal bake. Twilight
fades stars; a bright above-horizon moon washes out the Milky Way. The moon masks
stars behind its dark face. Existing volumetric cloud transmission composites
over the complete celestial sky, rather than drawing stars on top of clouds.

Fair-weather cumulus uses the existing RG8 billow/occurrence field and
Beer/powder lighting. `{weather:'clear'}` selects the existing 0.22 coverage and
zero rain; explicit cloud coverage, rain and wind holds still win. A clear hold
with coverage 0 removes cloud columns. Both renderer adapters support the same
optional weather-override API. No new independent sky cloud source can disagree
with existing water, shadows or weather-driven lighting.

Reduced motion freezes existing cloud/wind animation without blanking night.
The authoritative calendar still drives day/night and phase. Native retains its
own Three runtime, 4 cloud steps and ambient-light fallback; celestial work adds
no textures, geometry, shadow light, GPU upload jobs or persistent cache entries.
The existing single moon light remains shadowless. Native visibility in a flat
test does not establish headset comfort or standalone performance.

The lunar regolith/terminator and compact galactic-band composition adapt ideas
from the actual MIT Solstice source at
`9d57b5beaf5895cf6e4b5e408910c847771b3d37`:

- `crates/solstice-render/shaders/sky/bodies.wgsl`
  (`79b15eb0b2e923f0426fc9244b11db5b6635e1cd45e1ab3f1f5b56ddd770de2d`);
- `crates/solstice-render/shaders/sky/milky_way.wgsl`
  (`377a20eaa77745af7925373d7ab0b84b952976dd38367c8497adc20705dbad9a`).

The required notice is retained in
`shared/legacy/aethelgard/environment/LICENSE.solstice.txt`. No Solstice worlds,
artwork, audio or Rust renderer are imported.

CPU tests check calendar continuity, geometric phase, gibbous-disc area, existing
sunrise direction, cloud overrides, actual renderer hooks, shared sky/light
directions under transformed frames, camera-independent placement, reduced
motion, no rebake, disposal restoration and Native ambient behavior. These are
source/CPU checks. They do not establish final sky appearance, GPU frame time,
physical Quest behavior, or a 9/10 environment score. Root integration owns real
scene/shader verification and the required builds; no extra browser is launched
by this isolated implementation.

The existing `environment-directional-cloud.gpu.test.ts` opt-in harness also
contains production sky compilation for Desktop32/Native4 steps and nine numeric
probes each: gibbous lit/dark, moonless band, moon washout, clear/overcast
celestial occlusion pairs and warm dawn. It reuses the same existing1×1 float
attachment and coordinated browser/context; no test world or screenshot is made.
The isolated author did not execute that GPU gate. Root runs it with
`CROWNFALL_VERIFY_DIRECTIONAL_CLOUD_GPU=1 node main-game-vr/node_modules/tsx/dist/cli.mjs --test "main game/src/legacy/aethelgard/environment-directional-cloud.gpu.test.ts"`
in an idle GPU window. Builds are central-only while disk space is constrained.
