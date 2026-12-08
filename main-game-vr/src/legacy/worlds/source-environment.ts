import * as T from '@iwsdk/core';
import type { Entity,World,Object3D,Mesh,Material,Fog,FogExp2 } from '@iwsdk/core';
import type { QuestLegacyEnvironment,QuestLegacyEnvironmentOptions,QuestEnvironmentQuality,QuestPosture,QuestStagingInfo } from '../environment-contract';
import { LEGACY_COPY } from '../../../../shared/legacy/content/copy';
import type { LegacySceneState } from '../../../../shared/legacy/environment-contract';
import type { LandmarkId } from '../../../../shared/legacy/types';
import { buildSourceWorld } from '../../../../shared/legacy/worlds';
import type { SourceWorld } from '../../../../shared/legacy/worlds';
import { dressWorld,disposeSourceTree } from '../../../../shared/legacy/worlds/dressing.js';
import type { WorldDressing } from '../../../../shared/legacy/worlds/dressing.js';
import { captureEntityOwner,isCurrentEntityOwner,disposeOwnedEntity } from '../entity-owner';
import type { EntityOwner } from '../entity-owner';
import { SceneExplorationController } from '../../../../shared/legacy/exploration/controller';
import { SettlementEnvironmentController } from '../../../../shared/legacy/environment/settlement/controller';
import type { SettlementSnapshot,SettlementTool } from '../../../../shared/legacy/settlement/contract';
import type { LegacyExplorationSnapshot, ExplorationPoint } from '../../../../shared/legacy/exploration/contract';
import { createExplorationFigure } from '../../../../shared/legacy/exploration/figures.js';
/** Source worlds retain their geometry and composition as a stationary XR relief.
 * Focus changes emphasis only. No artificial viewer motion, controllers or flythrough. */
export class SourceQuestEnvironment implements QuestLegacyEnvironment {
  private world:World;private parent:Entity;private entity:Entity;private root=new T.Group();private staging=new T.Scene();
  private parentOwner:EntityOwner;private entityOwner:EntityOwner;
  private sourceCamera=new T.PerspectiveCamera(50,1,.1,40000);private sourcePosition=new T.Vector3();private inverse=new T.Matrix4();
  private asset:SourceWorld|null=null;private dressing:WorldDressing|null=null;private state:LegacySceneState;
  private paused=false;private visible=false;private disposed=false;private reduced:boolean;private time=0;
  private quality:QuestEnvironmentQuality;private posture:QuestPosture;private scale=1;private surface=-.75;
  private previousFog:Fog|FogExp2|null=null;private localFog=new T.FogExp2('#bacad5',.0001);
  private proxies:{id:LandmarkId;owner:EntityOwner;mesh:Mesh;enter:()=>void;leave:()=>void;click:()=>void}[]=[];
  private markerMaterial=new T.MeshBasicMaterial({color:'#eab362',transparent:true,opacity:.18,depthWrite:false,visible:false});
  private markerGeometry=new T.SphereGeometry(.038,10,8);private hover:LandmarkId|null=null;private focus:LandmarkId|null=null;
  /** update() cost ring (no per-frame allocation, Q-05), read oldest first by getStats(). */
  private readonly times=new Float32Array(120);private timeCursor=0;private timeCount=0;private landmarks:{id:LandmarkId;position:readonly[number,number,number]}[]=[];
  private exploration:SceneExplorationController;
  private estate:SettlementEnvironmentController;
  private explorer:ReturnType<typeof createExplorationFigure<typeof T>>|null=null;
  private routeHints:T.LineSegments|null=null;
  constructor(private options:QuestLegacyEnvironmentOptions){
    this.exploration=new SceneExplorationController(options.state);this.estate=new SettlementEnvironmentController(options.state,options.layout??'bannerhold',null);
    this.world=options.world;this.parent=options.parent;this.parentOwner=captureEntityOwner(this.parent);this.state=options.state;this.quality=options.quality;this.posture=options.posture;this.reduced=options.reducedMotion;
    this.root.name='Crownfall source environment';this.root.visible=false;this.entity=this.world.createTransformEntity(this.root,{parent:this.parent});this.entityOwner=captureEntityOwner(this.entity);
    this.staging.fog=this.localFog;
  }
  async init(){
    this.assertAlive();
    const layout=this.options.layout;if(!layout||layout==='bannerhold')throw Error('A source world must be selected');
    const debug=this.world.renderer.debug,previousError=debug.onShaderError;let shaderError='';
    debug.onShaderError=(gl,program,vertex,fragment)=>{shaderError=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n');console.error('Crownfall source shader:',shaderError);};
    const buildRenderer=new Proxy(this.world.renderer,{get(target,key){const value=Reflect.get(target,key,target);if(key==='render')return(...args:Parameters<typeof target.render>)=>{const xr=target.xr.enabled;target.xr.enabled=false;try{return target.render(...args);}finally{target.xr.enabled=xr;}};return typeof value==='function'?value.bind(target):value;}});
    try{
      this.asset=await buildSourceWorld(layout,{THREE:T,renderer:buildRenderer,scene:this.staging,camera:this.sourceCamera,profile:'quest',nationId:this.state.nationId,onProgress:()=>this.assertAlive()});
      this.assertAlive();
      const object=this.asset.root as Object3D;if(!(object instanceof T.Object3D))throw Error('Source world has a duplicate Three namespace');
      this.root.add(object);this.dressing=dressWorld(T,this.asset,this.state,{relief:true});
      const routes=this.asset.exploration??null;this.exploration.configure(this.state,routes);
      if(routes){
        this.explorer=createExplorationFigure(T,{miniature:true,atlas:this.dressing.texture});object.add(this.explorer.root);
        const nodes=new Map(routes.graph.nodes.map(node=>[node.id,node.position]));
        const positions=routes.graph.edges.flatMap(edge=>{const a=nodes.get(edge.from)!,b=nodes.get(edge.to)!;return[a.x,a.y+.05,a.z,b.x,b.y+.05,b.z];});
        const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        this.routeHints=new T.LineSegments(geometry,new T.LineBasicMaterial({color:'#c29c58',transparent:true,opacity:.35,depthWrite:false}));this.routeHints.visible=false;object.add(this.routeHints);
      }
      const box=this.asset.extent;this.scale=Math.min(2.4/box.width,1.85/box.depth,.65/box.height);
      this.applyPosture();this.sourcePosition.fromArray(this.asset.view.position);this.sourceCamera.position.copy(this.sourcePosition);this.sourceCamera.lookAt(new T.Vector3().fromArray(this.asset.view.target));this.sourceCamera.updateMatrixWorld();
      let ambient=false,directional=false;const orphanTargets:Object3D[]=[];
      object.traverse(x=>{if(!(x as T.Light).isLight)return;(x as T.Light).castShadow=false;if((x as T.Light).intensity<=0)return;if((x as T.HemisphereLight).isHemisphereLight||(x as T.AmbientLight).isAmbientLight)ambient=true;if((x as T.DirectionalLight).isDirectionalLight){directional=true;const target=(x as T.DirectionalLight).target;if(!target.parent)orphanTargets.push(target);}});
      for(const target of orphanTargets)object.add(target);
      const l=this.asset.lighting;
      if(!ambient)this.root.add(new T.HemisphereLight(l?.skyColor??'#c3d5e0',l?.groundColor??'#4c5141',2.5));
      if(!directional){const sun=new T.DirectionalLight(l?.sunColor??'#fff1d4',l?.sunIntensity??3.2);sun.target.position.set(0,this.surface,-1.3);sun.position.fromArray(l?.sunDirection??[-.4,1,.5]).applyAxisAngle(new T.Vector3(0,1,0),object.rotation.y).multiplyScalar(10).add(sun.target.position);this.root.add(sun,sun.target);}
      this.root.updateMatrixWorld(true);this.refreshSourceCoordinates();
      for(const point of this.asset.landmarks){
        const proxy=new T.Mesh(this.markerGeometry,this.markerMaterial.clone());proxy.name=`Landmark_${point.id}`;
        const position=this.toAnchor(point.position);proxy.position.fromArray(position);proxy.renderOrder=4;proxy.visible=true;
        const entity=this.world.createTransformEntity(proxy,{parent:this.entity});
        const enter=()=>{if(this.visible&&!this.paused){this.hover=point.id;this.options.onLandmarkHover(point.id);this.emphasis();}};
        const leave=()=>{if(this.hover===point.id){this.hover=null;this.options.onLandmarkHover(null);this.emphasis();}};
        const click=()=>{if(this.visible&&!this.paused){if(this.exploration.getSnapshot().enabled)this.travelToLandmark(point.id);else this.options.onLandmarkSelect(point.id);}};
        proxy.addEventListener('pointerenter',enter as never);proxy.addEventListener('pointerleave',leave as never);proxy.addEventListener('click',click as never);
        this.proxies.push({id:point.id,owner:captureEntityOwner(entity),mesh:proxy,enter,leave,click});
      }
      const fog=this.world.scene.fog,wasVisible=this.root.visible;this.previousFog=fog;
      this.world.scene.fog=this.localFog;this.root.visible=true;
      try{await this.world.renderer.compileAsync(this.root,this.world.camera,this.world.scene);if(shaderError)throw Error('Source world shader compilation failed: '+shaderError);}
      finally{this.root.visible=wasVisible;if(this.world.scene.fog===this.localFog)this.world.scene.fog=fog;}
      this.assertAlive();this.setVisible(this.visible);
    }catch(e){this.release();disposeSourceTree(this.staging);throw e;}finally{debug.onShaderError=previousError;}
  }
  private assertAlive(){if(this.disposed||!isCurrentEntityOwner(this.parentOwner)||!isCurrentEntityOwner(this.entityOwner))throw Error('Environment creation cancelled');}
  private toAnchor(p:readonly[number,number,number]):readonly[number,number,number]{const object=this.asset!.root as Object3D;object.updateMatrix();return new T.Vector3().fromArray(p).applyMatrix4(object.matrix).toArray();}
  private applyPosture(){if(!this.asset)return;this.surface=this.posture==='seated'?-.78:-.9;const c=this.asset.extent.center;const object=this.asset.root as Object3D;const view=this.asset.view;const yaw=-Math.atan2(view.position[0]-view.target[0],view.position[2]-view.target[2]);object.scale.setScalar(this.scale);object.rotation.y=yaw;const centre=new T.Vector3(c[0],0,c[2]).applyAxisAngle(new T.Vector3(0,1,0),yaw).multiplyScalar(this.scale);object.position.set(-centre.x,this.surface,-1.3-centre.z);object.updateWorldMatrix(true,true);this.sizeEnvoyMarker();this.landmarks=this.asset.landmarks.map(l=>({id:l.id,position:this.toAnchor(l.position)}));for(const p of this.proxies){const l=this.landmarks.find(l=>l.id===p.id)!;p.mesh.position.fromArray(l.position);}}
  private refreshSourceCoordinates(){if(!this.asset)return;const object=this.asset.root as Object3D;object.updateWorldMatrix(true,false);this.inverse.copy(object.matrixWorld).invert();this.world.camera.getWorldPosition(this.sourcePosition);this.sourcePosition.applyMatrix4(this.inverse);this.asset.setSourceTransform?.(this.inverse,this.sourcePosition);}
  /** A readable map symbol, not a claim that a kilometre-wide relief is a local
   * exploration view. Source coordinates and the physical viewer stay fixed. */
  private sizeEnvoyMarker(){if(!this.explorer)return;this.explorer.root.name='Selected house envoy / map symbol';this.explorer.root.scale.setScalar(Math.max(1,.018/(Math.max(this.scale,1e-9)*1.75)));}
  update(delta:number,_time:number){if(this.disposed||!this.visible||this.paused||!this.asset)return;const start=performance.now();this.exploration.update(Math.min(delta,.1));const exploration=this.exploration.getSnapshot();this.explorer?.update(exploration,delta,this.reduced);if(this.routeHints)this.routeHints.visible=exploration.enabled&&exploration.available;if(!this.reduced)this.time+=Math.min(delta,.05);this.asset.update?.(this.time,this.reduced?0:Math.min(delta,.05));this.refreshSourceCoordinates();this.dressing?.update(this.time,!this.reduced);this.times[this.timeCursor]=performance.now()-start;this.timeCursor=(this.timeCursor+1)%this.times.length;if(this.timeCount<this.times.length)this.timeCount++;}
  setVisible(visible:boolean){this.visible=visible&&isCurrentEntityOwner(this.parentOwner)&&isCurrentEntityOwner(this.entityOwner);if(!this.asset)return;this.root.visible=this.visible;for(const p of this.proxies){if(!isCurrentEntityOwner(p.owner))continue;if(this.visible&&!this.paused)p.owner.entity.addComponent(T.RayInteractable).addComponent(T.PokeInteractable);else p.owner.entity.removeComponent(T.RayInteractable).removeComponent(T.PokeInteractable);}if(this.visible){if(this.world.scene.fog!==this.localFog){this.previousFog=this.world.scene.fog;this.world.scene.fog=this.localFog;}}else if(this.world.scene.fog===this.localFog)this.world.scene.fog=this.previousFog;this.emphasis();}
  getSettlementSnapshot(){return this.estate.getSettlementSnapshot();}
  subscribeSettlement(listener:(snapshot:SettlementSnapshot)=>void){return this.estate.subscribeSettlement(listener);}
  setSettlementTool(tool:SettlementTool|null){return this.estate.setSettlementTool(tool);}
  setSettlementCursor(x:number,z:number){return this.estate.setSettlementCursor(x,z);}
  moveSettlementCursor(dx:number,dz:number){return this.estate.moveSettlementCursor(dx,dz);}
  rotateSettlementPreview(){return this.estate.rotateSettlementPreview();}
  commitSettlementPlacement(){return this.estate.commitSettlementPlacement();}
  cancelSettlementPlacement(){this.estate.cancelSettlementPlacement();}
  selectSettlementPlacement(id:string|null){return this.estate.selectSettlementPlacement(id);}
  deleteSettlementPlacement(id?:string){return this.estate.deleteSettlementPlacement(id);}
  getExplorationSnapshot(){return this.exploration.getSnapshot();}
  setExplorationMember(id:string){return this.exploration.setMember(id);}
  travelToLandmark(id:LandmarkId){return this.exploration.travel(id);}
  moveToPoint(point:ExplorationPoint){return this.exploration.moveToPoint(point);}
  fastTravelToLandmark(id:LandmarkId){return this.exploration.fastTravel(id);}
  cancelTravel(){this.exploration.cancel();}
  setExplorationEnabled(enabled:boolean){this.exploration.setEnabled(enabled);}
  subscribeExploration(listener:(snapshot:LegacyExplorationSnapshot)=>void){return this.exploration.subscribe(listener);}
  setPaused(v:boolean){this.exploration.setPaused(v);this.paused=v;this.setVisible(this.visible);}
  setState(v:LegacySceneState){this.state=v;this.exploration.setState(v);this.estate.setState(v);this.dressing?.setState(v);}
  setQuality(v:QuestEnvironmentQuality){this.quality=v;}
  setPosture(v:QuestPosture){this.posture=v;this.applyPosture();}
  setReducedMotion(v:boolean){this.reduced=v;}
  focusLandmark(v:LandmarkId|null){this.focus=v;this.emphasis();}
  highlightLandmark(v:LandmarkId|null){this.hover=v;this.emphasis();}
  private emphasis(){for(const p of this.proxies)(p.mesh.material as T.MeshBasicMaterial).visible=this.visible&&(p.id===this.focus||p.id===this.hover);}
  getLandmarks(){return this.landmarks.map(l=>({id:l.id,label:LEGACY_COPY.landmarks[l.id].title,position:l.position}));}
  getStaging():QuestStagingInfo{return{scale:this.scale,footprint:[Math.min(2.4,(this.asset?.extent.width??1)*this.scale),Math.min(1.85,(this.asset?.extent.depth??1)*this.scale)],surfaceCenter:[0,this.surface,-1.3],panelAnchors:{primary:[-.95,-.08,-1.35],dock:[.62,-.48,-.4]},landmarks:this.landmarks};}
  getStats(){const geometries=new Set<unknown>(),textures=new Set<unknown>();let triangles=0,drawCalls=0;this.root.traverse(o=>{const m=o as Mesh&{count?:number};if(!m.geometry||!m.visible)return;geometries.add(m.geometry);triangles+=(m.geometry.index?.count??m.geometry.attributes.position?.count??0)/3*((m as T.InstancedMesh).isInstancedMesh?(m.count??1):(m.geometry as T.InstancedBufferGeometry).isInstancedBufferGeometry?Number.isFinite((m.geometry as T.InstancedBufferGeometry).instanceCount)?(m.geometry as T.InstancedBufferGeometry).instanceCount:1:1);drawCalls+=Array.isArray(m.material)?m.material.length:1;for(const mat of(Array.isArray(m.material)?m.material:[m.material])as Material[])for(const v of Object.values(mat))if(v&&typeof v==='object'&&'isTexture'in v)textures.add(v);});return{sourceWorld:this.asset?.sourceWorld===true,world:this.options.layout,triangles,drawCalls,statsScope:'scene census of visible meshes, not a rendered frame' as const,geometries:geometries.size,textures:textures.size,frameTimesMs:Array.from({length:this.timeCount},(_,i)=>this.times[(this.timeCursor-this.timeCount+i+this.times.length)%this.times.length]),frameTimesMeasure:'update-only' as const,render:{preset:this.quality,geometryProfile:'quest' as const,canvas:[this.world.renderer.domElement.width,this.world.renderer.domElement.height] as const}};}
  private release(){this.explorer?.dispose();this.explorer=null;if(this.routeHints){this.routeHints.removeFromParent();this.routeHints.geometry.dispose();(this.routeHints.material as Material).dispose();this.routeHints=null;}this.dressing?.dispose();this.dressing=null;if(this.asset){this.asset.dispose?.();disposeSourceTree(this.asset.root);this.asset=null;}}
  dispose(){if(this.disposed)return;this.disposed=true;this.exploration.dispose();this.estate.dispose();this.setVisible(false);for(const p of this.proxies){p.mesh.removeEventListener('pointerenter',p.enter as never);p.mesh.removeEventListener('pointerleave',p.leave as never);p.mesh.removeEventListener('click',p.click as never);(p.mesh.material as Material).dispose();disposeOwnedEntity(p.owner);}this.proxies=[];this.release();this.markerGeometry.dispose();this.markerMaterial.dispose();this.root.removeFromParent();disposeOwnedEntity(this.entityOwner);}
}
