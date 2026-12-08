# Persistent source building damage

The shared observer state owns whether a source-bound building is burned, rebuilding or sound. `building-damage.ts` in each runtime presents that state on the existing village modules: charcoal PBR shading and lowered sections of the actual roof/gable geometry persist until repair reverses them. There are no replacement houses, downloaded rubble assets or time-limited damage effects.

## Integration

Import `createBuildingDamageVisuals` from the platform's `legacy/aethelgard/building-damage`. Create it once on the newly parsed, verified source hierarchy before adding display helpers or allowing environment/GI owners to clone its materials. Take any immutable physics/GI source snapshot first. Pass the actual SHA-256 of those loaded GLB bytes and the matching `desktop` or `quest` profile.

```ts
const buildingDamage = createBuildingDamageVisuals({
  sourceRoot: model, sourceSha256, profile,
  retirementFence: async () => {
    await vegetationQueue.whenIdle();
    await freshSubmittedCommandFence();
  },
});
```

`freshSubmittedCommandFence` denotes the caller's existing GPU owner/fence, not a new timer or `Promise.all`. A failed fence retains resources. Source loading should catch a rejected/unsupported catalogue, preserve the original world and report the error.

Use `buildingDamage.sites()` for NEW raid choices and `buildingDamage.raidSites()` as the optional third argument to Desktop `createRaidScene(model, camera, sourceSites)`. Both the observer and raid effects must use this exact catalogue. Forward `current.target.buildingBinding` in the caller’s `RaidVisual` projection. The default two-argument raid scene retains its legacy placement. Old targets without a building binding keep their original legacy effects and cannot be reinterpreted as a newly bound building. Mismatched bound targets show no wrong-building effects. Never infer burned state from old history or an old integer index.

Call `buildingDamage.update(damageState.buildings)` with the shared immutable condition array. A true result requests a visible render and refresh of directional shadows. Repeated calls with the same immutable array do no new work. The module reads no clock and changes no simulation state. A rebuilding record uses `labourDone/labourRequired`; only a sound record clears the remaining char completely.

For the night-light owner, pass `isExtinguished: p => buildingDamage.containsSourcePoint(p)`. Points are in the source model's coordinate frame. `damagedBounds()` exposes the same source-affine bindings and bounds; it does not imply a household, workplace or navigation association.

On teardown, first dispose environment/GI material owners so their later clones restore these damage bindings. Then call `buildingDamage.dispose()`, await `buildingDamage.whenRetired`, and require `stats.retirement === 'retired'` before disposing the borrowed model/renderer. A failed GPU fence or a still-live later material/shadow owner reports `held-error`, retains resources and does not overwrite that owner. The caller must keep the existing global source/renderer barrier.

## Identity and ownership

The catalogue revision is `raid-building-parts-v1`. A condition is bound to full model SHA-256, profile, catalogue revision, stable building ID and the selected site index. Building IDs use an existing door actor's name, geometry-buffer fingerprint, source-local actor-frame fingerprint and original instance ordinal. They do not use UUIDs, sibling traversal indices, camera distance, current visible count or a graphics preset. Both fingerprints have128 bits and are shortening mechanisms; the full GLB digest remains the authority. Every duplicate actor key, including true duplicates or hash collisions, holds its connected component instead of choosing an alias.

Only named original medieval modular doors, walls/corners, gables and the existing roof/frame families participate. Contact association uses their source-frame accessor bounds and an8cm tolerance, with a24m footprint,18m height,256-part component limit and4,096-part total admission limit. Unsupported, oversized and ambiguous components remain whole. This is a reproducible source-module association, not a structural or household certificate.

Owned geometry wrappers borrow all original positions, normals, UVs and index buffers. They add only three affine rows and a char scalar per instance. Original instance matrices, counts, source ordinals, raycast triangles, PBR maps, alpha cutouts and texture ownership remain intact. One material hook applies the same positive affine to colour, depth and distance rendering, with the normal cofactor/tangent correction. Zero char leaves the original vertex calculation unchanged. Bounds conservatively include lowered parts. Rebuilds change owned uniforms/attributes without creating new material variants or cache entries.

Cleanup strips borrowed attributes/index from wrappers before disposal, then releases only owned attributes/materials after the caller's ordered global/GPU barrier. Original maps, geometry and ImageBitmaps are never disposed here.

## Verification and limits

Focused CPU tests run against both actual Three runtimes: source/sibling isolation, PBR and shadow-hook preservation, exact instance matrices, repair reversal, source mismatch holds, source-frame transforms, repeat load/sibling reorder/helper insertion, duplicate actor holds and fenced retirement failures. Shader composition tests use the installed Standard/Physical/depth/distance shader templates; they are not GPU compilation evidence.

Optional original-source tests read only JSON and selected modular geometry/TRS ranges from the pinned Desktop3b and Native71 GLBs. They find19 components and ten outlying targets in both profiles (282/279 associated source parts). They exercise the production owner and burned record while checking exact original instance buffers. These are CPU source checks, not replacement scenery or screenshot evidence.

Collision, navigation, interiors, static voxel occupancy and certified resident anchors remain the original source. A lowered roof is a visual affine, not a new rigid body, a hole in the navmesh, a debris simulation or a certified building-to-home mapping. There is no automatic cross-profile/source migration of a burned binding. Real in-game visual, GPU-driver and physical Quest verification remain required after caller integration. No hardware performance or AAA score is claimed.

## Native source retirement

`EaldholtModelOwner.whenSettled` is an additive producer gate. Capture it INSIDE the assembly callback: the owner installs that attempt's gate before invoking the callback. It resolves only after the async setup finishes, including immediate cleanup registrations made after cancellation. It records settlement rather than successful cleanup. A later retry has a different gate; retain the captured promise for the old source.

The Native view's first registered cleanup explicitly disposes clone-local `InstancedMesh` buffers. Its `disposeOwnedEntity` calls use `disposeResources:false`, which detach ECS entities without freeing borrowed geometry/materials/maps. The current GLTF load path has no per-clone SDK release lease: cached resources stay borrowed; the similarly named verified-load lease contains identity and a Promise. SDK `iwsdkDisposeAsset` is installed for UIKitML, not this GLTF clone. Keep immediate non-resource entity detach; gate the explicit instance-buffer release. If a future path attaches an asset-release callback, it must be included behind the same gate.

Use the following structure in the Native caller, capturing all variables per assembly attempt. The existing reverse cleanup stack remains synchronous.

```ts
const staged = await this.modelSetup.createAsync(async own => {
  const producerSettled = this.modelSetup.whenSettled;
  const object = gltf.scene.clone(true);
  let damage: BuildingDamageVisuals | null = null;
  let queue: WorldPreparationQueue | null = null;
  own(() => {
    const retiring = damage; // never read a later this.modelSetup.value
    const releaseInstances = () => object.traverse(child => {
      if (child instanceof InstancedMesh) child.dispose();
    });
    if (!retiring) { releaseInstances(); return; }
    retiring.dispose(); // read whenRetired AFTER starting retirement
    void retiring.whenRetired.then(() => {
      if (retiring.stats.retirement === 'retired') releaseInstances();
      // Otherwise report/retain the held source; do not free through a bad fence.
    });
  });
  // Register the existing non-resource model entity detach next.
  // Register damage disposal before later material owners are constructed.
  damage = createBuildingDamageVisuals({
    sourceRoot: object, sourceSha256, profile: 'quest',
    retirementFence: async () => {
      await producerSettled; // late setup cleanup has restored its materials
      if (queue) await queue.whenIdle();
      await freshSubmittedCommandFence();
    },
  });
  own(() => damage?.dispose());
  // Existing material/helpers and queue are constructed/registered below.
  // Assign queue to THIS attempt's local variable, not a mutable view field.
  // ... existing assembly and return ...
});
```

Do not await this chain from a synchronous cleanup callback or from the producer itself; either would create a producer/retirement dependency cycle. The finalizer is a deferred promise only. Keep the existing queue/source barrier and hold on GPU-fence failure. An independent renderer/world teardown must also respect its established GPU barrier; this gate is not permission to destroy a shared renderer early.
