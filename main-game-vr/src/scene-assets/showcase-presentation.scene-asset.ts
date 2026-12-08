import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from '@iwsdk/core';
import type { placeQuestStageBacking } from '../showcase/showcase-staging.js';
const vertex=`varying vec2 vPoint;varying vec2 vUv;void main(){vPoint=position.xy;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragment=`
  varying vec2 vPoint;varying vec2 vUv;
  uniform vec3 uEye;uniform vec4 uClip;uniform float uPortalZ;uniform vec2 uUvScale;uniform float uArena;
  uniform sampler2D uSky;uniform float uUseSky;
  void main(){
    // Clip at the actual native UI plane, per eye, while the backing stays farther away.
    float t=(uPortalZ-uEye.z)/(-uEye.z);vec2 portal=uEye.xy+(vPoint-uEye.xy)*t;
    if(portal.x<uClip.x||portal.y<uClip.y||portal.x>uClip.z||portal.y>uClip.w)discard;
    vec2 uv=(vUv-.5)*uUvScale+.5;
    vec3 low=vec3(.024,.043,.050),high=vec3(.050,.083,.090);
    if(uArena>1.5&&uArena<2.5){low=vec3(.034,.038,.036);high=vec3(.085,.077,.058);}
    if(uArena>2.5){low=vec3(.028,.040,.053);high=vec3(.070,.081,.103);}
    vec3 color=mix(low,high,smoothstep(0.,.8,uv.y));
    float pool=exp(-dot((uv-vec2(.53,.32))*vec2(1.8,2.5),(uv-vec2(.53,.32))*vec2(1.8,2.5)));
    color+=vec3(.023,.042,.042)*pool;
    float floorMask=1.-smoothstep(.59,.65,uv.y),denom=max(.045,.65-uv.y);
    vec2 floorCoord=vec2((uv.x-.52)/denom,1./denom)*vec2(1.35,.40);
    vec2 lineDistance=abs(fract(floorCoord+.5)-.5),aa=max(fwidth(floorCoord),vec2(.001));
    vec2 grid=1.-smoothstep(aa*.20,aa*.90,lineDistance);
    color+=vec3(.015,.026,.027)*max(grid.x,grid.y)*floorMask*(1.-smoothstep(.48,.64,uv.y));
    float pillars=0.;
    for(int i=0;i<4;i++){float x=i<2?.06+float(i)*.105:.835+float(i-2)*.105;
      pillars+= (1.-smoothstep(.012,.027,abs(uv.x-x)))*smoothstep(.54,.60,uv.y)*(1.-smoothstep(.87,1.08,uv.y));}
    color*=1.-pillars*.27;
    float vignette=clamp(length((uv-.5)*vec2(1.1,.85)),0.,1.);color*=1.-vignette*.48;
    if(uUseSky>.5){
      // The centred portion of the artist's 360-degree panorama is the eclipse or violet accretion sky.
      color=texture2D(uSky,vec2(mix(.29,.71,uv.x),mix(.22,.78,uv.y))).rgb;
      color*=1.-vignette*.18;
    }
    gl_FragColor=vec4(color,1.);
  }
`;
/** Original static presentation support. No World, DOM, timers or top-level allocation. */
export function createQuestStagePresentation(){
  const geometry=new PlaneGeometry(1,1),eye=new Vector3();
  const material=new ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,toneMapped:false,uniforms:{
    uEye:{value:new Vector3()},uClip:{value:new Vector4()},uPortalZ:{value:1},uUvScale:{value:new Vector2(1,1)},uArena:{value:0},
    uSky:{value:null as Texture|null},uUseSky:{value:0},
  }});
  const root=new Mesh(geometry,material);root.name='Showcase dark exhibition aperture backing';
  root.onBeforeRender=(_renderer,_scene,camera)=>{camera.getWorldPosition(eye);root.worldToLocal(eye);material.uniforms.uEye.value.copy(eye);material.uniformsNeedUpdate=true;};
  return {root,setArena(index:number){material.uniforms.uArena.value=index;},
    setSky(texture:Texture|null){material.uniforms.uSky.value=texture;material.uniforms.uUseSky.value=texture?1:0;},
    place(pose:ReturnType<typeof placeQuestStageBacking>){root.position.set(...pose.position);root.scale.set(pose.width,pose.height,1);material.uniforms.uClip.value.set(...pose.clip);material.uniforms.uPortalZ.value=pose.portalZ;material.uniforms.uUvScale.value.set(...pose.uvScale);},
    dispose(){root.removeFromParent();geometry.dispose();material.dispose();},
  };
}
