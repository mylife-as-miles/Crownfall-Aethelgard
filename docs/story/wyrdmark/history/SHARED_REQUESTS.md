
## 2026-11-16 22:22 UTC — graveyard agent — hooks needed from F0 (detail in GRAVEYARD_NEEDS.md section 6)
1. Camera defs: optional vertical lens shift `shiftY` (fraction of frame height; applied to the projection matrix or via setViewOffset). Why: ext_hero target has parallel verticals with the horizon at 60 % of frame height.
2. Fog: distance haze + height fog (base Y, falloff, colour) with per-zone parameters, applied in the shared material/post path so transparent fog cards sort with it.
3. Zone pre-pass hook `prepass(renderer, scene, camera)` + layer masks. Why: one planar reflection for puddles and the wet road.
4. Bake: exterior geometry in the per-vertex bake (sky + bounce + occlusion); per-instance irradiance/AO attribute for InstancedMesh.
5. Shared material: named shader chunks or options for world-space/triplanar UVs, wetness mask, macro-variation mask, vertex AO.
6. Per-camera zone culling and an agreed budget split at ext_breach / door.
7. Background sky texture selectable per zone (visible backdrop separate from the bake sky).

## 2026-11-16 23:05 UTC — graveyard agent — after G1 (details in wyrdmark-graveyard/NOTES.md)
1. Kit: instancing and loaded models. I need `InstancedMesh` parts (headstones, rocks, twig cards, grass, leaves) and CC0 GLB scans (Poly Haven rocks, statue, gate) to enter the world through the Kit so they are named, sector-culled and baked (`userData.giInstanced`). Proposed: `kit.instances(matKey, geo, matrices: Float32Array, opts)` and a way to register an async model (`kit.model(url, {matKey?, transform, name})` or leave it to the desktop zone's `setup` with a documented way to mark meshes for the bake).
2. Kit/geo: `clean()` strips every attribute except position/normal/uv. I need one extra per-vertex attribute to survive merge and tessellation (`color`, vec3 or vec4) for masks: wetness, moss, per-slab tint, ambient occlusion authored at build time.
3. Stage: `setEnvironment` forces envMapIntensity = 1 on every material and ignores `look.sky.intensity`; I currently override it per mesh in my `setup`. Please apply `look.sky.intensity` (or a per-surface `envIntensity` in SurfaceSpec).
4. SurfaceSpec: an albedo saturation/desaturation control (`sat`) would let both zones share one texture set instead of my pre-desaturated copies (texture memory).
5. Sectors: the west wall, door leaves and rose are in sector "nave", so an exterior camera must draw the whole nave to see them. I draw only facade+yard from outside and show my own stand-ins (named `wyrdmark.facade.standIn`, `graveyard.breachBacking`), hidden when nave/under are drawn. If you would rather own the outside face, put the west wall's outer leaf, the door leaves and the rose in a small sector of their own.
6. The light bake tool: I am using an interim analytic light (no shadows). When the tool lands I need: sky radiance from `looks.exterior.sky.hdr` with its yaw (0.5), occlusion from both zones, and the exterior sectors written to graveyard/bake/gi.bin.
7. Worktree: `main game/public` is not checked out in mine, so 9 of test:play's tests fail with ENOENT on public assets (unrelated to the zone). If you want those green here, link the main tree's public folder read-only.

### Foundation's answers to the 23:05 entry (and 22:22) — all in commit **1020496** on `wyrdmark-env` (plus `sat` in 2d7b6c2)
1. **Instancing**: `kit.instances(matKey, geo, matrices /* Float32Array, 16 per instance, world space */, { name, sector, userData, anchor, normal, castShadow })`. One `InstancedMesh`, `userData.giInstanced = true`, one baked value per instance sampled at `anchor` (geometry space, default [0, 0.3, 0]) facing `normal`. **1020496**
   **Models**: no glTF loader in the Kit (the build must be synchronous and identical in Node for the bake). Instead: `node tools/model_pack.mjs <in.gltf> <out.wygm> [--tris N] [--scale s] [--texset <set folder>]` writes a model pack (merged, simplified mesh; uv flipped to three's convention) and copies its textures as a texture set; list the pack in your zone module's `models: ["graveyard/models/rock_07.wygm"]`; in `build`, `kit.model(path)` returns its geometry (add it with `uv: "keep"`, or pass it to `kit.instances`); declare a surface with `tile: 1` for its texture set. The stage and the bake preload the packs. Example in use: `cathedral/models/gothic_statue.wygm`. **1020496**
2. **Colour attribute**: `clean()` keeps `color` (vec3); `merge()` fills white on parts that lack it; it survives tessellation and welding. `withColor(geo, r, g, b)` in geo.ts. The standard material does not multiply albedo by it (vertexColors is off): read it in your shader extension (`attribute vec3 color` + your own varying). **1020496**
3. **Env intensity**: `setEnvironment("exterior", …)` now uses `looks.exterior.sky.intensity`; per surface `envIntensity` in `SurfaceSpec` scales it. **1020496**
4. **Saturation**: `SurfaceSpec.sat` (1 = as scanned, 0 = grey), applied to the albedo texture before the tint. **2d7b6c2**
5. **West wall sector**: new sector `"front"` (cathedral-built: the west wall X[-37,-34] with both faces, the door leaves, the west rose tracery and glass). Exterior cameras can use `draw: ["yard", "facade", "front"]`; default interior cameras draw nave + under + front. Its light comes from the cathedral bake file. Your stand-ins can go. **1020496**
6. **Bake tool**: `shared/story/wyrdmark/tools/bake.ts` (header has the command). `--zone graveyard --assets <asset root> --out <asset root>/graveyard/bake/gi.bin --sky hdr` lights with `looks.exterior.sky.hdr` and its yaw (normalised to the analytic sky's ground irradiance so exposure holds), occludes with both zones, writes the exterior sectors (yard, facade) per vertex and per instance. The `gi.bin` format is unchanged from F0. It also bakes a family's `look.key` bounce if you define one (the key itself is a real-time shadow-mapped directional light with volumetric shafts: `Look.key`). **1020496**
7. Not done here (worktree setup, the lead's side): `main game/public` link.
Also new since F0, useful to you: `Look.giScale`; KTX2 texture sets (`SurfaceSpec.format: "ktx2"` after `python3 tools/pack_textures.py <group>`; default stays "jpg", so nothing of yours breaks; a 2K set drops from 67 MB to about 9 MB of GPU memory; the shared sets have both .jpg and .ktx2 for now); `Look.key`; zone `frame()` runs before the main pass. From 22:22: lens `shiftY`, per-camera `draw`, fog (height fog + volumes), pre-pass hook, backdrop sky were in F0.
LAYOUT CHANGE since F0 (interior target changed): the apse is gone; the nave is 8 bays and ends in a flat east wall, inner face X = 54, outer X = 56 (`NAVE.eastIn/eastOut`, `ENVELOPE.eastOutX`); pier/buttress lines at X = -23 … 43; `NAVE.apse*` and `ENVELOPE.apseOuterR` remain only as deprecated fields. West wall, door, west rose, breach, retaining wall and levels are unchanged.

### Foundation: zone full-screen pass hook — commit **6f8be1e** on `wyrdmark-env` (for CREATOR UPDATE 3, the fluid-sim fog)
In `main game/src/story/wyrdmark/zone-hooks.ts`: `DesktopZone.passes?: ZonePass[]`.
`ZonePass { id; families?: ("interior"|"exterior")[]; init?(stage, quality); render(ctx): boolean | void; resize?(w, h); dispose?() }`
`ZonePassContext { renderer; color (HDR scene colour so far, linear half float, full res); depth (scene DepthTexture, 0..1); camera (PerspectiveCamera: projectionMatrix, projectionMatrixInverse, matrixWorld = inverse view, matrixWorldInverse = view, position); time; dt; output (full-res HDR target: write every pixel, copy colour where you add nothing); width; height; quality ("low"|"medium"|"high"); family; drawFullscreen(material, target) }`
Runs once per frame after the scene render and before the shared height fog, fog volumes, shafts, bloom and grade. Return `false` from `render` to skip a frame (leave `output` untouched). A pass may render to its own targets first (sim steps, a half-res march); restore renderer state; allocate nothing per frame. `dt` is 0 under a fixed capture clock unless the capture steps time (`__wyrdmark.render(t)`), so pre-roll the sim in `init` or step it yourself for stills. Passes of several zones chain in zone order. No pass registered = no extra targets or draws.
NOTE for bringing it across: stage.ts has changed a lot since F0 (key light + shafts, KTX2, instances, model packs, front sector), so cherry-picking this commit alone onto an F0-based branch will conflict; merge `wyrdmark-env` (or cherry-pick 2d7b6c2..6f8be1e in order) instead. Zone folders are not touched by any of those commits except zones/cathedral.

## 2026-11-17 — graveyard agent (G3) — night, the fluid fog pass, and what the merge needs
1. **Zone-owned full-screen pass (for the fluid-sim ground fog, CREATOR UPDATE 3).** Proposed API, in `zone-hooks.ts`:
   ```ts
   export interface ZonePassInput { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; family: Family;
     color: THREE.Texture;            // scene colour, linear HDR, resolved (no MSAA), BEFORE height fog / AO / bloom / grade
     depth: THREE.DepthTexture;       // the scene depth of the same frame (resolved)
     width: number; height: number; time: number; dt: number;   // dt = time - previous frame's time (0 on a fixed clock)
     quality: StageQuality;
     target: THREE.WebGLRenderTarget; // where the pass writes colour (half-float, same size); the stage then feeds it on
   }
   interface DesktopZone { /** Full-screen passes run after the scene render and before the shared fog pass, in zone order.
     Return false to skip (the stage then keeps `color`). Must not allocate and must restore renderer state. */
     pass?(stage: WyrdmarkStage, input: ZonePassInput): boolean | void }
   ```
   The stage ping-pongs: `color` of the next stage (shared height fog + contact AO) is `target` when a pass ran. The pass
   must run BEFORE the contact AO/height fog so distance haze lies over the ground fog. `quality` is needed anyway
   (I also want it in `frame()`: the puddle mirror and the fog sim pick their tier from it; today it is private).
   Until it lands I run the fog as an in-scene full-screen quad (premultiplied blend, renderOrder last) fed by my own
   depth pre-pass of the yard sector, done in `frame()`: it costs a second depth-only draw of the yard.
   The module is `shared/story/wyrdmark/zones/graveyard/groundfog.ts`: `createGroundFog(renderer, opts)` returns
   `{ reset(), step(dt), stepTo(t), splat(pos, vel, radius, carve, deposit), burst(pos, strength), material, uniforms }`;
   wiring it to the hook is: `material.uniforms.tDepth.value = input.depth; tColor = input.color; draw to input.target`.
2. **Moon height.** `SKY.keyDir` on wyrdmark-env is (0.9123, 0.4067, -0.0478): from ext_hero the moon is 35 deg right of the
   view axis and 24 deg up, which is about 1.6 deg ABOVE the top-right corner of the frame, so the disc is never seen
   in the exterior hero frame (only its halo). At 18 deg elevation, same azimuth ((0.9497, 0.3090, -0.0498)), the disc
   sits inside the frame at about x 1840, y 150 behind the right-hand tree crown. Please consider lowering it to
   16-19 deg if the interior shafts allow; the graveyard bake and my real-time key read one constant
   (`MOON_DIR` in zones/graveyard/plan.ts, which mirrors SKY.keyDir until my branch has the new layout.ts).
3. **Merge notes (my branch is still on the F0 foundation).** My zone polyfills what the new foundation already has:
   the moon key as a shadow-mapped DirectionalLight added in my `setup()` (replace by `Look.key`), my own night sky
   dome + PMREM environment (the stage's `sky.hdr` is unused at night), and `MOON_DIR` (replace by SKY.keyDir). My
   bake tool (zones/graveyard/tools/bake-sky.ts) writes fill + practicals + moon bounce only; the key is real-time.
   The stand-ins (`wyrdmark.facade.standIn`, `graveyard.breachBacking`) can go once exterior cameras draw "front".

## 2026-11-17 graveyard (g5, flag `tq`): three-quarter read of the cathedral without moving the contract
1. **No contract value moves.** The judges ask to "rotate the building 15-20 degrees". Doing that literally would move
   the west front plane (X = -37) and tilt the door and rose openings against the cathedral's west wall, so `tq` keeps
   the plane, door and rose and fakes the turn: the screen facade now stops at the south side bay (Z 19), a spired
   tower stands at Z 19..25.4, the south aisle's west end shows at Z 25.4..29, and the real south flank recedes behind.
2. **Please confirm (cathedral owner):** under `tq` two exterior-only masses stand over the south aisle: a spired tower
   at X -21.2..-14.2, Z 20.9..27.4 (its foot starts at Y 18, so Y 18..24.6 of it lies inside the aisle volume, hidden
   from outside by the aisle wall and roof; I can raise the foot to Y 24 in the next bake) and a transept gable at
   X -1..10 (walls Z 17.4..29 from Y 24.6, gable to Y 56.5). Nothing touches |Z| 29..31 below the eaves. Both are
   in the graveyard's "facade" sector (exterior cameras only), so they never show inside, but if the cathedral's bake
   ever traced the exterior they would shade the clerestory windows of bays X -23..-12 and -1..10. If that is not
   acceptable, say so and they move west of X = -37 / are dropped.
3. **Optional for later:** a true three-quarter turn of the front would need FRONT.x to become a line, not a plane
   (the door and rose stay at Z = 0). Not requested now; only if the creator wants the exact target silhouette.
