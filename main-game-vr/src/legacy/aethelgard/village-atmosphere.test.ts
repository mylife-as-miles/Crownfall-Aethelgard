import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BoxGeometry, Color, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector3 } from '@iwsdk/core';
import { createEaldholtAtmosphere } from './village-atmosphere';
import { EALDHOLT_FAR_LAND_FIELD, type EaldholtFarProjectionPacket } from '../../../../shared/legacy/aethelgard/environment/far-surround';
import { EALDHOLT_FAR_ATMOSPHERE_FRAGMENT } from '../../../../shared/legacy/aethelgard/environment/far-surround-projection';

test('model-local clouds own one light-free draw, pause uniforms and dispose once', () => {
  const clouds = createEaldholtAtmosphere({ profile: 'quest' });
  const mesh = clouds.object.children[0] as Mesh;
  const material = mesh.material as ShaderMaterial;
  assert.equal(clouds.drawCalls, 1); assert.equal(clouds.object.parent, null);
  assert.ok(clouds.triangles <= 800); assert.ok(clouds.textureBytesWithMipsEstimate <= 350000);
  assert.deepEqual(clouds.sourceBounds, { center: [25, 0, 25], radius: 550, upperHemisphereOnly: true });
  assert.equal(material.depthWrite, false); assert.equal(material.transparent, true);
  assert.equal(mesh.castShadow, false); assert.equal(mesh.receiveShadow, false);
  assert.equal(mesh.userData.iwsdkPreviewBounds, 'exclude');
  assert.equal(clouds.object.userData.iwsdkPreviewBounds, 'exclude');
  const positions = mesh.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) assert.ok(positions.getY(i) >= 0, 'sky stays an explicit upper hemisphere');
  const time = material.uniforms.uEaldholtCloudTime;
  clouds.update(12, true); assert.equal(time.value, 12);
  clouds.update(30, false); assert.equal(time.value, 12);
  clouds.update(Number.NaN, true); assert.equal(time.value, 12);
  let disposals = 0;
  material.addEventListener('dispose', () => disposals++);
  mesh.geometry.addEventListener('dispose', () => disposals++);
  material.uniforms.uEaldholtCloudNoise.value.addEventListener('dispose', () => disposals++);
  clouds.dispose(); clouds.dispose(); assert.equal(disposals, 3);
  clouds.update(40, true); assert.equal(time.value, 12); assert.equal(clouds.object.children.length, 0);
});

test('finite miniature sky uses each eye in dome-local space across recenter, zoom and rotation', () => {
  const sky = createEaldholtAtmosphere({ profile: 'quest', radius: 1000 });
  const mesh = sky.object.children[0] as Mesh, material = mesh.material as ShaderMaterial;
  const scene = new Scene(), anchor = new Group(), pivot = new Group(), source = new Group(), player = new Group();
  const background = new Color(.08, .05, .02), environment = new Texture();
  scene.background = background; scene.environment = environment;
  scene.add(anchor, player); anchor.add(pivot); pivot.add(source); source.add(sky.object);
  source.scale.setScalar(.02); source.position.set(-.5, -.02, -.5);
  pivot.position.set(0, -.85, -3.8); player.position.set(.3, 1.55, .1);
  const camera = new PerspectiveCamera(); player.add(camera);
  const observer = material.uniforms.uEaldholtCloudObserver.value as Vector3;
  const localSkyPoint = new Vector3(300, 400, -Math.sqrt(750000));
  const observations: Vector3[] = [];
  for (const [zoom, tilt, yaw, eye] of [[1, 0, 0, -.032], [1, 0, 0, .032], [1.3, .24, .7, -.032], [.85, -.2, -1.1, .032]]) {
    anchor.position.set(1.2, .1, -.4); anchor.rotation.y = .3;
    pivot.scale.setScalar(zoom); pivot.rotation.set(tilt, yaw, 0); camera.position.x = eye;
    scene.updateMatrixWorld(true);
    material.uniformsNeedUpdate = false;
    mesh.onBeforeRender({} as never, scene, camera, mesh.geometry, material, {} as never);
    assert.equal(material.uniforms.uEaldholtCloudObserver.value, observer, 'reuse the same allocation for both eyes');
    assert.equal(material.uniformsNeedUpdate, true, 'the second eye must upload its changed observer');
    const worldEye = camera.getWorldPosition(new Vector3());
    assert.ok(mesh.localToWorld(observer.clone()).distanceTo(worldEye) < 1e-10);
    const localRay = localSkyPoint.clone().sub(observer).normalize().transformDirection(mesh.matrixWorld);
    const worldRay = mesh.localToWorld(localSkyPoint.clone()).sub(worldEye).normalize();
    assert.ok(localRay.distanceTo(worldRay) < 1e-10, 'sample the eye ray, not the dome-centre normal');
    observations.push(observer.clone());
    assert.equal(scene.background, background); assert.equal(scene.environment, environment);
  }
  assert.ok(observations[0].distanceTo(observations[1]) > 3, 'eye separation is converted to source metres');
  // XR subcameras are parentless but their renderer-owned world matrix includes
  // the player's transform. Reading the observer must not recalculate that pose.
  const xrEye = new PerspectiveCamera(); xrEye.position.set(.032, 1.6, 0); xrEye.updateMatrix();
  xrEye.matrixWorld.copy(player.matrixWorld).multiply(xrEye.matrix);
  const eyeWorld = xrEye.matrixWorld.clone();
  mesh.onBeforeRender({} as never, scene, xrEye, mesh.geometry, material, {} as never);
  assert.deepEqual(xrEye.matrixWorld.elements, eyeWorld.elements, 'sky rendering must not mutate the XR eye matrix');
  assert.ok(mesh.localToWorld(observer.clone()).distanceTo(new Vector3().setFromMatrixPosition(eyeWorld)) < 1e-10);
  assert.equal(sky.sourceBounds.radius, 1000); assert.equal(sky.drawCalls, 1);
  sky.dispose(); assert.equal(source.children.length, 0);
  assert.equal(scene.background, background); assert.equal(scene.environment, environment); environment.dispose();
});

test('non-solid full-sphere projection uses each renderer eye and full source inverse without growing solid bounds', () => {
  const packet: EaldholtFarProjectionPacket = { geography: { version: 1, axes: 'source:+X-east/-Z-north', landField: EALDHOLT_FAR_LAND_FIELD,
    coastSamples: new Float32Array([-100, -60, 100, -60]), channelSamples: new Float32Array([0, -8, 8, 1, 100, -8, 8, 1]),
    seaLevel: 1, sourceEnvelope: { minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, riverJoinX: 100, riverFarX: 10000 }, localBounds: { min: [-100, 0, -100], max: [200, 20, 200] } };
  const scene = new Scene(), anchor = new Group(), pivot = new Group(), source = new Group();
  scene.add(anchor); anchor.add(pivot); pivot.add(source); source.scale.setScalar(.02); source.position.set(-.5, -.02, -.5); pivot.position.set(0, -.85, -3.8);
  const solidGeometry = new BoxGeometry(10, 10, 10), solidMaterial = new MeshBasicMaterial(), solid = new Mesh(solidGeometry, solidMaterial); source.add(solid);
  const terrainGeometry = new PlaneGeometry(300, 300).rotateX(-Math.PI / 2).translate(50, 5, 50), terrain = new Mesh(terrainGeometry, solidMaterial); terrain.name = 'LandscapeComponent_0'; source.add(terrain);
  const grass = new Texture(), environment = new Texture(), background = new Color(.08, .05, .02); scene.environment = environment; scene.background = background;
  const grassState = [grass.version, grass.source.version, grass.wrapS, grass.colorSpace]; let borrowedDisposals = 0; grass.addEventListener('dispose', () => borrowedDisposals++);
  const sky = createEaldholtAtmosphere({ profile: 'quest', radius: 1000, farProjection: { source, packet, grassMap: grass, grassTileMetres: 1.4, grassSourceAssetId: 'Grass001' } });
  sky.object.scale.setScalar(.02); anchor.add(sky.object); scene.updateMatrixWorld(true);
  const mesh = sky.object.children[0] as Mesh, material = mesh.material as ShaderMaterial;
  assert.equal(material.fragmentShader, EALDHOLT_FAR_ATMOSPHERE_FRAGMENT); assert.equal(sky.triangles, 720); assert.equal(sky.drawCalls, 1);
  assert.equal(sky.sourceBounds.upperHemisphereOnly, false); assert.equal(sky.farProjection?.nonSolid, true); assert.equal(sky.farProjection?.textureBytesAdded, 0);
  assert.equal(sky.farProjection?.grassTileMetres, 1.4); assert.equal(sky.farProjection?.grassScaleAssumed, false);
  assert.equal(material.uniforms.uEaldholtFarGrass.value, grass); assert.equal(material.depthTest, true); assert.equal(material.depthWrite, false); assert.equal(mesh.renderOrder, -10);
  const intersections: never[] = []; mesh.raycast({} as never, intersections); assert.equal(intersections.length, 0);
  const positions = mesh.geometry.getAttribute('position'); assert.ok(Array.from({ length: positions.count }, (_, i) => positions.getY(i)).some(y => y < -900));
  const observer = material.uniforms.uEaldholtCloudObserver.value as Vector3, transform = material.uniforms.uEaldholtDomeToSource.value as Matrix4;
  const observerSamples: Vector3[] = [], sourceRays: Vector3[] = [], localPoint = new Vector3(250, -300, -800);
  for (const [zoom, tilt, yaw, eye] of [[1, .5, 0, -.032], [1, .5, 0, .032], [1.3, .68, 1.1, -.032], [.85, .32, -1.3, .032]]) {
    pivot.scale.setScalar(zoom); pivot.rotation.set(tilt, yaw, 0); scene.updateMatrixWorld(true);
    const camera = new PerspectiveCamera(); camera.position.set(eye, 1.6, 0); camera.updateMatrix(); camera.matrixWorld.copy(camera.matrix); camera.matrixWorld.elements[12] += .3;
    assert.deepEqual(material.uniforms.uEaldholtFarSourceSun.value, [65, 109, 50], 'source sun stays fixed while the miniature orbits');
    const eyeWorld = camera.matrixWorld.clone(), solidsBefore = new Box3().setFromObject(source), sourceInverse = source.matrixWorld.clone().invert();
    material.uniformsNeedUpdate = false; mesh.onBeforeRender({} as never, scene, camera, mesh.geometry, material, {} as never);
    assert.equal(material.uniformsNeedUpdate, true); assert.equal(material.uniforms.uEaldholtDomeToSource.value, transform); assert.equal(material.uniforms.uEaldholtCloudObserver.value, observer);
    assert.deepEqual(camera.matrixWorld.elements, eyeWorld.elements, 'never recompute a renderer-owned XR eye');
    const expectedOrigin = new Vector3().setFromMatrixPosition(eyeWorld).applyMatrix4(sourceInverse);
    assert.ok(observer.clone().applyMatrix4(transform).distanceTo(expectedOrigin) < 1e-9);
    const sourceRay = localPoint.clone().applyMatrix4(transform).sub(expectedOrigin).normalize();
    const expectedRay = localPoint.clone().applyMatrix4(mesh.matrixWorld).sub(new Vector3().setFromMatrixPosition(eyeWorld)).transformDirection(sourceInverse);
    assert.ok(sourceRay.distanceTo(expectedRay) < 1e-10); sourceRays.push(sourceRay); observerSamples.push(observer.clone());
    const solidsAfter = new Box3().setFromObject(source); assert.ok(solidsBefore.min.equals(solidsAfter.min) && solidsBefore.max.equals(solidsAfter.max));
  }
  assert.ok(observerSamples[0].distanceTo(observerSamples[1]) > 3); assert.ok(observerSamples[0].distanceTo(observerSamples[2]) < 1e-10, 'cloud frame ignores miniature pitch/yaw/zoom');
  assert.ok(sourceRays[0].distanceTo(sourceRays[2]) > .1, 'geography follows the complete miniature frame');
  let ownedDisposals = 0; for (const resource of [mesh.geometry, material, material.uniforms.uEaldholtCloudNoise.value]) resource.addEventListener('dispose', () => ownedDisposals++);
  sky.dispose(); sky.dispose(); assert.equal(ownedDisposals, 3); assert.equal(borrowedDisposals, 0); assert.deepEqual([grass.version, grass.source.version, grass.wrapS, grass.colorSpace], grassState);
  assert.equal(scene.background, background); assert.equal(scene.environment, environment); assert.equal(source.children.length, 2);
  terrainGeometry.dispose(); solidGeometry.dispose(); solidMaterial.dispose(); grass.dispose(); environment.dispose();
});
