import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Euler, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Scene, Texture } from '@iwsdk/core';
import { applyEaldholtNeutralFill } from './neutral-fill.js';
import { EALDHOLT_NEUTRAL_FILL_CACHE_KEY } from '../../../../shared/legacy/aethelgard/environment/neutral-fill';

test('neutral IBL clones own materials only while preserving PBR maps, hooks, cache semantics and array restoration',()=>{
  const root=new Group(),geometry=new BoxGeometry(),map=new Texture(),normal=new Texture(),env=new Texture(),worldEnv=new Texture();
  const source=new MeshPhysicalMaterial({map,normalMap:normal,envMap:env,envMapIntensity:.16,ior:1.333,clearcoat:.3,metalness:.1,roughness:.24});
  source.envMapRotation.set(.12,.31,-.08,'ZYX');const rotation=source.envMapRotation.toArray();
  let compileThis:unknown,renderThis:unknown;
  source.onBeforeCompile=function sourceHook(shader){compileThis=this;shader.fragmentShader+='\n// previous ripple/ground hook';};
  source.onBeforeRender=function(){renderThis=this;};const priorKey=source.customProgramCacheKey();
  const basic=new MeshBasicMaterial(),array=[source,basic],a=new Mesh(geometry,source),b=new Mesh(geometry,array);root.add(a,b);
  let borrowed=0;for(const resource of [map,normal,env,worldEnv,geometry,source,basic])resource.addEventListener('dispose',()=>borrowed++);
  const look=applyEaldholtNeutralFill(root,worldEnv,new Euler(.7,-.4,.2)),clone=a.material;
  assert.equal(look.materialCount,1);assert.equal(look.extraDrawCalls,0);assert.equal(look.extraTextureBytes,0);assert.ok(clone instanceof MeshPhysicalMaterial);assert.notEqual(clone,source);
  assert.equal(look.boundEnvironmentMaterialCount,0);assert.equal(look.boundEnvironmentIntensity,null);assert.deepEqual(clone.envMapRotation.toArray(),rotation);
  assert.equal(clone.map,map);assert.equal(clone.normalMap,normal);assert.equal(clone.envMap,env);assert.equal(clone.envMapIntensity,.16);assert.equal(clone.ior,1.333);assert.equal(clone.clearcoat,.3);assert.equal(clone.metalness,.1);assert.equal(clone.roughness,.24);
  assert.equal(b.material[0],clone);assert.equal(b.material[1],basic);assert.equal(clone.customProgramCacheKey(),priorKey+EALDHOLT_NEUTRAL_FILL_CACHE_KEY);
  const shader={uniforms:{},fragmentShader:'#include <common>\n#include <lights_fragment_maps>'};clone.onBeforeCompile(shader as never,null as never);clone.onBeforeRender(null as never,null as never,null as never,geometry,a,null as never);
  assert.equal(compileThis,clone);assert.equal(renderThis,clone);assert.match(shader.fragmentShader,/previous ripple\/ground hook/);assert.match(shader.fragmentShader,/CROWNFALL_IBL_NEUTRAL_FILL/);
  let disposed=0;clone.addEventListener('dispose',()=>disposed++);look.dispose();look.dispose();assert.equal(disposed,1);assert.equal(borrowed,0);assert.equal(a.material,source);assert.equal(b.material,array);
  source.dispose();basic.dispose();geometry.dispose();for(const texture of [map,normal,env,worldEnv])texture.dispose();
});
test('implicit solid clones borrow full-gain world IBL with world rotation and leave shared resources intact',()=>{
  const root=new Group(),geometry=new BoxGeometry(),map=new Texture(),normal=new Texture(),environment=new Texture(),scene=new Scene();
  scene.environment=environment;scene.environmentIntensity=.38;scene.environmentRotation.set(.17,-.43,.09,'ZYX');
  root.rotation.set(-.4,.8,.2);
  const source=new MeshPhysicalMaterial({map,normalMap:normal,envMapIntensity:.23,roughness:.82,metalness:.04});
  source.envMapRotation.set(.9,.7,.5);const sourceRotation=source.envMapRotation.toArray();source.userData={authored:'untouched'};
  const basic=new MeshBasicMaterial(),array=[basic,source],a=new Mesh(geometry,source),b=new Mesh(geometry,array);root.add(a,b);
  let borrowedDisposals=0;for(const resource of [environment,map,normal,source,basic,geometry])resource.addEventListener('dispose',()=>borrowedDisposals++);
  const look=applyEaldholtNeutralFill(root,scene.environment,scene.environmentRotation),clone=a.material;
  assert.ok(clone instanceof MeshPhysicalMaterial);assert.notEqual(clone,source);assert.equal(look.materialCount,1);
  assert.equal(look.boundEnvironmentMaterialCount,1);assert.equal(look.boundEnvironmentIntensity,1);
  assert.equal(clone.envMap,environment);assert.equal(clone.envMapIntensity,1);assert.equal(clone.map,map);assert.equal(clone.normalMap,normal);
  assert.equal(clone.roughness,.82);assert.equal(clone.metalness,.04);assert.deepEqual(clone.envMapRotation.toArray(),scene.environmentRotation.toArray());
  assert.notEqual(clone.envMapRotation,scene.environmentRotation);assert.equal(b.material[0],basic);assert.equal(b.material[1],clone);
  assert.equal(source.envMap,null);assert.equal(source.envMapIntensity,.23);assert.deepEqual(source.envMapRotation.toArray(),sourceRotation);assert.deepEqual(source.userData,{authored:'untouched'});
  assert.equal(scene.environment,environment);assert.equal(scene.environmentIntensity,.38);assert.deepEqual(scene.environmentRotation.toArray(),[.17,-.43,.09,'ZYX']);
  let cloneDisposals=0;clone.addEventListener('dispose',()=>cloneDisposals++);look.dispose();look.dispose();
  assert.equal(cloneDisposals,1);assert.equal(borrowedDisposals,0);assert.equal(a.material,source);assert.equal(b.material,array);
  source.dispose();basic.dispose();geometry.dispose();for(const texture of [map,normal,environment])texture.dispose();
});
test('missing world IBL preserves implicit material gain and rotation',()=>{
  const root=new Group(),geometry=new BoxGeometry(),source=new MeshStandardMaterial({envMapIntensity:.27}),mesh=new Mesh(geometry,source);root.add(mesh);
  source.envMapRotation.set(.2,.3,-.1);
  for(const environment of [undefined,null]){
    const look=applyEaldholtNeutralFill(root,environment,new Euler(.8,.7,.6)),clone=mesh.material;
    assert.ok(clone instanceof MeshStandardMaterial);assert.equal(clone.envMap,null);assert.equal(clone.envMapIntensity,.27);
    assert.deepEqual(clone.envMapRotation.toArray(),source.envMapRotation.toArray());assert.equal(look.boundEnvironmentMaterialCount,0);assert.equal(look.boundEnvironmentIntensity,null);
    look.dispose();assert.equal(mesh.material,source);
  }
  source.dispose();geometry.dispose();
});
test('pond, trough, tagged water and baked probe bindings retain their existing environments and gain',()=>{
  const root=new Group(),geometry=new BoxGeometry(),worldEnv=new Texture(),localProbe=new Texture(),rotation=new Euler(.6,-.4,.2);
  const pond=new MeshPhysicalMaterial({name:'Crownfall_Pond_Water_Review',envMapIntensity:.16});
  const trough=new MeshPhysicalMaterial({name:'Crownfall_Trough_Water_Review',envMap:worldEnv,envMapIntensity:.16});
  const tagged=new MeshPhysicalMaterial({name:'Adapted water',envMapIntensity:.16});
  tagged.userData.crownfallWaterLook={sourceMaterialName:'Crownfall_Pond_Water_Review'};
  const regional=new MeshPhysicalMaterial({name:'Ealdholt proposed regional river',envMapIntensity:1});
  regional.userData.crownfallRiver={staticIblOnly:true};
  const baked=new MeshPhysicalMaterial({name:'Local pond',envMap:localProbe,envMapIntensity:1});
  baked.userData.crownfallLocalPondProbe={version:1,neutralFillAlreadyBaked:true};
  const sources=[pond,trough,tagged,regional,baked],meshes=sources.map(source=>new Mesh(geometry,source));
  sources.forEach((source,index)=>source.envMapRotation.set(.1*index,.07,-.02));root.add(...meshes);
  const look=applyEaldholtNeutralFill(root,worldEnv,rotation);
  assert.equal(look.materialCount,4);assert.equal(look.boundEnvironmentMaterialCount,0);assert.equal(look.boundEnvironmentIntensity,null);
  for(let index=0;index<sources.length;index++){
    const source=sources[index],clone=meshes[index].material;assert.ok(clone instanceof MeshPhysicalMaterial);
    assert.equal(clone.envMap,source.envMap);assert.equal(clone.envMapIntensity,source.envMapIntensity);assert.deepEqual(clone.envMapRotation.toArray(),source.envMapRotation.toArray());
    if(source===baked)assert.equal(clone,source);else assert.notEqual(clone,source);
  }
  look.dispose();meshes.forEach((mesh,index)=>assert.equal(mesh.material,sources[index]));
  for(const source of sources)source.dispose();geometry.dispose();worldEnv.dispose();localProbe.dispose();
});
test('partial borrowed-IBL setup failure restores arrays and releases only owned clones',()=>{
  const root=new Group(),geometry=new BoxGeometry(),environment=new Texture(),source=new MeshStandardMaterial({envMapIntensity:.19}),bad=new MeshStandardMaterial();
  let cloneDisposals=0,borrowedDisposals=0;const cloneSource=source.clone.bind(source);
  source.clone=()=>{const clone=cloneSource();clone.addEventListener('dispose',()=>cloneDisposals++);return clone;};
  bad.clone=()=>{throw Error('Injected clone failure');};
  const array=[source,bad],a=new Mesh(geometry,source),b=new Mesh(geometry,array);root.add(a,b);
  for(const resource of [source,bad,environment,geometry])resource.addEventListener('dispose',()=>borrowedDisposals++);
  assert.throws(()=>applyEaldholtNeutralFill(root,environment,new Euler(.1,.2,.3)),/Injected/);
  assert.equal(a.material,source);assert.equal(b.material,array);assert.equal(cloneDisposals,1);assert.equal(borrowedDisposals,0);
  assert.equal(source.envMap,null);assert.equal(source.envMapIntensity,.19);assert.deepEqual(source.envMapRotation.toArray(),[0,0,0,'XYZ']);
  source.dispose();bad.dispose();geometry.dispose();environment.dispose();
});
