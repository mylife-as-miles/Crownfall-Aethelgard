import { Mesh, MeshStandardMaterial, type Euler, type Material, type Object3D, type Texture } from '@iwsdk/core';
import { EALDHOLT_NEUTRAL_FILL_STRENGTH } from '../../../../shared/legacy/aethelgard/environment/neutral-fill';
import { ealdholtWaterSourceName, skipsEaldholtProbeNeutralFill } from '../../../../shared/legacy/aethelgard/environment/pond-probe';
import {installNeutralFillMaterialHooks} from './static-pbr-hooks';
import { isVerifiedEaldholtWater } from '../../../../shared/legacy/aethelgard/environment/water-look';

export interface EaldholtNeutralFill {
  readonly materialCount:number;
  readonly boundEnvironmentMaterialCount:number;
  readonly boundEnvironmentIntensity:1|null;
  readonly extraDrawCalls:0;readonly extraTextureBytes:0;
  dispose():void;
}

/** Apply after all model-local surface/water adapters. Dispose FIRST, before
 * their owners, to restore exact material assignments. Cached sources, maps,
 * authored environment bindings and global lights remain borrowed/intact.
 * Only implicit non-water clones borrow the world IBL at full local gain. */
export function applyEaldholtNeutralFill(root:Object3D,environment?:Texture|null,environmentRotation?:Euler):EaldholtNeutralFill {
  const replacements=new Map<Material,MeshStandardMaterial>();
  let boundEnvironmentMaterialCount=0;
  const assignments:{mesh:Mesh;original:Material|Material[];assigned:Material|Material[]}[]=[];
  function adapt(original:Material):Material {
    if(!(original instanceof MeshStandardMaterial)||skipsEaldholtProbeNeutralFill(original.userData))return original;
    const cached=replacements.get(original);if(cached)return cached;
    const material=original.clone();
    material.name=original.name+'_NeutralFill';
    const water=isVerifiedEaldholtWater(ealdholtWaterSourceName(original))||Boolean(original.userData.crownfallWaterLook||original.userData.crownfallRiver);
    const bindEnvironment=Boolean(environment)&&original.envMap===null&&!water;
    if(bindEnvironment){
      // Explicit bindings use material intensity/rotation rather than the
      // menu scene's dimmer intensity. Keep the world's orientation, even as
      // the miniature turns; authored material-local environments stay intact.
      material.envMap=environment!;material.envMapIntensity=1;
      if(environmentRotation)material.envMapRotation.copy(environmentRotation);
      boundEnvironmentMaterialCount++;
    }
    // Water's render hook refreshes its source-metre ripple frame; cloning a
    // standard/physical material does not copy callback properties by itself.
    material.userData={...material.userData,crownfallNeutralIbl:{linearMix:EALDHOLT_NEUTRAL_FILL_STRENGTH,luminancePreserved:true,globalSceneUnchanged:true,
      borrowedWorldEnvironment:bindEnvironment,localEnvironmentIntensity:bindEnvironment?1:null}};
    material.needsUpdate=true;installNeutralFillMaterialHooks(original,material);replacements.set(original,material);return material;
  }
  function release():void {
    for(const {mesh,original,assigned}of assignments)if(mesh.material===assigned)mesh.material=original;
    for(const material of replacements.values())material.dispose();replacements.clear();assignments.length=0;
  }
  try {root.traverse(object=>{
    if(!(object instanceof Mesh))return;
    const original=object.material,assigned=Array.isArray(original)?original.map(adapt):adapt(original);
    const changed=Array.isArray(original)&&Array.isArray(assigned)?original.some((m,i)=>m!==assigned[i]):original!==assigned;
    if(changed){object.material=assigned;assignments.push({mesh:object,original,assigned});}
  });}catch(error){release();throw error;}
  let disposed=false;
  return {materialCount:replacements.size,boundEnvironmentMaterialCount,boundEnvironmentIntensity:boundEnvironmentMaterialCount?1:null,extraDrawCalls:0,extraTextureBytes:0,dispose(){
    if(disposed)return;disposed=true;
    release();
  }};
}
