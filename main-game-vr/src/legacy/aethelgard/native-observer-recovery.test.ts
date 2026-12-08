import test from 'node:test';import assert from 'node:assert/strict';
import {EALDHOLT_VILLAGE_POPULATION as population} from '../../../../shared/legacy/aethelgard/characters/village-population';
import {createVillagePopulationRuntime,type VillagePopulationRuntime} from '../../../../shared/legacy/aethelgard/characters/village-population-runtime';
import {EMPTY_OBSERVER_SAVE,observerSaveKey,parseObserverSave,serializeObserverSave,type ObserverSave} from '../../../../shared/legacy/aethelgard/observer/observer-save';
import {createVillageBuildingDamage,settleVillageBuildingRaid,receiveBuildingAid,buildingDamageKey,type BuildingDamageBinding} from '../../../../shared/legacy/aethelgard/observer/building-damage';
import {nightlyRaidMinute} from '../../../../shared/legacy/aethelgard/observer/bandit-raid';
import {createNativeObserverRecovery,stepNativeObserverRecoveryAt,describeNativeRecovery} from './native-observer-recovery';
const world='native-recovery-world',binding:BuildingDamageBinding={catalogueId:'test-source-catalogue:quest',sourceSha256:'b'.repeat(64),profile:'quest',buildingId:'test-source-door-0',siteIndex:0};
// Reducer/identity fixtures only; no actual building or source model is certified.
const sites=[{index:0,bearing:'east' as const,buildingBinding:binding}];
function step(saved:ObserverSave,at:number,source:typeof sites|null=sites,pending=0){return stepNativeObserverRecoveryAt(saved,{worldKey:world,population,targetMinute:at,pendingPopulationMilliseconds:pending,sites:source});}
function clock(minute=480):VillagePopulationRuntime{const result=createVillagePopulationRuntime({population,confirmedEntry:true,worldKey:world,contentRevision:'test-recovery-clock',createdAt:1000000,initialDayMinute:minute,millisecondsPerWorldMinute:4000,walkingSpeedMetresPerSecond:1});assert.ok(result.ok);return result.snapshot;}
function funded(profile:'quest'|'desktop'='quest'):ObserverSave{
 const victim={...binding,profile,sourceSha256:(profile==='quest'?'b':'a').repeat(64)},outcome={worldKey:world,raidId:'raid-400-0',startMinute:400,settledMinute:480,outcome:'burned' as const,binding:victim,targetLabel:'the saved farmstead'};
 const state=receiveBuildingAid(settleVillageBuildingRaid(createVillageBuildingDamage(world,0),outcome,480),{worldKey:world,raidId:outcome.raidId,deliveredMinute:480,houseId:'house-holtmere',houseLabel:'House Holtmere',timber:12,workers:2,labourMinutes:240});
 return{...EMPTY_OBSERVER_SAVE,realm:{...EMPTY_OBSERVER_SAVE.realm,resolvedMinute:480},raidSerial:1,buildingDamage:{status:'valid',state},raidCursor:{status:'valid',state:{kind:'observer-raid-cursor',schemaVersion:1,worldKey:world,resolvedMinute:480}}};
}
test('Native migration waits for existing clock catch-up and never replays pre-adoption nights',()=>{
 const held=step(EMPTY_OBSERVER_SAVE,14400,sites,4000);assert.equal(held.status,'waiting-population');assert.equal(held.save,EMPTY_OBSERVER_SAVE);
 const adopted=step(EMPTY_OBSERVER_SAVE,14400);assert.equal(adopted.status,'ready');assert.equal(adopted.save.raidSerial,0);assert.equal(adopted.save.buildingDamage?.status,'valid');assert.equal(adopted.save.realm.resolvedMinute,14400);assert.equal(adopted.processedMinute,14400);
});
test('future nightly candidates defer intact while Native source bindings are unavailable',()=>{
 const initial=step(EMPTY_OBSERVER_SAVE,800).save;let due:number|null=null;for(let day=1;day<30&&due===null;day++)due=nightlyRaidMinute(world,day);assert.ok(due);
 const held=step(initial,due,null);assert.equal(held.status,'waiting-source');assert.equal(held.save,initial);assert.equal(held.pendingMinutes,due-800);
 const accepted=step(initial,due);assert.equal(accepted.save.raidSerial,1);assert.equal(accepted.save.raid?.startMinute,due);assert.deepEqual(accepted.save.raid?.target.buildingBinding,binding);
 const wrong=step(initial,due,[{...sites[0],buildingBinding:{...binding,profile:'desktop'}}] as typeof sites);assert.equal(wrong.status,'waiting-source');assert.equal(wrong.save,initial);
});
test('bulk and sliced multi-day catch-up agree for raids, source burns, finite aid and realm state across saves',()=>{
 const before=JSON.stringify(population),initial=step(EMPTY_OBSERVER_SAVE,800).save,target=18*1440+800;
 let bulk=initial,part=initial,rounds=0;
 do{const result=step(bulk,target);assert.notEqual(result.status,'blocked',result.error??'');bulk=parseObserverSave(serializeObserverSave(result.save),world);assert.ok(++rounds<10);if(!result.pendingMinutes)break;}while(true);
 for(let at=1100;at<target;at+=300){const result=step(part,at);assert.notEqual(result.status,'blocked',result.error??'');part=parseObserverSave(serializeObserverSave(result.save),world);}part=step(part,target).save;
 assert.ok(bulk.raidSerial>0);for(const field of['raid','raids','raidSerial','lastRaidDay','realm','buildingDamage','raidCursor'] as const)assert.deepEqual(part[field],bulk[field],field);assert.equal(JSON.stringify(population),before);
 assert.equal(bulk.buildingDamage?.status,'valid');if(bulk.buildingDamage?.status==='valid'){assert.ok(bulk.buildingDamage.state.buildings.length>0,'This deterministic test case must reach an actual bound burned outcome.');assert.ok(bulk.buildingDamage.state.crews.length>0,'The real afterRaid delivery path must fund finite visiting aid.');}
});
test('existing-population-clock adapter persists a bounded rebuild, preserves foreign source bindings, and never grants free aid',()=>{
 const data=new Map([[observerSaveKey(world),serializeObserverSave(funded())]]),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};let current=clock();
 const runtime=createNativeObserverRecovery({worldKey:world,storage,readPopulation:()=>current,readSites:()=>sites});runtime.advance();const row=runtime.snapshot().rows[0];assert.ok(row.sourceAvailable&&row.canRebuild);assert.equal(runtime.rebuild(row.key,row.crewId!).ok,true);assert.equal(runtime.rebuild(row.key,row.crewId!).ok,false);
 let state=runtime.getSave().buildingDamage;assert.equal(state?.status==='valid'?state.state.timber:-1,0);current=clock(570);runtime.advance();state=runtime.getSave().buildingDamage;assert.equal(state?.status==='valid'?state.state.buildings[0].condition:null,'sound');assert.equal(runtime.snapshot().rows.length,0);
 const restored=parseObserverSave(data.get(runtime.key)!,world);assert.deepEqual(restored.buildingDamage,state);runtime.dispose();assert.equal(runtime.snapshot().status,'disposed');assert.equal(runtime.rebuild(row.key,row.crewId!).ok,false);
 data.set(observerSaveKey(world),serializeObserverSave(funded('desktop')));const other=createNativeObserverRecovery({worldKey:world,storage,readPopulation:()=>clock(),readSites:()=>sites});other.advance();const foreign=other.snapshot().rows[0];assert.equal(foreign.sourceAvailable,false);assert.equal(foreign.canRebuild,false);assert.equal(foreign.key,buildingDamageKey({...binding,profile:'desktop',sourceSha256:'a'.repeat(64)}));const foreignBefore=JSON.stringify(other.getSave().buildingDamage);assert.equal(other.rebuild(foreign.key,foreign.crewId!).ok,false);assert.equal(JSON.stringify(other.getSave().buildingDamage),foreignBefore);other.dispose();
 const empty=createNativeObserverRecovery({worldKey:world,storage:null,readPopulation:()=>clock(),readSites:()=>sites});empty.advance();assert.equal(empty.rebuild(buildingDamageKey(binding),'free-crew').ok,false);assert.equal(empty.snapshot().rows.length,0);empty.dispose();
});
test('a source retired between UI reading and click cannot spend timber or rebuild a hidden target',()=>{
 let liveSites:typeof sites|null=sites;const data=new Map([[observerSaveKey(world),serializeObserverSave(funded())]]),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
 const runtime=createNativeObserverRecovery({worldKey:world,storage,readPopulation:()=>clock(),readSites:()=>liveSites});runtime.advance();const row=runtime.snapshot().rows[0];assert.equal(row.canRebuild,true);const before=JSON.stringify(runtime.getSave().buildingDamage);
 liveSites=null;assert.equal(runtime.snapshot().rows[0].canRebuild,false);assert.equal(runtime.rebuild(row.key,row.crewId!).ok,false);assert.equal(JSON.stringify(runtime.getSave().buildingDamage),before);
 liveSites=[];assert.equal(runtime.rebuild(row.key,row.crewId!).ok,false);assert.equal(JSON.stringify(runtime.getSave().buildingDamage),before);runtime.dispose();
});
test('invalid future JSON survives another observer save; conflicts/read failures hold commands without overwriting',()=>{
 let nested:unknown='future';for(let i=0;i<20;i++)nested={next:nested};const future={schemaVersion:9,rows:Array(4097).fill(1),nested},raw=JSON.stringify({...EMPTY_OBSERVER_SAVE,raidCursor:future});const restored=parseObserverSave(raw,world);assert.equal(restored.raidCursor?.status,'invalid');assert.deepEqual(JSON.parse(serializeObserverSave({...restored,offsetMilliseconds:42})).raidCursor,future);assert.equal(step(restored,1000).status,'blocked');
 const data=new Map([[observerSaveKey(world),serializeObserverSave(funded())]]),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
 const runtime=createNativeObserverRecovery({worldKey:world,storage,readPopulation:()=>clock(),readSites:()=>sites});runtime.advance();const row=runtime.snapshot().rows[0];data.set(runtime.key,'another writer');assert.equal(runtime.rebuild(row.key,row.crewId!).ok,false);assert.equal(runtime.snapshot().persistence,'conflict');assert.equal(data.get(runtime.key),'another writer');runtime.dispose();
 const denied=createNativeObserverRecovery({worldKey:world,storage:{getItem(){throw Error('denied');},setItem(){assert.fail('must not write');}},readPopulation:()=>clock(),readSites:()=>sites});denied.advance();assert.equal(denied.snapshot().status,'blocked');assert.equal(denied.rebuild('none','none').ok,false);denied.dispose();
});
test('tray model uses actual saved targets/costs and holds disabled work while catching up',()=>{
 let retained=serializeObserverSave(funded());const runtime=createNativeObserverRecovery({worldKey:world,storage:{getItem:()=>retained,setItem(_key,value){retained=value;}},readPopulation:()=>clock(),readSites:()=>sites});runtime.advance();const view=describeNativeRecovery(runtime.snapshot(),null);assert.ok(view.canRebuild);assert.equal(view.selectedKey,runtime.snapshot().rows[0].key);assert.match(view.reading,/12 timber.*180 worker-minutes/s);assert.equal(view.canPrevious,false);assert.equal(view.canNext,false);runtime.dispose();
});
test('future or malformed Native observer roots are preserved without disaster adoption or overwrite',()=>{
 for(const raw of ['{"version":9,"future":{"doNotLose":true}}','not-json','[]']){
  let writes=0;const runtime=createNativeObserverRecovery({worldKey:world,storage:{getItem:()=>raw,setItem(){writes++;}},readPopulation:()=>clock(),readSites:()=>sites});
  runtime.advance();assert.equal(runtime.snapshot().status,'blocked');assert.equal(runtime.snapshot().persistence,'error');assert.equal(runtime.flush(),false);assert.equal(writes,0);runtime.dispose();
 }
});
test('a Native storage write that does not retain its bytes cannot publish funded repair work',()=>{
 const raw=serializeObserverSave(funded());const runtime=createNativeObserverRecovery({worldKey:world,storage:{getItem:()=>raw,setItem(){}},readPopulation:()=>clock(),readSites:()=>sites});
 const before=runtime.getSave();runtime.advance();assert.equal(runtime.snapshot().persistence,'error');assert.equal(runtime.getSave(),before);assert.equal(runtime.rebuild(buildingDamageKey(binding),'house-holtmere').ok,false);runtime.dispose();
});
