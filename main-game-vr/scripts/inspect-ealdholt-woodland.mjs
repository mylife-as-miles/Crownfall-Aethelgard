// Read-only companion to the normal Native preview verification. No scene,
// renderer, quality, input or saved state is changed by this browser-run file.
export default async ({ frame, page }) => (frame ?? page.mainFrame()).evaluate(() => {
  const world = window.FRAMEWORK_MCP_RUNTIME?.world;
  const preview = window.__crownfallEaldholtPreview?.snapshot();
  if (!world || !preview?.active || !preview.modelReady || preview.loading || preview.error)
    throw Error('Enter the ready real Ealdholt village before inspecting woodland.');
  if (preview.valleyGrass?.status !== 'ready' || preview.valleyGrass.sourceAssetId !== 'Grass001' || preview.valleyGrass.tileMetres !== 1.4
    || preview.outerContinuation?.landContourRows !== 4 || preview.outerContinuation.triangles > 640 || preview.outerContinuation.bufferBytes > 65536)
    throw Error('The actual woodland ground maps and bounded contour terrain must be active.');
  const landform = preview.outerContinuation.landform;
  if (landform?.mode !== 'relief'
    || ![landform.movedVertices, landform.maximumRaise, landform.addedVertices, landform.addedTriangles, landform.projectedAreaAdded, landform.minimumChangedShoreDistance, landform.protectedShoreWidth].every(Number.isFinite)
    || landform.movedVertices < 1 || landform.maximumRaise <= 0
    || landform.addedVertices < 1 || landform.addedTriangles < 1 || landform.projectedAreaAdded <= 0
    || landform.minimumChangedShoreDistance <= landform.protectedShoreWidth)
    throw Error('The actual Native mainland must have dry relief beyond the protected shore faces and retain its bounded outside-only strip.');
  if (preview.foliageCoverageMips?.status !== 'applied' || preview.foliageCoverageMips.textureCount !== 1
    || preview.foliageCoverageMips.appearanceDiagnostic !== false || preview.foliageCoverageMips.extraTextureBytes !== 349524)
    throw Error('The audited Native leaf-map coverage chain must be installed in the normal world.');
  const farSurround = preview.farSurround;
  if (!farSurround || farSurround.enabled !== false || farSurround.withheld !== true
    || farSurround.mode !== 'local-bridge-only')
    throw Error('The visually unqualified Native projection must remain withheld.');
  const bridge = farSurround.localBridge;
  if (!bridge?.completeSolidBoundsRequired || bridge.extraTextureBytes !== 0
    || !Number.isFinite(bridge.triangles) || bridge.triangles < 0 || bridge.triangles > 512
    || !Number.isFinite(bridge.bufferBytes) || bridge.bufferBytes < 0 || bridge.bufferBytes > 32768
    || bridge.drawCalls < 0 || bridge.drawCalls > 3)
    throw Error('The real local bridge must remain inside its existing solid bounds and budgets.');
  const object = world.scene.getObjectByName('House Ealdholt Borrowed River Woodland');
  const metadata = object?.userData.crownfallRiverWoodland;
  if (!metadata || !Array.isArray(metadata.northShoulderOrdinals) || !Array.isArray(metadata.eastShoulderOrdinals))
    throw Error('The actual generated woodland shoulder metadata is unavailable.');
  const components = object.children.filter(child => child.isInstancedMesh).map(child => ({
    name: child.name, actors: child.count, capacity: child.instanceMatrix.count, visible: child.visible,
    trianglesPerActor: (child.geometry.index?.count ?? child.geometry.getAttribute('position').count) / 3,
  }));
  if (components.length !== 3 || !components.every(part => part.actors === components[0].actors))
    throw Error('Whole-tree component counts must stay synchronized.');
  const actors = components[0].actors;
  const activeNorth = metadata.northShoulderOrdinals.filter(index => index < actors).length;
  const activeEast = metadata.eastShoulderOrdinals.filter(index => index < actors).length;
  if (!activeNorth || !activeEast || !Number.isFinite(metadata.instanceCount) || metadata.instanceCount > 76
    || !Number.isFinite(preview.woodlandTriangles) || preview.woodlandTriangles > 40000 || preview.woodlandDrawCalls !== 3)
    throw Error('Both mainland shoulders must remain represented within the Native woodland budget.');
  const understory = world.scene.getObjectByName('House Ealdholt Woodland Understory');
  const grass = understory?.children.filter(child => child.isInstancedMesh) ?? [];
  const grassStats = preview.woodlandUnderstory;
  if (grass.length !== 1 || !grassStats || !Number.isFinite(grassStats.instances) || grassStats.instances < 1
    || grassStats.instances > 128 || !Number.isFinite(grassStats.triangles) || grassStats.triangles > 16000
    || grassStats.drawCalls !== 1 || grass[0].count < 1 || grass[0].count > grassStats.instances
    || grass[0].userData.crownfallElderbloom?.cellSize > 0)
    throw Error('The real exterior understory must remain active within its separate Native budget.');
  const activeUnderstory = { ...grassStats, activeActors: grass[0].count,
    activeTriangles: grass[0].count * (grass[0].geometry.index?.count ?? grass[0].geometry.getAttribute('position').count) / 3 };
  const regions = metadata.acceptedRegionCounts;
  if (!regions || regions.near < 1 || regions.farFringe < 1 || Object.values(regions).reduce((sum, count) => sum + count, 0) !== metadata.instanceCount)
    throw Error('Native riparian region counts must match the whole authored pool.');
  const composition = metadata.composition;
  if (composition?.version !== 'cluster-and-fringe-satellites-v2' || composition.pool !== 'complete-high'
    || composition.candidateActors !== metadata.instanceCount
    || !composition.anchorsPreserved || !composition.ordinalsScaleYawPreserved || !composition.spacingUnchanged
    || composition.moved < 1 || !composition.mainlandPreservedFromClusteredPool
    || !composition.satelliteStage || composition.satelliteStage.moved < 1
    || composition.satelliteStage.moved + composition.satelliteStage.fallback !== regions.farDeep)
    throw Error('Native authored grove grouping must preserve whole-tree slots and anchors.');
  return { modelReady: preview.modelReady, landform, composition, farSurround, acceptedRegionCounts: regions, understory: activeUnderstory, activeXR: world.renderer?.xr?.isPresenting ?? null, components,
    authoredActors: metadata.instanceCount, activeActorsPerComponent: actors,
    authoredNorth: metadata.northShoulderInstanceCount, authoredEast: metadata.eastShoulderInstanceCount,
    activeNorth, activeEast, declaredTriangles: preview.woodlandTriangles, declaredDrawCalls: preview.woodlandDrawCalls,
    scope: 'Actual loaded Native model and current quality prefix; submitted instances do not prove pixel visibility or headset performance.',
    sourceActorsUntouched: metadata.sourceActorsUntouched, borrowedGeometryAndMaterials: metadata.borrowedGeometryAndMaterials };
});
