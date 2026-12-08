import {BufferAttribute,BufferGeometry,Color,LineSegments,Matrix4,ShaderMaterial,Vector3,type Camera,type Object3D} from '@iwsdk/core';
import type {WorldEnvironmentState} from '../../../../shared/legacy/aethelgard/environment/world-environment-state';
/** Fixed rain geometry, moved entirely in the vertex shader. It never creates
 * physics bodies or reallocates/uploads particle positions as rain advances. */
export function createWorldRain(source:Object3D,camera:Camera,native=false){
 const drops=native?96:512,positions=new Float32Array(drops*6),seeds=new Float32Array(drops*6);
 const rand=(i:number,lane:number)=>{let h=Math.imul(i+173,lane*374761393);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;};
 for(let i=0;i<drops;i++)for(let end=0;end<2;end++){const at=i*6+end*3;positions.set([0,end*.45,0],at);seeds.set([rand(i,1),rand(i,2),rand(i,3)],at);}
 const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(positions,3));geometry.setAttribute('cfRainSeed',new BufferAttribute(seeds,3));
 const eye=new Vector3(),inverse=new Matrix4(),uniforms={cfRainTime:{value:0},cfRainIntensity:{value:0},cfRainEye:{value:eye},cfRainWind:{value:new Vector3()},cfRainColour:{value:new Color(.5,.58,.65)}};
 const material=new ShaderMaterial({name:'Ealdholt GPU rain streaks',uniforms,transparent:true,depthWrite:false,
 vertexShader:`attribute vec3 cfRainSeed;uniform float cfRainTime;uniform vec3 cfRainEye;uniform vec3 cfRainWind;
 void main(){vec3 p=position+vec3((cfRainSeed.x-.5)*38.,fract(cfRainSeed.y-cfRainTime*(.42+cfRainSeed.z*.13))*26.-7.,(cfRainSeed.z-.5)*38.);p.xz+=cfRainWind.xz*(p.y/26.);p+=cfRainEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform vec3 cfRainColour;uniform float cfRainIntensity;void main(){gl_FragColor=vec4(cfRainColour,cfRainIntensity*.42);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
 const object=new LineSegments(geometry,material);object.name='Ealdholt local rain';object.frustumCulled=false;object.visible=false;object.raycast=()=>{};object.userData.iwsdkPreviewBounds='exclude';source.add(object);
 const stats={drops,gpuAnimated:true,active:false,roofOcclusion:false};let disposed=false;
 return{stats,update(state:WorldEnvironmentState|null,animationSeconds:number,reducedMotion:boolean){
  if(disposed)return;object.visible=!!state&&state.rain>.08;stats.active=object.visible;if(!object.visible||!state)return;
  source.updateWorldMatrix(true,false);inverse.copy(source.matrixWorld).invert();camera.getWorldPosition(eye).applyMatrix4(inverse);
  uniforms.cfRainTime.value=reducedMotion?0:animationSeconds;uniforms.cfRainIntensity.value=state.rain;uniforms.cfRainWind.value.set(state.wind[0]*state.windStrength*3,0,state.wind[1]*state.windStrength*3);
  uniforms.cfRainColour.value.setRGB(...state.skyHorizon).multiplyScalar(.6);},dispose(){if(disposed)return;disposed=true;object.removeFromParent();geometry.dispose();material.dispose();}};
}
export type WorldRain=ReturnType<typeof createWorldRain>;
