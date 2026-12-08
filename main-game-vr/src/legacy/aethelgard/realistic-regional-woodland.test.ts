import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferAttribute,BufferGeometry,DataTexture,DoubleSide,Group,InstancedMesh,Matrix4,MeshStandardMaterial,PerspectiveCamera,Scene,type WebGLRenderer} from '@iwsdk/core';
import {borrowForest01TreeSource,borrowRealisticTreeSource,normalizeRealisticTreeSource,REALISTIC_FOREST01_FAMILY,REALISTIC_TREE_FAMILY,REALISTIC_TREE_SOURCES} from './realistic-tree-source';
import {createRealisticRegionalWoodland,scopeRealisticTreeResources} from './realistic-regional-woodland';
import type {VegetationPrototypeResources,createVegetationPrototypeResources} from './vegetation-prototype';
import type {VegetationPreparationWorker} from './vegetation-worker';
import type {RegionalWorldLayout} from '../../../../shared/legacy/aethelgard/environment/regional-world-layout';
import {REALISTIC_TREE_COHORT_VERSION} from '../../../../shared/legacy/aethelgard/environment/realistic-tree-cohort';
import {REALISTIC_TREE_WALKING_VERSION} from '../../../../shared/legacy/aethelgard/environment/realistic-tree-walking';
import type {WorldPreparationQueue} from '../../../../shared/legacy/aethelgard/environment/world-preparation-queue';

// CPU contract fixtures, never a generated or captured village/demo.
function fixture(forest=false){const map=new DataTexture(),root=new Group(),family=new Group();family.name=forest?REALISTIC_FOREST01_FAMILY+'_cell_0_0':REALISTIC_TREE_FAMILY+'_ExteriorPrototype';family.userData.crownfallElderbloom={kind:'tree'};root.add(family);
 const components=(forest?[3941,3999,50471]:[1393,145,8345]).map((triangles,part)=>{
  const foliage=part===2,height=forest?20.9:11,geometry=new BufferGeometry(),points=foliage?[-3,2,-3,3,2,-3,0,height,3]:[-.2,0,-.2,.2,0,-.2,0,0,.2,0,part===0?height*.9:height*.4,0];
  geometry.setAttribute('position',new BufferAttribute(Float32Array.from(points),3));const count=geometry.getAttribute('position').count;
  for(const[name,size]of[['normal',3],['tangent',4],['uv',2],['uv1',2],['uv2',2]]as const)geometry.setAttribute(name,new BufferAttribute(new Float32Array(count*size),size));
  geometry.setIndex(new BufferAttribute(Uint32Array.from({length:triangles*3},(_,i)=>i%count),1));const material=new MeshStandardMaterial({side:foliage?DoubleSide:0,map,normalMap:map,aoMap:map,roughnessMap:map,alphaTest:.3333}),source=new InstancedMesh(geometry,material,2);
  source.setMatrixAt(0,new Matrix4().makeTranslation(40,2,50));source.setMatrixAt(1,new Matrix4().makeTranslation(-20,1,-30));family.add(source);return{source,frame:new Matrix4()};
 });root.updateMatrixWorld(true);const borrowed=forest?borrowForest01TreeSource(root,REALISTIC_TREE_SOURCES.desktop):borrowRealisticTreeSource({borrowedPrototype:{name:family.name,components}},REALISTIC_TREE_SOURCES.desktop);assert.ok(borrowed);const source=normalizeRealisticTreeSource(borrowed);assert.ok(source);
 return{root,family,components,source,map,dispose(){components.forEach(({source})=>{source.dispose();source.geometry.dispose();source.material.dispose();});map.dispose();}};
}
const tick=async()=>{for(let i=0;i<120;i++)await Promise.resolve();};

test('Forest01 borrows all original primitives in validated canonical frames and fails closed for incomplete, divergent or Native sources',()=>{
 const f=fixture(true),before=f.components.map(p=>({geometry:p.source.geometry,material:p.source.material,matrix:Array.from(p.source.instanceMatrix.array)}));
 try{assert.equal(f.source.triangles,58411);assert.equal(f.source.variant,1);assert.equal(f.source.family,REALISTIC_FOREST01_FAMILY);assert.equal(f.source.parts.length,3);assert.ok(f.source.parts.every(p=>p.frame.equals(new Matrix4())));
  assert.equal(borrowForest01TreeSource(f.root,REALISTIC_TREE_SOURCES.quest),null,'the Quest asset is not a Desktop Forest01 transplant');
  for(let i=0;i<3;i++){assert.equal(f.source.parts[i].geometry,before[i].geometry);assert.equal(f.source.parts[i].material,before[i].material);assert.deepEqual(Array.from(f.components[i].source.instanceMatrix.array),before[i].matrix);}
  f.components[1].source.setMatrixAt(1,new Matrix4().makeTranslation(-19,1,-30));assert.equal(borrowForest01TreeSource(f.root,REALISTIC_TREE_SOURCES.desktop),null,'all actor component rows, not just actor zero, must agree');f.components[1].source.setMatrixAt(1,new Matrix4().makeTranslation(-20,1,-30));
  f.components[2].source.removeFromParent();assert.equal(borrowForest01TreeSource(f.root,REALISTIC_TREE_SOURCES.desktop),null);
 }finally{f.dispose();}
});

test('a shared resource scope retains ready and pending leases until compiler completion and a world GPU fence, including failed preparation',async()=>{
 let ready!:()=>void,finish!:()=>void,releases=0;const preparation=new Promise<void>(resolve=>{ready=resolve;}),fence=new Promise<void>(resolve=>{finish=resolve;});
 const base={stats:{},compile:()=>({ready:preparation,release(){releases++;}}),atlas:()=>({ready:Promise.reject(Error('Failed capture.')),release(){releases++;}})}as unknown as VegetationPrototypeResources;
 const scope=scopeRealisticTreeResources(base,()=>fence),a=scope.resources.compile('key',[],new PerspectiveCamera(),new Scene()),b=scope.resources.atlas([],64,8);a.release();a.release();b.release();scope.resources.dispose();await tick();assert.equal(releases,0);ready();await tick();assert.equal(releases,0);finish();await scope.disposed;assert.equal(releases,2);
});

test('Forest01 and PP3 share one16MiB pool and weighted pending/live/retiring detail allowance with separate same-source captures',async()=>{
 const p=fixture(),f=fixture(true),placements=Float32Array.from([...Array.from({length:12},(_,i)=>[10+i*.5,-.08,0,.3+i*.01,1,2]).flat(),...[12,-.08,0,.3,1,1,14,-.08,0,.3,1,1]]),before=placements.slice();
 const cohort=(ids:number[]):NonNullable<RegionalWorldLayout['realisticTrees']>=>({version:REALISTIC_TREE_COHORT_VERSION,walkingGuardVersion:REALISTIC_TREE_WALKING_VERSION,sourceSha256:p.source.sourceSha256,ids:Uint32Array.from(ids),examined:ids.length,rejectedRoot:0});
 const layout:RegionalWorldLayout={version:'same-source-test',treeCount:14,shrubCount:0,placements,rocks:new Float32Array(),cells:[],landmarks:[],attempts:0,rejected:{},species:[],realisticTrees:cohort(Array.from({length:12},(_,i)=>i)),realisticForest01Trees:cohort([12,13])};
 let finish!:()=>void;const idle=new Promise<void>(resolve=>{finish=resolve;}),queue={whenIdle:()=>idle}as unknown as WorldPreparationQueue;
 const maps=[new DataTexture(),new DataTexture()]as const,materials=new Map<string,MeshStandardMaterial>(),captures:{parts:unknown;views:8|16}[]=[],compileKeys:string[]=[];let calls=0,maximum=0,identity:unknown,resolveIdentity:Parameters<typeof createVegetationPrototypeResources>[5],poolDisposed=0,disposedArt=0;
 for(const source of[p.source,f.source])for(const part of source.parts){part.geometry.addEventListener('dispose',()=>disposedArt++);part.material.addEventListener('dispose',()=>disposedArt++);}
 const resources={stats:{},material:(key:string,build:()=>MeshStandardMaterial)=>{if(!materials.has(key))materials.set(key,build());return{ready:Promise.resolve({material:materials.get(key)!}),release(){}};},
  geometry:(part:typeof p.source.parts[number])=>({ready:Promise.resolve({geometry:part.geometry,triangles:part.geometry.index!.count/3,sourceTriangles:part.geometry.index!.count/3,error:0}),release(){}}),
  atlas:(parts:unknown,_tile:unknown,views:8|16)=>{captures.push({parts,views});return{ready:Promise.resolve({bytes:1,maps,record:{views,columns:4,rows:views/4,tileSize:64,centre:[0,5.5,0],extent:[7,11],mips:[{width:256,height:64*views/4}],coverage:Array(views).fill(.5)}}),release(){}};},
  compile:(key:string)=>{compileKeys.push(key);return{ready:Promise.resolve({}),release(){}};},trim(){},dispose(){poolDisposed++;}}as unknown as VegetationPrototypeResources;
 const factory=((_r,_q,_w,bytes,persistent,resolver)=>{calls++;maximum=bytes;identity=persistent;resolveIdentity=resolver;return resources;})as typeof createVegetationPrototypeResources;
 const root=new Group(),camera=new PerspectiveCamera(60,1,.1,2000);camera.position.set(0,3,10);camera.updateMatrixWorld();const owner=createRealisticRegionalWoodland({source:p.source,forest01Source:f.source,sourceRoot:root,renderer:{}as WebGLRenderer,scene:new Scene(),camera,queue,worker:{}as VegetationPreparationWorker,signal:new AbortController().signal,retirementFence:()=>idle,changed(){}},factory);root.add(owner.object);
 try{await owner.prepare(layout);assert.equal(calls,1);assert.equal(maximum,16*1024**2);assert.equal(owner.owns(0),true);assert.equal(owner.owns(12),true);assert.equal(owner.stats.eligible,14);
  assert.deepEqual(identity,{worldRegion:REALISTIC_TREE_COHORT_VERSION+':'+p.source.family,sourceSha256:p.source.sourceSha256,backend:'three-r185-webgl2-complete-tree-v1'});assert.equal(resolveIdentity!(p.source.parts),undefined);assert.throws(()=>resolveIdentity!([f.source.parts[0],f.source.parts[0],f.source.parts[2]]),/Unqualified capture source/);assert.deepEqual(resolveIdentity!(f.source.parts),{worldRegion:REALISTIC_TREE_COHORT_VERSION+':'+f.source.family,sourceSha256:f.source.sourceSha256,backend:'three-r185-webgl2-complete-tree-v1'});
  assert.ok(compileKeys.includes('complete-alder-global-captures-v1'));assert.ok(compileKeys.includes('complete-alder-global-captures-v1:'+f.source.family));
  const pp3Visible=new Set(Array.from({length:12},(_,i)=>i));for(let i=0;i<14;i++){owner.update(camera,i*250,'low',false,pp3Visible);await tick();}assert.equal(owner.stats.budget.chargedSourceTriangles,79064);assert.equal(owner.stats.pp3.detailed,8);
  const allVisible=new Set([...pp3Visible,12,13]);for(let i=14;i<18;i++){owner.update(camera,i*250,'low',false,allVisible);await tick();}assert.equal(owner.stats.budget.chargedSourceTriangles,79064);assert.equal(owner.stats.budget.retiring,6);assert.equal(owner.stats.forest01!.detailed,0,'no heavy source slips into space still owned by retiring PP3 models');
  finish();await tick();for(let i=18;i<26;i++){owner.update(camera,i*250,'low',false,allVisible);await tick();assert.ok(owner.stats.budget.chargedSourceTriangles<=79064);}assert.equal(owner.stats.budget.chargedSourceTriangles,78177);assert.equal(owner.stats.forest01!.detailed,1);assert.equal(owner.stats.pp3.detailed,2);assert.ok(captures.some(c=>c.views===16&&(c.parts as typeof f.source.parts).every(part=>f.source.parts.some(original=>part.geometry===original.geometry&&part.material===original.material))));assert.deepEqual(placements,before);assert.equal(disposedArt,0);
  owner.dispose();await tick();assert.equal(owner.stats.budget.chargedSourceTriangles,0);assert.equal(poolDisposed,1);assert.equal(disposedArt,0);
 }finally{finish();owner.dispose();await tick();materials.forEach(m=>m.dispose());maps.forEach(m=>m.dispose());p.dispose();f.dispose();}
});

test('failed or stale Forest01 proof retains its original source while PP3 remains ready, and Native ignores the Desktop-only family',async()=>{
 for(const mode of ['failed-capture','missing-proof','combined-cohort-over-cap','native']as const){
  const p=fixture(),f=fixture(true),rows=mode==='combined-cohort-over-cap'?129:2,placements=Float32Array.from(Array.from({length:rows},(_,id)=>[10+id,-.08,0,0,1,id?1:2]).flat());
  const cohort=(ids:number[]):NonNullable<RegionalWorldLayout['realisticTrees']>=>({version:REALISTIC_TREE_COHORT_VERSION,walkingGuardVersion:REALISTIC_TREE_WALKING_VERSION,sourceSha256:p.source.sourceSha256,ids:Uint32Array.from(ids),examined:ids.length,rejectedRoot:0});
  const forestCohort=cohort(Array.from({length:rows-1},(_,id)=>id+1));if(mode==='missing-proof')delete (forestCohort as {walkingGuardVersion?:string}).walkingGuardVersion;
  const layout:RegionalWorldLayout={version:'source-failure-test',treeCount:rows,shrubCount:0,placements,rocks:new Float32Array(),cells:[],landmarks:[],attempts:0,rejected:{},species:[],realisticTrees:cohort([0]),realisticForest01Trees:forestCohort};
  const queue={whenIdle:()=>Promise.resolve()}as unknown as WorldPreparationQueue,maps=[new DataTexture(),new DataTexture()]as const;let forestCaptures=0,pp3Captures=0,maximum=0,calls=0;
  const resources={stats:{},atlas:(parts:typeof p.source.parts,_tile:unknown,views:8|16)=>{const forest=parts.some(part=>f.source.parts.some(s=>s.geometry===part.geometry));if(forest)forestCaptures++;else pp3Captures++;return{ready:forest&&mode==='failed-capture'?Promise.reject(Error('Forest01 capture unavailable.')):Promise.resolve({bytes:1,maps,record:{views,columns:4,rows:views/4,tileSize:64,centre:[0,5.5,0],extent:[7,11],mips:[{width:256,height:64*views/4}],coverage:Array(views).fill(.5)}}),release(){}};},compile:()=>({ready:Promise.resolve({}),release(){}}),dispose(){}}as unknown as VegetationPrototypeResources;
  const factory=((_r,_q,_w,bytes)=>{calls++;maximum=bytes;return resources;})as typeof createVegetationPrototypeResources;
  const owner=createRealisticRegionalWoodland({source:p.source,forest01Source:f.source,sourceRoot:new Group(),renderer:{}as WebGLRenderer,scene:new Scene(),camera:new PerspectiveCamera(),queue,worker:{}as VegetationPreparationWorker,signal:new AbortController().signal,native:mode==='native',retirementFence:()=>queue.whenIdle(),changed(){}},factory);
  try{await owner.prepare(layout);assert.equal(calls,1);assert.equal(maximum,(mode==='native'?8:16)*1024**2);assert.equal(owner.owns(0),true);assert.equal(owner.owns(1),false);assert.equal(owner.stats.budget.chargedSourceTriangles,0);assert.equal(pp3Captures,2);assert.equal(forestCaptures,mode==='failed-capture'?1:0);if(mode==='native')assert.equal(owner.stats.forest01,null);else assert.equal(owner.stats.forest01!.status,'fallback');
  }finally{owner.dispose();await tick();maps.forEach(m=>m.dispose());p.dispose();f.dispose();}
 }
});
