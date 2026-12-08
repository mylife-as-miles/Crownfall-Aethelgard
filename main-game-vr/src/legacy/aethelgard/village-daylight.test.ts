import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3, type Entity, type World } from '@iwsdk/core';
import { EALDHOLT_VILLAGE_DAYLIGHT } from '../../../../shared/legacy/aethelgard/environment/daylight';
import { captureEntityOwner } from '../entity-owner';
import { EaldholtModelOwner } from './preview-model-owner';
import { createEaldholtVillageDaylight, placeEaldholtVillageDaylight } from './village-daylight';

test('source-space light target/offset inherit model scale, focus, rotation and zoom exactly once',()=>{
  const anchor=new Group(),pivot=new Group(),model=new Group();anchor.add(pivot);pivot.add(model);
  model.scale.setScalar(.02);model.position.set(-.5,-.02,-.5);
  const daylight=createEaldholtVillageDaylight();model.add(daylight.object);
  for(const [pitch,yaw,zoom]of [[0,0,1],[.5,-.8,1.2],[.68,Math.PI,1.3]]){
    pivot.rotation.set(pitch,yaw,0);pivot.scale.setScalar(zoom);pivot.position.set(0,.4,-3.8);anchor.updateMatrixWorld(true);
    const target=new Vector3(...EALDHOLT_VILLAGE_DAYLIGHT.sourceTarget).applyMatrix4(model.matrixWorld);
    const position=new Vector3(...EALDHOLT_VILLAGE_DAYLIGHT.sourceTarget).add(new Vector3(...EALDHOLT_VILLAGE_DAYLIGHT.sunOffset)).applyMatrix4(model.matrixWorld);
    assert.ok(daylight.sun.target.getWorldPosition(new Vector3()).distanceTo(target)<1e-12);
    assert.ok(daylight.sun.getWorldPosition(new Vector3()).distanceTo(position)<1e-12);
    assert.ok(Math.abs(position.distanceTo(target)-new Vector3(...EALDHOLT_VILLAGE_DAYLIGHT.sunOffset).length()*.02*zoom)<1e-12);
    assert.deepEqual(daylight.object.scale.toArray(),[1,1,1]);
  }
  daylight.dispose();
});

test('rig adds no geometry or solid bounds and respects every ancestor visibility without touching borrowed resources',()=>{
  const anchor=new Group(),model=new Group(),geometry=new BoxGeometry(1,1,1),material=new MeshStandardMaterial();
  model.add(new Mesh(geometry,material));anchor.add(model);
  const before=new Box3().setFromObject(model),daylight=createEaldholtVillageDaylight();
  assert.equal(new Box3().setFromObject(daylight.object).isEmpty(),true);
  model.add(daylight.object);assert.ok(new Box3().setFromObject(model).equals(before));
  assert.equal(daylight.sun.intensity,EALDHOLT_VILLAGE_DAYLIGHT.sunIntensity);assert.equal(daylight.sun.castShadow,false);
  assert.equal(daylight.diagnostics.additionalHemisphere,false);assert.equal(daylight.diagnostics.activeVisibility,true);
  anchor.visible=false;assert.equal(daylight.diagnostics.activeVisibility,false);
  anchor.visible=true;model.visible=false;assert.equal(daylight.diagnostics.activeVisibility,false);
  model.visible=true;assert.equal(daylight.diagnostics.activeVisibility,true);
  let disposals=0;geometry.addEventListener('dispose',()=>disposals++);material.addEventListener('dispose',()=>disposals++);
  daylight.dispose();daylight.dispose();assert.equal(disposals,0);assert.equal(daylight.diagnostics.activeVisibility,false);
  assert.equal(daylight.object.parent,null);assert.equal(daylight.object.children.length,0);
  geometry.dispose();material.dispose();
});

function fakeWorld(model: Group) {
  let disposed=0,created=0;
  const modelEntity={active:true,generation:1,object3D:model,dispose(){throw Error('Borrowed parent must survive.');}};
  const children:Array<{active:boolean;generation:number;object3D:Object3D;dispose():void}>=[];
  const world={createTransformEntity(object:Object3D,options:{parent:Entity}){
    created++;options.parent.object3D!.add(object);
    const entity={active:true,generation:1,object3D:object,dispose(){disposed++;entity.active=false;object.removeFromParent();}};
    children.push(entity);return entity as unknown as Entity;
  }} as unknown as Pick<World,'createTransformEntity'>;
  return{world,owner:captureEntityOwner(modelEntity as unknown as Entity),children,disposed:()=>disposed,created:()=>created};
}

test('staged entity ownership rolls light back on later failure and disposes only the owned child once',()=>{
  const model=new Group(),f=fakeWorld(model),stage=new EaldholtModelOwner<ReturnType<typeof createEaldholtVillageDaylight>>();
  let light:ReturnType<typeof createEaldholtVillageDaylight>|null=null;
  assert.throws(()=>stage.create(own=>{light=placeEaldholtVillageDaylight(f.world,f.owner,own);throw Error('Later setup failed.');}),/Later setup failed/);
  assert.equal(f.disposed(),1);assert.equal(model.children.length,0);assert.equal(light!.disposed,true);
  const committed=stage.create(own=>placeEaldholtVillageDaylight(f.world,f.owner,own));
  assert.equal(committed.object.parent,model);stage.dispose();stage.dispose();assert.equal(f.disposed(),2);assert.equal(committed.disposed,true);
});

test('cancelled registration cannot attach and recycled entity handles cannot dispose a foreign replacement',()=>{
  const f=fakeWorld(new Group());
  assert.throws(()=>placeEaldholtVillageDaylight(f.world,f.owner,release=>release()),/cancelled/);assert.equal(f.created(),0);
  const releases:Array<()=>void>=[],light=placeEaldholtVillageDaylight(f.world,f.owner,release=>releases.push(release));
  f.children[0].generation++;const foreign=new Group();f.children[0].object3D=foreign;
  while(releases.length)releases.pop()!();assert.equal(f.disposed(),0);assert.equal(light.disposed,true);assert.equal(f.children[0].object3D,foreign);
});
