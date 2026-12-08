import type { Entity } from '@iwsdk/core';
import type { QuestLegacyEnvironment,QuestLegacyEnvironmentOptions,QuestEnvironmentQuality,QuestPosture } from '../environment-contract';
import type { LegacyEnvironmentLayout } from '../../../../shared/legacy/content/environments';
import type { LegacySceneState } from '../../../../shared/legacy/environment-contract';
import type { LandmarkId } from '../../../../shared/legacy/types';
import { QuestBannerholdEnvironment } from './environment';
import { SourceQuestEnvironment } from '../worlds/source-environment';
import { fallbackLegacyStaging } from '../legacy-staging';
import { captureEntityOwner,isCurrentEntityOwner,disposeOwnedEntity } from '../entity-owner';
import type { EntityOwner } from '../entity-owner';
import type { LegacyExplorationSnapshot, ExplorationPoint } from '../../../../shared/legacy/exploration/contract';
import { SceneExplorationController } from '../../../../shared/legacy/exploration/controller';
import { SettlementEnvironmentController } from '../../../../shared/legacy/environment/settlement/controller';
import type { SettlementSnapshot,SettlementTool } from '../../../../shared/legacy/settlement/contract';
import type { QuestWalkComfort } from '../quest-walk';
export class CollectionQuestEnvironment implements QuestLegacyEnvironment {
  private focus:LandmarkId|null=null;private highlight:LandmarkId|null=null;
  private current:QuestLegacyEnvironment|null=null;private owner:EntityOwner|null=null;private layout:LegacyEnvironmentLayout;
  private parentOwner:EntityOwner;private pending=new Set<{environment:QuestLegacyEnvironment;owner:EntityOwner}>();
  private visible=false;private paused=false;private disposed=false;private token=0;
  private explorationEnabled=false;private walkComfort:QuestWalkComfort|null=null;private explorationUnsubscribe:(()=>void)|null=null;
  private explorationListeners=new Set<(snapshot:LegacyExplorationSnapshot)=>void>();
  private settlementListeners=new Set<(snapshot:SettlementSnapshot)=>void>();private settlementUnsubscribe:(()=>void)|null=null;private settlementFallback:SettlementEnvironmentController;private fallback:SceneExplorationController;
  constructor(private options:QuestLegacyEnvironmentOptions){this.layout=options.layout??'bannerhold';this.parentOwner=captureEntityOwner(options.parent);this.fallback=new SceneExplorationController(options.state);this.settlementFallback=new SettlementEnvironmentController(options.state,this.layout,null);}
  async init(){await this.load(this.layout);}
  private async load(layout:LegacyEnvironmentLayout){
    if(this.disposed||!isCurrentEntityOwner(this.parentOwner))throw Error('Environment creation cancelled');
    const token=++this.token;
    const owner=this.options.world.createTransformEntity(undefined,{parent:this.options.parent});owner.object3D!.name='Crownfall world / '+layout;owner.object3D!.visible=false;this.current?.setVisible(false);
    const ownerRef=captureEntityOwner(owner);const options={...this.options,layout,parent:owner};
    let next:QuestBannerholdEnvironment|SourceQuestEnvironment|null=null;
    let attempt:{environment:QuestLegacyEnvironment;owner:EntityOwner}|null=null;
    try{
      next=layout==='bannerhold'?new QuestBannerholdEnvironment(options):new SourceQuestEnvironment(options);next.setVisible(false);
      attempt={environment:next,owner:ownerRef};this.pending.add(attempt);
      await next.init();if(this.disposed||token!==this.token||!isCurrentEntityOwner(ownerRef)||!isCurrentEntityOwner(this.parentOwner)){next.dispose();disposeOwnedEntity(ownerRef);return;}
      next.setState(this.options.state);next.setQuality(this.options.quality);next.setPosture(this.options.posture);next.setReducedMotion(this.options.reducedMotion);next.setPaused(this.paused);next.focusLandmark(this.focus);next.highlightLandmark(this.highlight);
      const member=this.current?.getExplorationSnapshot?.().selectedMemberId;next.setExplorationEnabled?.(this.explorationEnabled);if(member)next.setExplorationMember?.(member);if(this.walkComfort)(next as QuestLegacyEnvironment).setWalkComfort?.(this.walkComfort);
      this.explorationUnsubscribe?.();this.current?.dispose();if(this.owner)disposeOwnedEntity(this.owner);this.current=next;this.owner=ownerRef;this.layout=layout;ownerRef.object.visible=true;next.setVisible(this.visible);
      this.explorationUnsubscribe=next.subscribeExploration?.(snapshot=>{for(const listener of this.explorationListeners)listener(snapshot);})??null;
      this.settlementUnsubscribe?.();this.settlementUnsubscribe=next.subscribeSettlement?.(snapshot=>{for(const listener of this.settlementListeners)listener(snapshot);})??null;
    }catch(e){try{next?.dispose();}finally{disposeOwnedEntity(ownerRef);if(!this.disposed&&token===this.token&&isCurrentEntityOwner(this.parentOwner))this.current?.setVisible(this.visible);}throw e;}
    finally{if(attempt)this.pending.delete(attempt);}
  }
  async setLayout(layout:LegacyEnvironmentLayout){if(layout!==this.layout)await this.load(layout);}
  getSettlementSnapshot(){return this.current?.getSettlementSnapshot?.()??this.settlementFallback.getSettlementSnapshot();}
  getSettlementRenderInfo(){return this.current?.getSettlementRenderInfo?.()??{placements:[],preview:null};}
  getSettlementSourceInfo(){return this.current?.getSettlementSourceInfo?.()??null;}
  subscribeSettlement(listener:(snapshot:SettlementSnapshot)=>void){this.settlementListeners.add(listener);listener(this.getSettlementSnapshot());return()=>{this.settlementListeners.delete(listener);};}
  setSettlementTool(tool:SettlementTool|null){return this.current?.setSettlementTool?.(tool)??false;}
  setSettlementCursor(x:number,z:number){return this.current?.setSettlementCursor?.(x,z)??false;}
  moveSettlementCursor(dx:number,dz:number){return this.current?.moveSettlementCursor?.(dx,dz)??false;}
  rotateSettlementPreview(){return this.current?.rotateSettlementPreview?.()??false;}
  commitSettlementPlacement(){return this.current?.commitSettlementPlacement?.()??false;}
  cancelSettlementPlacement(){this.current?.cancelSettlementPlacement?.();}
  selectSettlementPlacement(id:string|null){return this.current?.selectSettlementPlacement?.(id)??false;}
  deleteSettlementPlacement(id?:string){return this.current?.deleteSettlementPlacement?.(id)??false;}
  getExplorationSnapshot(){return this.current?.getExplorationSnapshot?.()??this.fallback.getSnapshot();}
  setExplorationMember(id:string){return this.current?.setExplorationMember?.(id)??false;}
  travelToLandmark(id:LandmarkId){return this.current?.travelToLandmark?.(id)??false;}
  moveToPoint(point:ExplorationPoint){return this.current?.moveToPoint?.(point)??false;}
  fastTravelToLandmark(id:LandmarkId){return this.current?.fastTravelToLandmark?.(id)??false;}
  cancelTravel(){this.current?.cancelTravel?.();}
  setWalkMode(active:boolean){return this.current?.setWalkMode?.(active)??false;}
  /** Development: the current environment's walk-mode diagnostics, if it has walk mode. */
  walkDebug(){return (this.current as {debugInfo?:()=>{walk?:unknown}}|null)?.debugInfo?.().walk??null;}
  setWalkComfort(comfort:QuestWalkComfort){this.walkComfort=comfort;this.current?.setWalkComfort?.(comfort);}
  setExplorationEnabled(enabled:boolean){this.explorationEnabled=enabled;this.current?.setExplorationEnabled?.(enabled);}
  subscribeExploration(listener:(snapshot:LegacyExplorationSnapshot)=>void){this.explorationListeners.add(listener);listener(this.getExplorationSnapshot());return()=>{this.explorationListeners.delete(listener);};}
  setState(v:LegacySceneState){this.options.state=v;this.current?.setState(v);}
  setVisible(v:boolean){this.visible=v;this.current?.setVisible(v);}
  setPaused(v:boolean){this.paused=v;this.current?.setPaused(v);}
  setQuality(v:QuestEnvironmentQuality){this.options.quality=v;this.current?.setQuality(v);}
  setPosture(v:QuestPosture){this.options.posture=v;this.current?.setPosture(v);}
  setReducedMotion(v:boolean){this.options.reducedMotion=v;this.current?.setReducedMotion(v);}
  focusLandmark(v:LandmarkId|null){this.focus=v;this.current?.focusLandmark(v);}
  highlightLandmark(v:LandmarkId|null){this.highlight=v;this.current?.highlightLandmark(v);}
  getLandmarks(){return this.current?.getLandmarks()??[];}
  getStaging(){return this.current?.getStaging()??fallbackLegacyStaging(this.options.posture);}
  getStats(){return this.current?.getStats()??{triangles:0,drawCalls:0,geometries:0,textures:0,frameTimesMs:[]};}
  update(delta:number,time:number){this.current?.update(delta,time);}
  dispose(){if(this.disposed)return;this.disposed=true;this.token++;this.explorationUnsubscribe?.();this.explorationListeners.clear();this.fallback.dispose();this.settlementUnsubscribe?.();this.settlementListeners.clear();this.settlementFallback.dispose();for(const attempt of this.pending){attempt.environment.dispose();disposeOwnedEntity(attempt.owner);}this.pending.clear();this.current?.dispose();this.current=null;if(this.owner)disposeOwnedEntity(this.owner);}
}
