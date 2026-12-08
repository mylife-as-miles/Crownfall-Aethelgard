import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, Texture } from '@iwsdk/core';
import { applyEaldholtGroundAlbedoDetail } from './ground-albedo-detail.js';
import { EALDHOLT_GROUND_ALBEDO_CACHE_KEY } from '../../../../shared/legacy/aethelgard/environment/ground-albedo-detail';

test('Native owned albedo detail borrows cached maps, preserves AO and disposes clone-owned state once',()=>{
  const root=new Group(),earth=new Texture(),rock=new Texture(),atlas=new Texture(),orm=new Texture();orm.channel=2;
  const source=new MeshStandardMaterial({map:atlas,roughnessMap:orm,aoMap:orm});source.name='Crownfall_LAAS_BakedGround_Review_rock_Microdetail_CavityAo';source.userData.crownfallGroundDetail={kind:'rock',uvChannel:2};
  source.customProgramCacheKey=()=>'native-key';let calls=0;source.onBeforeCompile=()=>{calls++;};
  const geometry=new BoxGeometry(),ground=new Mesh(geometry,source);root.add(ground);let borrowed=0;
  for(const texture of [earth,rock,atlas,orm])texture.addEventListener('dispose',()=>borrowed++);source.addEventListener('dispose',()=>borrowed++);
  const look=applyEaldholtGroundAlbedoDetail(root,{earth:{texture:earth,meanLuminance:.0432},rock:{texture:rock,meanLuminance:.0311}}),replacement=ground.material;
  assert.equal(look.materialCount,1);assert.equal(look.textureCount,1);assert.equal(replacement.map,atlas);assert.equal(replacement.aoMap,orm);assert.equal(replacement.roughnessMap,orm);
  const shader={uniforms:{} as Record<string,{value:unknown}>,fragmentShader:'#include <common>\n#include <roughnessmap_fragment>'};replacement.onBeforeCompile(shader as never,null as never);
  const configured=shader.uniforms.uEaldholtGroundAlbedoDetail.value as Texture;
  assert.equal(calls,1);assert.notEqual(configured,rock);assert.equal(configured.source,rock.source);assert.equal(configured.colorSpace,SRGBColorSpace);assert.equal(configured.flipY,false);assert.equal(rock.flipY,true);
  assert.equal(shader.uniforms.uEaldholtGroundAlbedoMean.value,.0311);assert.equal(replacement.customProgramCacheKey(),'native-key'+EALDHOLT_GROUND_ALBEDO_CACHE_KEY);
  let disposed=0;configured.addEventListener('dispose',()=>disposed++);replacement.addEventListener('dispose',()=>disposed++);look.dispose();look.dispose();
  assert.equal(disposed,2);assert.equal(borrowed,0);assert.equal(ground.material,source);
  geometry.dispose();source.dispose();for(const texture of [earth,rock,atlas,orm])texture.dispose();
});

test('Native photographic maps keep data linear and match the existing world-tiled UV',()=>{
  const root=new Group(),albedo=new Texture(),normal=new Texture(),orm=new Texture(),atlas=new Texture(),old=new Texture();old.channel=2;old.repeat.set(2,3);
  const source=new MeshStandardMaterial({map:atlas,roughnessMap:old,normalMap:old,aoMap:old});source.name='Crownfall_LAAS_BakedGround_Review_rock_Microdetail_CavityAo';source.userData.crownfallGroundDetail={kind:'rock',uvChannel:2};
  source.normalScale.set(.45,-.75);
  const geometry=new BoxGeometry(),mesh=new Mesh(geometry,source);root.add(mesh);let borrowed=0;for(const t of [albedo,normal,orm,atlas,old])t.addEventListener('dispose',()=>borrowed++);
  const entry={texture:albedo,normalTexture:normal,ormTexture:orm,meanLuminance:.125,albedoSize:512 as const,dataSize:256 as const,photographic:true};
  const look=applyEaldholtGroundAlbedoDetail(root,{earth:entry,rock:entry}),replacement=mesh.material;
  assert.equal(look.textureCount,3);assert.equal(look.extraTextureBytesWithMipsEstimate,2097154);assert.equal(replacement.aoMap,replacement.roughnessMap);
  assert.deepEqual(replacement.normalScale.toArray(),[1,-1]);assert.deepEqual(source.normalScale.toArray(),[.45,-.75]);
  assert.match(replacement.customProgramCacheKey(),/:photographic-pbr-v2:(earth|rock)$/);assert.equal(replacement.userData.crownfallGroundAlbedoDetail.photographic,true);
  assert.notEqual(replacement.normalMap,normal);assert.notEqual(replacement.roughnessMap,orm);assert.equal(replacement.normalMap!.colorSpace,NoColorSpace);
  assert.equal(replacement.normalMap!.flipY,false);assert.equal(replacement.roughnessMap!.flipY,false);assert.equal(replacement.normalMap!.channel,2);assert.deepEqual(replacement.normalMap!.repeat.toArray(),[2,3]);
  look.dispose();assert.equal(borrowed,0);assert.equal(mesh.material,source);
  geometry.dispose();source.dispose();for(const t of [albedo,normal,orm,atlas,old])t.dispose();
});


test('photographic albedo without a replacement normal retains authored normal strength',()=>{
  const root=new Group(),atlas=new Texture(),oldNormal=new Texture(),oldOrm=new Texture(),photo=new Texture();oldOrm.channel=2;
  const source=new MeshStandardMaterial({map:atlas,normalMap:oldNormal,roughnessMap:oldOrm});
  source.name='Crownfall_LAAS_BakedGround_Review_earth_Microdetail';source.userData.crownfallGroundDetail={kind:'earth',uvChannel:2};source.normalScale.set(.45,-.45);
  const geometry=new BoxGeometry(),mesh=new Mesh(geometry,source);root.add(mesh);
  const entry={texture:photo,meanLuminance:.12,photographic:true};
  const look=applyEaldholtGroundAlbedoDetail(root,{earth:entry,rock:entry});
  assert.equal(mesh.material.normalMap,oldNormal);assert.deepEqual(mesh.material.normalScale.toArray(),[.45,-.45]);
  assert.deepEqual(source.normalScale.toArray(),[.45,-.45]);look.dispose();assert.equal(mesh.material,source);
  geometry.dispose();source.dispose();for(const t of [atlas,oldNormal,oldOrm,photo])t.dispose();
});
