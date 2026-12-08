import { stageReflectionPixels } from '../../../shared/showcase/stage-reflections';
import { applyStageSurface, createStageSurface, updateStageSurface } from '../../../shared/showcase/stage-surface';
import { AdditiveBlending, DataTexture, EquirectangularReflectionMapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, BufferAttribute, BufferGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, Points, ShaderMaterial } from '@iwsdk/core';
import type { StageGeometry, StageQuality } from '../../../shared/showcase/stage-data';
import { buildStageBlueprint } from '../../../shared/showcase/stage-data';
import { StageGraph } from '../../../shared/showcase/stage-graph';
import { stageParticlePositions, STAGE_PARTICLE_VERTEX, STAGE_PARTICLE_FRAGMENT } from '../../../shared/showcase/stage-particles';

function geometry(data:StageGeometry):BufferGeometry {
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(data.positions),3));g.setAttribute('normal',new BufferAttribute(new Float32Array(data.normals),3));
  // Blueprint vertex colours are authored in sRGB; convert to linear for PBR.
  const values=new Float32Array(data.colors);for(let i=0;i<values.length;i++){const c=values[i];values[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);}
  g.setAttribute('color',new BufferAttribute(values,3));g.setIndex(data.indices);g.computeBoundingSphere();return g;
}
/** Lazy parentless factory. No geometry, chess or GPU allocation happens at module evaluation. */
export function createShowcaseModel(quality:StageQuality='medium') {
  const root=new Group(),backdrop=new Group();root.name='Crownfall Original Exhibition Stage';backdrop.name='Quiet receding arena surround';root.add(backdrop);
  const reflection=new DataTexture(stageReflectionPixels(),128,64,RGBAFormat,UnsignedByteType);reflection.mapping=EquirectangularReflectionMapping;reflection.colorSpace=SRGBColorSpace;reflection.needsUpdate=true;
  const surface=createStageSurface(),blueprint=buildStageBlueprint(quality),geometries=new Map(Object.entries(blueprint.geometries).map(([key,value])=>[key,geometry(value)]));
  const materials=new Map(Object.entries(blueprint.materials).map(([key,value])=>[key,new MeshStandardMaterial({
    envMap:reflection,envMapIntensity:.62,color:value.color,metalness:value.metalness,roughness:value.roughness,emissive:value.emissive??0,emissiveIntensity:.45,vertexColors:true,
    transparent:value.opacity!==undefined,opacity:value.opacity??1,depthWrite:value.opacity===undefined,
  })]));
  for(const [key,material] of materials){material.onBeforeCompile=shader=>applyStageSurface(shader,key,surface);material.customProgramCacheKey=()=>`crownfall-stage-surface-v1-${key}`;}
  const graph=new StageGraph({
    add(key,material,name,isBackdrop){const mesh=new Mesh(geometries.get(key)!,materials.get(material)!);mesh.name=name;mesh.userData.showcaseBackdrop=!!isBackdrop;if(isBackdrop)mesh.userData.iwsdkPreviewBounds='exclude';(isBackdrop?backdrop:root).add(mesh);return mesh;},
    remove(node){(node as Mesh).removeFromParent();},geometry(node,key){(node as Mesh).geometry=geometries.get(key)!;},
  },quality,blueprint);
  updateStageSurface(surface,graph.motion.actors);
  const hemisphere=new HemisphereLight(0xb7d6d0,0x322820,1.5);root.add(hemisphere);
  const key=new DirectionalLight(0xffddb1,3.4);key.position.set(-.7,1.4,.7);key.target.position.set(0,.08,0);root.add(key,key.target);
  const rim=new DirectionalLight(0x7fc7cc,2.3);rim.position.set(.7,.9,-.8);rim.target.position.set(0,.1,0);root.add(rim,rim.target);
  const particleGeometry=new BufferGeometry();particleGeometry.setAttribute('position',new BufferAttribute(stageParticlePositions(quality),3));
  const particleMaterial=new ShaderMaterial({uniforms:{uTime:{value:0}},vertexShader:STAGE_PARTICLE_VERTEX,fragmentShader:STAGE_PARTICLE_FRAGMENT,transparent:true,depthWrite:false,blending:AdditiveBlending});
  const particles=new Points(particleGeometry,particleMaterial);particles.name='Restrained exhibition motes';particles.userData.iwsdkPreviewBounds='exclude';root.add(particles);
  let disposed=false;
  return {root,backdrop,graph,update(delta:number,reducedMotion:boolean){graph.update(delta);updateStageSurface(surface,graph.motion.actors);particles.visible=!reducedMotion&&quality!=='low';particleMaterial.uniforms.uTime.value=graph.motion.time;},
    dispose(){if(disposed)return;disposed=true;graph.dispose();root.removeFromParent();for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();particleGeometry.dispose();particleMaterial.dispose();reflection.dispose();root.clear();},
  };
}
/** Tooling preview only: production imports the lazy factory, never this prototype. */
export function createShowcasePreview():Group { return createShowcaseModel('high').root; }
