import {getVillagePopulationTime,type VillagePopulationRuntime} from '../../../../shared/legacy/aethelgard/characters/village-population-runtime';
import type {VillagePopulation} from '../../../../shared/legacy/aethelgard/characters/village-population';
import type {RaidSiteChoice,BanditRaid} from '../../../../shared/legacy/aethelgard/observer/bandit-raid';
import {startBuildingRebuild,buildingDamageKey,buildingRebuildAvailability,BUILDING_REBUILD_TIMBER,BUILDING_REBUILD_LABOUR_MINUTES,type BuildingDamageRestore} from '../../../../shared/legacy/aethelgard/observer/building-damage';
import {observerRaidWeatherOverride} from '../../../../shared/legacy/aethelgard/observer/observer-raid-observation';
import {advanceObserverRaidRecovery,observerRecoverySitesReady} from '../../../../shared/legacy/aethelgard/observer/observer-recovery-runtime';
import {EMPTY_OBSERVER_SAVE,observerSaveKey,parseObserverSave,serializeObserverSave,type ObserverSave} from '../../../../shared/legacy/aethelgard/observer/observer-save';
import {EALDHOLT_NATIVE_RECOVERY_COPY as C} from '../../../../shared/legacy/aethelgard/native-recovery-copy';
import {advanceBuildingDisasterProjection,type BuildingDisasterProjectionSource} from '../../../../shared/legacy/aethelgard/observer/building-disaster-projection';
import {buildingDisasterConditions,buildingFireIncidentId,requestLocalBuildingRebuild} from '../../../../shared/legacy/aethelgard/observer/building-disaster-session';
import {observerClockHold} from '../../../../shared/legacy/aethelgard/observer/observer-time';

/** Village minutes the physical village lives through per population tick (four a second), as Desktop's observer
 * poll does per second: a bounded step, so catching up never stalls a headset frame for many minutes of life. */
export const NATIVE_CATCH_UP_STEP_MINUTES=4;

/** The time the physical village is asked to reach: the routine village's clock plus the saved observer offset, held
 * so it never outruns the physical village (the shared Desktop rule). The routine clock runs on while the headset is
 * off; a lead the physical village could live through in moments is caught up, a larger one is not replayed: the
 * offset moves so the target is the physical village's own time. Before a physical checkpoint exists the routine
 * clock is the target, unchanged. Returns the offset to save. */
export function nativeRecoveryTarget(saved:ObserverSave,routineMilliseconds:number,millisecondsPerWorldMinute:number):{readonly requestedMilliseconds:number;readonly offsetMilliseconds:number}{
  const physical=saved.buildingEmergency?.status==='valid'?saved.buildingEmergency.state.clock.simulatedElapsedMilliseconds:null;
  if(physical===null)return{requestedMilliseconds:routineMilliseconds,offsetMilliseconds:saved.offsetMilliseconds};
  const offset=Number.isSafeInteger(saved.offsetMilliseconds)?saved.offsetMilliseconds:0;
  // Never behind the physical village (a routine clock that was reset cannot rewind the physical one).
  const requested=Math.max(physical,routineMilliseconds+offset);
  const hold=observerClockHold({requestedMilliseconds:requested,physicalMilliseconds:physical,millisecondsPerWorldMinute,speed:1,villageLive:true,stepMinutes:NATIVE_CATCH_UP_STEP_MINUTES});
  const target=hold??requested;
  return{requestedMilliseconds:target,offsetMilliseconds:target-routineMilliseconds};
}

export interface NativeRecoveryStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export interface NativeRecoveryRow {readonly key:string;readonly label:string;readonly condition:'burned'|'rebuilding';readonly labourDone:number;readonly sourceAvailable:boolean;readonly crewId:string|null;readonly canRebuild:boolean;readonly reason:string|null}
export interface NativeRecoverySnapshot {
  readonly status:'ready'|'catching-up'|'waiting-population'|'waiting-source'|'blocked'|'disposed';readonly error:string|null;
  readonly persistence:'ready'|'memory'|'error'|'conflict';readonly processedMinute:number;readonly targetMinute:number;readonly pendingMinutes:number;
  readonly damage:BuildingDamageRestore|undefined;readonly rows:readonly NativeRecoveryRow[];readonly raid:BanditRaid|null;
  readonly historicalResidents:'routine-reconstruction-no-arrival-proof'|'source-locked-physical-disaster-checkpoint';
}
export function stepNativeObserverRecovery(saved:ObserverSave,input:{worldKey:string;population:VillagePopulationRuntime;sites:readonly RaidSiteChoice[]|null}):{save:ObserverSave;status:NativeRecoverySnapshot['status'];error:string|null;processedMinute:number;targetMinute:number;pendingMinutes:number}{
  const time=getVillagePopulationTime(input.population);
  if(input.population.worldKey!==input.worldKey)return{save:saved,status:'blocked',error:'Village clock belongs to another world.',processedMinute:time.absoluteWorldMinute,targetMinute:time.absoluteWorldMinute,pendingMinutes:0};
  return advanceObserverRaidRecovery(saved,{profile:'quest',worldKey:input.worldKey,population:input.population.population,targetMinute:time.absoluteWorldMinute,pendingPopulationMilliseconds:input.population.clock.pendingMilliseconds,sites:input.sites});
}
/** The Native alias uses the same shared pure engine as Desktop. */
export function stepNativeObserverRecoveryAt(saved:ObserverSave,input:{worldKey:string;population:VillagePopulation;targetMinute:number;pendingPopulationMilliseconds:number;sites:readonly RaidSiteChoice[]|null}){return advanceObserverRaidRecovery(saved,{...input,profile:'quest'});}

/** Runtime adapter only: the caller's existing population poll drives advance.
 * No timer, independent clock, source/place binding, population mutation or
 * default repair grant. Storage conflicts preserve the prior world record. */
export function createNativeObserverRecovery(options:{worldKey:string;storage:NativeRecoveryStorage|null;readPopulation():VillagePopulationRuntime;readSites():readonly RaidSiteChoice[]|null;
  readDisasterSource?():BuildingDisasterProjectionSource|null;readRequestedMilliseconds?():number;changed?():void}){
  const key=observerSaveKey(options.worldKey);let disposed=false,expected:string|null=null,saved:ObserverSave=EMPTY_OBSERVER_SAVE;
  let persistence:NativeRecoverySnapshot['persistence']=options.storage?'ready':'memory',error:string|null=null,status:NativeRecoverySnapshot['status']='waiting-population',pendingMinutes=0,processedMinute=0,targetMinute=0;
  let projected:VillagePopulationRuntime|null=null;
  try{expected=options.storage?.getItem(key)??null;
    if(expected!==null){const raw:unknown=JSON.parse(expected);if(!raw||typeof raw!=='object'||Array.isArray(raw)||(raw as {version?:unknown}).version!==1)throw Error('Unsupported village record.');}
    saved=parseObserverSave(expected,options.worldKey);
  }catch{persistence='error';status='blocked';error='Village record could not be read; recovery is held.';}
  function publish(next:ObserverSave):boolean{
    if(disposed||persistence==='error'||persistence==='conflict')return false;
    try{const encoded=serializeObserverSave(next);if(options.storage){if(options.storage.getItem(key)!==expected){persistence='conflict';status='blocked';error='Village record changed elsewhere; reload before rebuilding.';return false;}
      if(encoded!==expected){options.storage.setItem(key,encoded);if(options.storage.getItem(key)!==encoded)throw Error('Village write did not retain the transaction.');expected=encoded;}}saved=next;return true;}
    catch{persistence='error';status='blocked';error='Village record could not be saved; recovery is held.';return false;}
  }
  function advance(){if(disposed||persistence==='error'||persistence==='conflict')return;
    try{const population=options.readPopulation(),target=getVillagePopulationTime(population).absoluteWorldMinute;
      if(population.worldKey!==options.worldKey)throw Error('Village clock belongs to another world.');
      if(options.readDisasterSource){
        const source=options.readDisasterSource();
        if(!source||source.site.profile!=='quest'){status='waiting-source';error='Disaster recovery awaits the exact Native village source.';options.changed?.();return;}
        const target=nativeRecoveryTarget(saved,options.readRequestedMilliseconds?.()??population.clock.simulatedElapsedMilliseconds,population.clock.millisecondsPerWorldMinute);
        const from=target.offsetMilliseconds===saved.offsetMilliseconds?saved:{...saved,offsetMilliseconds:target.offsetMilliseconds};
        const next=advanceBuildingDisasterProjection(from,{...source,canonical:population,requestedMilliseconds:target.requestedMilliseconds,sites:options.readSites(),maxWorldMinutes:NATIVE_CATCH_UP_STEP_MINUTES});
        if(next.save===saved||publish(next.save)){projected=next.snapshot;status=next.status;error=next.error;pendingMinutes=next.pendingMinutes;processedMinute=next.processedMinute;targetMinute=next.targetMinute;options.changed?.();}return;
      }
      if(status==='ready'&&saved.raidCursor?.status==='valid'&&saved.raidCursor.state.resolvedMinute===target&&saved.buildingDamage?.status==='valid'&&saved.buildingDamage.state.absoluteMinute===target)return;
      const next=stepNativeObserverRecovery(saved,{worldKey:options.worldKey,population,sites:options.readSites()});
      if(next.save===saved||publish(next.save)){status=next.status;error=next.error;pendingMinutes=next.pendingMinutes;processedMinute=next.processedMinute;targetMinute=next.targetMinute;options.changed?.();}
    }catch(cause){status='blocked';error=cause instanceof Error?cause.message:'Village recovery could not advance.';options.changed?.();}
  }
  function currentSourceKeys():ReadonlySet<string>{
    const keys=new Set<string>();
    try{if(options.readDisasterSource){const source=options.readDisasterSource();if(source?.site.profile==='quest')for(const b of source.buildings)keys.add(buildingDamageKey(b.binding));}
      else{const sites=options.readSites();if(observerRecoverySitesReady(sites,'quest'))for(const site of sites)keys.add(buildingDamageKey(site.buildingBinding!));}}catch{/* Retired/unavailable source owns no current visual projection. */}
    return keys;
  }
  function localRequest(buildingKey:string,workerIds?:readonly string[]){
    const source=options.readDisasterSource?.(),fire=saved.buildingFire?.status==='valid'?saved.buildingFire.state:null;
    const building=fire?.buildings.find(b=>buildingDamageKey(b.binding)===buildingKey),incident=building?buildingFireIncidentId(building):null;
    if(!source||!building||!incident)return{ok:false as const,save:saved,reason:'This source-bound fire incident is unavailable.'};
    const frame=source.frameAt(saved,fire!.absoluteMinute);if(!frame)return{ok:false as const,save:saved,reason:'Source-qualified repair stations are unavailable.'};
    const stations=source.repairStationsAt?.(saved,fire!.absoluteMinute)??frame.stations;
    const candidates=workerIds??[...new Set(stations.filter(s=>s.kind==='repair'&&s.buildingKey===buildingKey&&s.disasterId===incident).map(s=>s.residentId))];
    return requestLocalBuildingRebuild(saved,{worldKey:options.worldKey,binding:building.binding,atMinute:fire!.absoluteMinute,workerIds:candidates,population:options.readPopulation().population,buildings:source.buildings,stations});
  }
  function snapshot():NativeRecoverySnapshot{
    const damage=saved.buildingDamage,keys=currentSourceKeys(),rows:NativeRecoveryRow[]=[];
    if(damage?.status==='valid')for(const building of buildingDisasterConditions(saved)){if(building.condition==='sound')continue;const buildingKey=buildingDamageKey(building.binding);
      const fire=saved.buildingFire?.status==='valid'?saved.buildingFire.state.buildings.find(b=>buildingDamageKey(b.binding)===buildingKey):null;
      if(fire?.ignition){const result=localRequest(buildingKey);rows.push({key:buildingKey,label:building.label,condition:building.condition,labourDone:building.rebuild?.labourDone??0,sourceAvailable:keys.has(buildingKey),crewId:'local',canRebuild:keys.has(buildingKey)&&status==='ready'&&persistence!=='error'&&persistence!=='conflict'&&result.ok,reason:result.ok?null:result.reason});continue;}
      const crew=damage.state.crews.find(candidate=>buildingRebuildAvailability(damage.state,buildingKey,candidate.id).available),availability=buildingRebuildAvailability(damage.state,buildingKey,crew?.id??'');
      rows.push({key:buildingKey,label:building.label,condition:building.condition,labourDone:building.rebuild?.labourDone??0,sourceAvailable:keys.has(buildingKey),crewId:crew?.id??null,canRebuild:keys.has(buildingKey)&&status==='ready'&&persistence!=='error'&&persistence!=='conflict'&&availability.available,reason:keys.has(buildingKey)?availability.reason:'This building is not available in the current village view.'});}
    return{status,error,persistence,processedMinute,targetMinute,pendingMinutes,damage,rows,raid:saved.raid,historicalResidents:saved.buildingEmergency?.status==='valid'?'source-locked-physical-disaster-checkpoint':'routine-reconstruction-no-arrival-proof'};
  }
  function localRebuild(buildingKey:string,workerIds?:readonly string[]){advance();if(disposed||status!=='ready'||persistence==='error'||persistence==='conflict')return{ok:false,reason:error??'The village record is not ready.'};
    if(!currentSourceKeys().has(buildingKey))return{ok:false,reason:'This building is not available in the current village view.'};
    const result=localRequest(buildingKey,workerIds);if(!result.ok)return{ok:false,reason:result.reason};if(!publish(result.save))return{ok:false,reason:error??'The village record could not be saved.'};options.changed?.();return{ok:true};}
  return{key,advance,snapshot,getSave:()=>saved,projectedPopulation:()=>projected,buildingConditions:()=>buildingDisasterConditions(saved),localRebuild,environmentOverrideAt:(minute:number)=>observerRaidWeatherOverride(saved.weather,minute),rebuild(buildingKey:string,crewId:string){advance();if(disposed||status!=='ready'||persistence==='error'||persistence==='conflict'||saved.buildingDamage?.status!=='valid')return{ok:false,reason:error??'The village record is not ready.'};
    if(saved.buildingFire?.status==='valid'&&saved.buildingFire.state.buildings.some(b=>buildingDamageKey(b.binding)===buildingKey&&(b.ignition||b.rebuiltAtMinute!==null)))return localRebuild(buildingKey);
    if(!currentSourceKeys().has(buildingKey))return{ok:false,reason:'This building is not available in the current village view.'};
    const result=startBuildingRebuild(saved.buildingDamage.state,buildingKey,crewId);if(!result.ok)return{ok:false,reason:result.reason};if(!publish({...saved,buildingDamage:{status:'valid',state:result.state}}))return{ok:false,reason:error??'The village record could not be saved.'};options.changed?.();return{ok:true};},
    flush:()=>publish(saved),dispose(){if(disposed)return;disposed=true;status='disposed';}};
}

/** View model for the existing hand tray. Select actual saved victims and
 * finite delivered crews; a button never grants resources. */
export function describeNativeRecovery(snapshot:NativeRecoverySnapshot,selectedKey:string|null){
  const index=Math.max(0,snapshot.rows.findIndex(row=>row.key===selectedKey)),row=snapshot.rows[index]??null;
  const status=snapshot.status==='blocked'?C.blocked:snapshot.status==='catching-up'?C.catchingUp:snapshot.status==='waiting-source'?C.waitingSource:snapshot.status==='waiting-population'?C.catchingUp:null;
  const title=row?row.label.slice(0,64):C.noDamage;
  const detail=row?.condition==='rebuilding'?`${row.labourDone}/${BUILDING_REBUILD_LABOUR_MINUTES} ${C.workerMinutes}`:row?`${BUILDING_REBUILD_TIMBER} ${C.timber} | ${BUILDING_REBUILD_LABOUR_MINUTES} ${C.workerMinutes}`:'';
  return{selectedKey:row?.key??null,row,index,reading:status??[title,detail,snapshot.persistence==='memory'?C.memory:row&&!row.sourceAvailable?C.otherView:''].filter(Boolean).join('\n'),canRebuild:snapshot.status==='ready'&&!!row?.canRebuild,canPrevious:index>0,canNext:index<snapshot.rows.length-1};
}
