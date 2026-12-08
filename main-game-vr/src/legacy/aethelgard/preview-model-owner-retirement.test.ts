import test from'node:test';import assert from'node:assert/strict';
import{BoxGeometry,Group,InstancedMesh,Matrix4,MeshStandardMaterial}from'@iwsdk/core';
import{EaldholtModelOwner}from'./preview-model-owner';import{createBuildingDamageVisuals,type BuildingDamageVisuals}from'./building-damage';
import{createWorldPreparationQueue}from'../../../../shared/legacy/aethelgard/environment/world-preparation-queue';
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
function deferred(){let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r;});return{promise,resolve};}

test('captured producer settlement includes late cancellation cleanup while default release stays synchronous and reversed',async()=>{
 const owner=new EaldholtModelOwner<string>(),gate=deferred(),events:string[]=[];
 let captured!:Promise<void>;const pending=owner.createAsync(async own=>{captured=owner.whenSettled;own(()=>events.push('first'));own(()=>events.push('second'));await gate.promise;own(()=>events.push('late'));return'never published';});
 assert.equal(captured,owner.whenSettled);let settled=false;void captured.then(()=>{settled=true;});owner.dispose();assert.deepEqual(events,['second','first']);await tick();assert.equal(settled,false);assert.equal(owner.ready,false);
 gate.resolve();await assert.rejects(pending,{name:'AbortError'});await captured;assert.equal(settled,true);assert.deepEqual(events,['second','first','late']);
});

test('a captured earlier generation is not retargeted to a retry or made ready by its completion',async()=>{
 const owner=new EaldholtModelOwner<number>(),a=deferred(),b=deferred();let old!:Promise<void>;
 const first=owner.createAsync(async()=>{old=owner.whenSettled;await a.promise;return 1;});const rejected=assert.rejects(first,{name:'AbortError'});owner.dispose();
 const second=owner.createAsync(async()=>{await b.promise;return 2;}),current=owner.whenSettled;assert.notEqual(current,old);let firstSettled=false,currentSettled=false;void old.then(()=>{firstSettled=true;});void current.then(()=>{currentSettled=true;});
 b.resolve();assert.equal(await second,2);await current;assert.equal(currentSettled,true);assert.equal(firstSettled,false);a.resolve();await rejected;await old;assert.equal(firstSettled,true);assert.equal(owner.value,2);owner.dispose();
});

test('sync construction and failure preserve original LIFO/default semantics and resolve their own settlement',async()=>{
 const owner=new EaldholtModelOwner<number>(),events:number[]=[];assert.equal(owner.create(own=>{own(()=>events.push(1));own(()=>events.push(2));return 4;}),4);await owner.whenSettled;owner.dispose();assert.deepEqual(events,[2,1]);
 assert.throws(()=>owner.create(own=>{own(()=>events.push(3));throw Error('setup failed');}),/setup failed/);await owner.whenSettled;assert.deepEqual(events,[2,1,3]);assert.equal(owner.failed,true);
});

test('Native source instance release follows full producer/late restore, real queue drain and a fresh GPU terminal gate',async()=>{
 const owner=new EaldholtModelOwner<void>(),producer=deferred(),upload=deferred(),gpu=deferred(),events:string[]=[],root=new Group(),geometry=new BoxGeometry(4,2,.2),roofGeometry=new BoxGeometry(4.4,.4,3.4),material=new MeshStandardMaterial(),nodes:InstancedMesh[]=[];
 for(const[name,g,y,z]of[['S_Medieval_Modular_Door_fixture',geometry,1,0],['S_Medieval_Modular_Wall_fixture',geometry,1,3],['Wall_400x200_cell_fixture',roofGeometry,2.2,1.5]]as const){const m=new InstancedMesh(g,material,1);m.name=name;m.setMatrixAt(0,new Matrix4().makeTranslation(0,y,z));root.add(m);nodes.push(m);m.addEventListener('dispose',()=>events.push('instance-release'));}
 const queue=createWorldPreparationQueue(()=>{},8);const job=queue.enqueue({bytes:0,signal:new AbortController().signal,priority:()=>0,work:async()=>{await upload.promise;events.push('upload-settled');}});queue.step();
 let damage!:BuildingDamageVisuals,sourceRetired:Promise<void>=Promise.resolve();const pending=owner.createAsync(async own=>{
  const settled=owner.whenSettled;
  own(()=>{const capturedDamage=damage;capturedDamage.dispose();sourceRetired=capturedDamage.whenRetired.then(()=>{if(capturedDamage.stats.retirement==='retired'){assert.equal(nodes[0].geometry,geometry);for(const m of nodes)m.dispose();}});});
  own(()=>events.push('detach-without-resource-disposal'));
  damage=createBuildingDamageVisuals({sourceRoot:root,sourceSha256:'3'.repeat(64),profile:'quest',retirementFence:async()=>{await settled;events.push('producer-settled');await queue.whenIdle();events.push('gpu-fence-submitted');await gpu.promise;events.push('gpu-fence-completed');}});
  own(()=>damage.dispose());await producer.promise;
  const prior=nodes[0].material,later=(prior as MeshStandardMaterial).clone();nodes[0].material=later;own(()=>{nodes[0].material=prior;later.dispose();events.push('late-material-restored');});
 });
 const rejected=assert.rejects(pending,{name:'AbortError'});owner.dispose();assert.deepEqual(events,['detach-without-resource-disposal']);await tick();assert.ok(!events.includes('producer-settled'));assert.ok(!events.includes('instance-release'));
 producer.resolve();await rejected;await tick();assert.ok(events.indexOf('late-material-restored')<events.indexOf('producer-settled'));assert.ok(!events.includes('gpu-fence-submitted'));
 upload.resolve();await job;await tick();assert.ok(events.includes('gpu-fence-submitted'));assert.ok(!events.includes('instance-release'));
 gpu.resolve();await sourceRetired;assert.equal(events.filter(e=>e==='instance-release').length,3);assert.ok(events.indexOf('gpu-fence-completed')<events.indexOf('instance-release'));assert.equal(damage.stats.retirement,'retired');queue.dispose();geometry.dispose();roofGeometry.dispose();material.dispose();
});
