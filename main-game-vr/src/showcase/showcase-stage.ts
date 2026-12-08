import { BoxGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, PokeInteractable, RayInteractable, Vector3 } from '@iwsdk/core';
import type { Camera, Entity, Object3D, Texture, WebGLRenderer, World } from '@iwsdk/core';
import type { ShowcaseFrame } from '../../../shared/showcase/types';
import type { StageQuality, StageView } from '../../../shared/showcase/stage-data';
import { fitQuestStage, placeQuestStageBacking, QUEST_STAGE_BACKDROP, stageFitPoints } from './showcase-staging.js';
import { STAGE_BOARD_Y, STAGE_SQUARE, squarePosition } from '../../../shared/showcase/stage-data';
import { createQuestStagePresentation } from '../scene-assets/showcase-presentation.scene-asset.js';
import { createShowcaseModel } from '../scene-assets/showcase.scene-asset.js';
export type ShowcaseStageQuality=StageQuality;
export interface QuestStageComfort { panelDistance?:number;panelHeight?:number;posture?:string;textScale?:number;quality?:StageQuality;reducedMotion?:boolean; }
export interface QuestShowcaseStageOptions {world:World;parent:Entity;quality:StageQuality;reducedMotion:boolean;onSquare?:(square:string)=>void;}
/** Board coordinates are stable across presentation fit and a 180-degree player flip. */
export function questBoardSquareAt(x:number,z:number):string|null {
  const file=Math.floor((x+4*STAGE_SQUARE)/STAGE_SQUARE),rank=7-Math.floor((z+4*STAGE_SQUARE)/STAGE_SQUARE);
  return file>=0&&file<8&&rank>=0&&rank<8?`${String.fromCharCode(97+file)}${rank+1}`:null;
}
/** What the stage's shaders are compiled against: the renderer, the viewing camera and the scene it will be drawn in. */
export interface QuestStagePrewarmTarget {renderer:Pick<WebGLRenderer,'compileAsync'>;camera:Camera;scene:Object3D;}
/** Stationary display table. Recenter belongs to its existing experience-anchor parent. */
export function createQuestShowcaseStage(options:QuestShowcaseStageOptions){
  let model=createShowcaseModel(options.quality),quality=options.quality,reducedMotion=options.reducedMotion,frame:ShowcaseFrame|null=null,arena=0,paused=false,visible=true,disposed=false;
  const ownedRoot=new Group();ownedRoot.name='Showcase stationary table anchor';
  const boardTurn=new Group();boardTurn.name='Quest chessboard orientation';boardTurn.add(model.root);
  const entity=options.world.createTransformEntity(ownedRoot,{parent:options.parent}),generation=entity.generation;
  const boardEntity=options.world.createTransformEntity(boardTurn,{parent:entity});
  const boardGeneration=boardEntity.generation;
  // The UIKit panel is in front of the showcase model. Its empty stage aperture still catches rays, so the
  // interactive surface belongs just in front of that panel; hits are cast back onto the real board plane.
  const pickGeometry=options.onSquare?new PlaneGeometry(1,1):null;
  const pickMaterial=options.onSquare?new MeshBasicMaterial({transparent:true,opacity:.001,depthWrite:false,side:DoubleSide}):null;
  const pick=pickGeometry&&pickMaterial?new Mesh(pickGeometry,pickMaterial):null;
  let pickEntity:Entity|null=null;
  if(pick){
    pick.name='Quest match board hand target';
    pick.addEventListener('click',((event:{point:Vector3})=>{
      if(!visible||paused||disposed)return;
      boardTurn.updateWorldMatrix(true,false);
      const eye=options.world.camera.getWorldPosition(new Vector3());
      const base=boardTurn.localToWorld(new Vector3(0,STAGE_BOARD_Y,0));
      const normal=boardTurn.localToWorld(new Vector3(0,STAGE_BOARD_Y+1,0)).sub(base).normalize();
      const direction=event.point.clone().sub(eye).normalize();
      const denominator=direction.dot(normal);
      if(Math.abs(denominator)<1e-6)return;
      const distance=base.clone().sub(eye).dot(normal)/denominator;
      if(distance<=0)return;
      const local=boardTurn.worldToLocal(eye.addScaledVector(direction,distance));
      const square=questBoardSquareAt(local.x,local.z);
      if(square)options.onSquare?.(square);
    }) as never);
    pickEntity=options.world.createTransformEntity(pick,{parent:options.parent});
  }
  const markerGeometry=options.onSquare?new BoxGeometry(STAGE_SQUARE*.78,.002,STAGE_SQUARE*.78):null;
  const selectedMaterial=options.onSquare?new MeshBasicMaterial({color:0xe3b04b,transparent:true,opacity:.55,depthWrite:false}):null;
  const legalMaterial=options.onSquare?new MeshBasicMaterial({color:0x66bfba,transparent:true,opacity:.44,depthWrite:false}):null;
  const selectedMarker=markerGeometry&&selectedMaterial?new Mesh(markerGeometry,selectedMaterial):null;
  const legalMarkers=markerGeometry&&legalMaterial?new InstancedMesh(markerGeometry,legalMaterial,32):null;
  if(selectedMarker){selectedMarker.visible=false;boardTurn.add(selectedMarker);}
  if(legalMarkers){legalMarkers.count=0;boardTurn.add(legalMarkers);}
  const presentation=createQuestStagePresentation();
  let presentationEntity:Entity;
  try{presentationEntity=options.world.createTransformEntity(presentation.root,{parent:options.parent});}
  catch(error){presentation.dispose();model.dispose();if(entity.active&&entity.generation===generation)entity.dispose({disposeResources:false});throw error;}
  const presentationGeneration=presentationEntity.generation;let presentationView:'battle'|'arena'='battle';
  let comfort:QuestStageComfort={panelDistance:1.5,panelHeight:0,posture:'seated',textScale:100};
  let prewarmTarget:QuestStagePrewarmTarget|null=null;
  // The model root stays visible inside the hidden table anchor, so its own lights are counted as they will be when the
  // stage shows; the presentation backing is an unlit shader. Programs are prepared, not drawn.
  const compile=(target:QuestStagePrewarmTarget)=>Promise.all([
    target.renderer.compileAsync(model.root,target.camera,target.scene as never),
    target.renderer.compileAsync(presentation.root,target.camera,target.scene as never),
  ]).then(()=>undefined);
  let support=stageFitPoints(model.graph.blueprint),placement=fitQuestStage(support,comfort);
  let backing=placeQuestStageBacking(support,placement,comfort,false);
  const placePresentation=()=>{backing=placeQuestStageBacking(support,placement,comfort,presentationView==='arena');presentation.place(backing);};
  let matchArena:Object3D|null=null;
  const hideOriginalDisplay=()=>{
    if(!matchArena)return;
    model.backdrop.visible=false;
    for(const child of model.root.children)if((child as Mesh).isMesh && !/^(Chess |Last move |King in check)/.test(child.name))child.visible=false;
  };
  const placePick=()=>{
    if(!pick)return;
    const depth=Math.max(1.0,(comfort.panelDistance??1.5)-.06),c=Math.cos(placement.tilt),s=Math.sin(placement.tilt);
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const x of [-.4,.4])for(const z of [-.4,.4]){
      const y=STAGE_BOARD_Y+.008;
      const worldZ=placement.position[2]+placement.scale*(y*s+z*c),ratio=depth/-worldZ;
      const px=(placement.position[0]+placement.scale*x)*ratio;
      const py=(placement.position[1]+placement.scale*(y*c-z*s))*ratio;
      minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
    }
    pick.position.set((minX+maxX)/2,(minY+maxY)/2,-depth);
    pick.scale.set(maxX-minX,maxY-minY,1);
  };
  const applyPose=()=>{
    placement=fitQuestStage(support,comfort);
    ownedRoot.position.set(...placement.position);ownedRoot.rotation.x=placement.tilt;ownedRoot.scale.setScalar(placement.scale);
    // Decorative support is included in the same proven plane/frustum fit.
    model.backdrop.scale.set(...QUEST_STAGE_BACKDROP.scale);model.backdrop.position.set(...QUEST_STAGE_BACKDROP.position);placePresentation();placePick();
  };
  model.graph.setReducedMotion(reducedMotion);applyPose();
  return {
    attachMatchArena(root:Object3D,sky:Texture){
      if(disposed)return;
      matchArena?.removeFromParent();matchArena=root;boardTurn.add(root);presentation.setSky(sky);
      hideOriginalDisplay();
    },
    setFlipped(value:boolean){boardTurn.rotation.y=value?Math.PI:0;},
    setSelection(square:string|null,targets:readonly string[]){
      if(selectedMarker){selectedMarker.visible=!!square;if(square){const[x,z]=squarePosition(square);selectedMarker.position.set(x,STAGE_BOARD_Y+.011,z);}}
      if(legalMarkers){const matrix=new Matrix4();legalMarkers.count=Math.min(targets.length,32);for(let i=0;i<legalMarkers.count;i++){const[x,z]=squarePosition(targets[i]);matrix.makeTranslation(x,STAGE_BOARD_Y+.011,z);legalMarkers.setMatrixAt(i,matrix);}legalMarkers.instanceMatrix.needsUpdate=true;}
    },
    setFrame(value:ShowcaseFrame|null){if(disposed)return;frame=value;model.graph.setFrame(value);},
    setArena(index:number){if(disposed)return;arena=index;model.graph.setArena(index);presentation.setArena(index);},
    setView(view:StageView){if(disposed)return;const next=view==='arena'?'arena':'battle';if(next!==presentationView){presentationView=next;placePresentation();}},
    setComfort(value:QuestStageComfort){
      if(disposed)return;comfort={...comfort,...value};
      if(value.quality&&value.quality!==quality){
        quality=value.quality;boardTurn.remove(model.root);model.dispose();model=createShowcaseModel(quality);boardTurn.add(model.root);support=stageFitPoints(model.graph.blueprint);hideOriginalDisplay();
        // A new quality builds new materials: prepare them too, off the frame, before the stage is next seen (Q-12).
        if(prewarmTarget)void compile(prewarmTarget).catch(()=>{});
      }
      if(value.reducedMotion!==undefined)reducedMotion=value.reducedMotion;
      model.graph.setReducedMotion(reducedMotion);model.graph.setFrame(frame);model.graph.setArena(arena);model.graph.setPaused(paused);model.update(0,reducedMotion);applyPose();
    },
    /**
     * Compiles every shader of the stage before its first view (Q-12): ten surface materials with their own program
     * keys, the motes and the backing would otherwise all compile in the first frame that draws them. compileAsync
     * waits on KHR_parallel_shader_compile where the browser has it, so the menu keeps drawing meanwhile.
     */
    async prewarm(target:QuestStagePrewarmTarget){if(disposed)return;prewarmTarget=target;await compile(target);},
    setPaused(value:boolean){paused=value;model.graph.setPaused(value);if(pickEntity){if(value)pickEntity.removeComponent(RayInteractable).removeComponent(PokeInteractable);else if(visible)pickEntity.addComponent(RayInteractable).addComponent(PokeInteractable);}},
    setVisible(value:boolean){visible=value;ownedRoot.visible=value;presentation.root.visible=value;if(pick)pick.visible=value;if(pickEntity){if(value&&!paused)pickEntity.addComponent(RayInteractable).addComponent(PokeInteractable);else pickEntity.removeComponent(RayInteractable).removeComponent(PokeInteractable);}},
    update(delta:number,_time?:number){if(!disposed&&visible&&!paused)model.update(delta,reducedMotion);},
    getStats(){const stats=model.graph.getStats();return {...stats,draws:stats.draws+1+(!reducedMotion&&quality!=='low'?1:0),triangles:stats.triangles+2,presentation:{draws:1,triangles:2,depth:backing.depth,modelFarGap:backing.modelFarGap,projected:backing.projected,view:presentationView},particles:reducedMotion||quality==='low'?0:quality==='high'?56:28,placement:{x:ownedRoot.position.x,y:ownedRoot.position.y,z:ownedRoot.position.z,scale:ownedRoot.scale.x,tilt:ownedRoot.rotation.x,projected:placement.projected,margins:placement.margins,nearGap:placement.nearGap},visible,paused};},
    dispose(){if(disposed)return;disposed=true;if(pickEntity){pickEntity.removeComponent(RayInteractable).removeComponent(PokeInteractable);pickEntity.dispose({disposeResources:false});}pickGeometry?.dispose();pickMaterial?.dispose();markerGeometry?.dispose();selectedMaterial?.dispose();legalMaterial?.dispose();presentation.dispose();model.dispose();if(presentationEntity.active&&presentationEntity.generation===presentationGeneration&&presentationEntity.object3D===presentation.root)presentationEntity.dispose({disposeResources:false});if(boardEntity.active&&boardEntity.generation===boardGeneration&&boardEntity.object3D===boardTurn)boardEntity.dispose({disposeResources:false});if(entity.active&&entity.generation===generation&&entity.object3D===ownedRoot)entity.dispose({disposeResources:false});},
  };
}
