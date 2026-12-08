import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeObserverRecovery,nativeRecoveryTarget,NATIVE_CATCH_UP_STEP_MINUTES} from './native-observer-recovery';
import {OBSERVER_CATCH_UP_LIMIT_MINUTES} from '../../../../shared/legacy/aethelgard/observer/observer-time';
import {EALDHOLT_VILLAGE_POPULATION as population} from '../../../../shared/legacy/aethelgard/characters/village-population';
import {createVillagePopulationRuntime,serializeVillagePopulationRuntime} from '../../../../shared/legacy/aethelgard/characters/village-population-runtime';
import type {VillageSiteLayout} from '../../../../shared/legacy/aethelgard/characters/village-site';
import {buildSourceBuildingCatalogue} from '../../../../shared/legacy/aethelgard/observer/building-damage-catalogue';
import type {BuildingDisasterProjectionSource} from '../../../../shared/legacy/aethelgard/observer/building-disaster-projection';
import {serializeObserverSave,EMPTY_OBSERVER_SAVE} from '../../../../shared/legacy/aethelgard/observer/observer-save';

// Controller contract fixtures, not production geometry/clearance or XR proof.
const worldKey='native-disaster-caller-fixture',sha='b'.repeat(64);
const catalogue=buildSourceBuildingCatalogue({sourceSha256:sha,profile:'quest',parts:[
  {id:'test-door',kind:'door',bounds:{min:[0,0,0],max:[4,2,.2]}},
  {id:'test-wall',kind:'wall',bounds:{min:[0,0,3],max:[4,2,3.2]}},
  {id:'test-roof',kind:'roof',bounds:{min:[-.2,2,-.2],max:[4.2,2.4,3.4]}},
]});
const raidSites=catalogue.sites.map(b=>({index:b.binding.siteIndex,bearing:b.bearing,buildingBinding:b.binding}));
function fixture(){
  const created=createVillagePopulationRuntime({population,confirmedEntry:true,worldKey,contentRevision:'native-disaster-caller-fixture',
    createdAt:1000000,initialDayMinute:480,millisecondsPerWorldMinute:4000,walkingSpeedMetresPerSecond:1});
  assert.ok(created.ok);
  const site=Object.freeze({profile:'quest',sourceSha256:sha,frame:'source-root-local-metres',capsule:{radius:.85,height:3.5},
    anchors:population.residents.map((r,i)=>({id:`home-${i}`,sourceActor:'test-terrain',sourceGroundPoint:[100+i*20,0,100] as const,capsuleBottomPoint:[100+i*20,0,100] as const,standingOnly:true as const})),
    routes:[],placeBindings:[],residentPlaceBindings:population.residents.map((r,i)=>({residentId:r.id,placeId:r.homePlaceId,anchorId:`home-${i}`,status:'mapped-exterior' as const}))}) as VillageSiteLayout;
  const source:BuildingDisasterProjectionSource={buildings:catalogue.buildings,site,
    frameAt:()=>({siteIdentity:'verified-test-artifact',buildings:catalogue.buildings,associations:[],incidents:[],stations:[],repairOrders:[],shelterPlaceIds:[],obstacles:[]})};
  return{canonical:created.snapshot,source};
}

test('enabled Native disasters wait for the original site without adopting or writing another simulation',()=>{
  const {canonical}=fixture(),before=serializeVillagePopulationRuntime(canonical);let writes=0;
  const recovery=createNativeObserverRecovery({worldKey,storage:{getItem:()=>null,setItem(){writes++;}},readPopulation:()=>canonical,
    readSites:()=>raidSites,readDisasterSource:()=>null});
  recovery.advance();assert.equal(recovery.snapshot().status,'waiting-source');assert.equal(writes,0);
  assert.equal(recovery.projectedPopulation(),null);assert.equal(serializeObserverSave(recovery.getSave()),serializeObserverSave(EMPTY_OBSERVER_SAVE));
  assert.deepEqual(serializeVillagePopulationRuntime(canonical),before);recovery.dispose();
});

test('Native commits one clock-linked checkpoint and retains it if its source retires',()=>{
  const {canonical,source}=fixture(),before=serializeVillagePopulationRuntime(canonical),data=new Map<string,string>();
  let available:BuildingDisasterProjectionSource|null=source;
  const recovery=createNativeObserverRecovery({worldKey,storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>{data.set(key,value);}},
    readPopulation:()=>canonical,readRequestedMilliseconds:()=>4000,readSites:()=>raidSites,readDisasterSource:()=>available});
  recovery.advance();assert.equal(recovery.snapshot().status,'ready',recovery.snapshot().error??'');
  const projected=recovery.projectedPopulation();assert.ok(projected);assert.equal(projected.clock.simulatedElapsedMilliseconds,4000);
  assert.equal(projected.clock.millisecondsPerWorldMinute,4000);assert.equal(recovery.getSave().buildingEmergency?.status,'valid');
  const fire=recovery.getSave().buildingFire;assert.equal(fire?.status==='valid'?fire.state.absoluteMinute:-1,481);
  const saved=data.get(recovery.key);assert.ok(saved);available=null;recovery.advance();
  assert.equal(recovery.snapshot().status,'waiting-source');assert.equal(recovery.projectedPopulation(),projected);assert.equal(data.get(recovery.key),saved);
  assert.deepEqual(serializeVillagePopulationRuntime(canonical),before);recovery.dispose();
});

test('Native never publishes a physical checkpoint when its atomic storage write fails',()=>{
  const {canonical,source}=fixture(),before=serializeVillagePopulationRuntime(canonical);
  const recovery=createNativeObserverRecovery({worldKey,storage:{getItem:()=>null,setItem(){throw Error('quota');}},readPopulation:()=>canonical,
    readRequestedMilliseconds:()=>4000,readSites:()=>raidSites,readDisasterSource:()=>source});
  recovery.advance();assert.equal(recovery.snapshot().status,'blocked');assert.equal(recovery.snapshot().persistence,'error');
  assert.equal(recovery.projectedPopulation(),null);assert.equal(recovery.getSave().buildingEmergency,undefined);
  assert.deepEqual(serializeVillagePopulationRuntime(canonical),before);recovery.dispose();
});

test('Native warm restore resumes the same disaster checkpoint without resetting canonical lives',()=>{
  const {canonical,source}=fixture(),data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  let requested=4000;
  const options={worldKey,storage,readPopulation:()=>canonical,readRequestedMilliseconds:()=>requested,readSites:()=>raidSites,readDisasterSource:()=>source};
  const first=createNativeObserverRecovery(options);first.advance();assert.equal(first.snapshot().status,'ready',first.snapshot().error??'');
  const checkpoint=first.getSave().buildingEmergency,bytes=data.get(first.key),canonicalBefore=serializeVillagePopulationRuntime(canonical);first.dispose();
  const restored=createNativeObserverRecovery(options);restored.advance();assert.equal(restored.snapshot().status,'ready',restored.snapshot().error??'');
  assert.deepEqual(restored.getSave().buildingEmergency,checkpoint);assert.deepEqual(JSON.parse(data.get(restored.key)!),JSON.parse(bytes!));
  requested=8000;restored.advance();assert.equal(restored.snapshot().status,'ready',restored.snapshot().error??'');
  assert.equal(restored.projectedPopulation()?.clock.simulatedElapsedMilliseconds,8000);
  assert.deepEqual(serializeVillagePopulationRuntime(canonical),canonicalBefore);restored.dispose();
});

test('Native never replays a long absence: a headset save far behind its routine clock resumes at the physical village',()=>{
  const {canonical,source}=fixture(),data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  let routine=4000;
  const options={worldKey,storage,readPopulation:()=>canonical,readRequestedMilliseconds:()=>routine,readSites:()=>raidSites,readDisasterSource:()=>source};
  const first=createNativeObserverRecovery(options);first.advance();assert.equal(first.snapshot().status,'ready',first.snapshot().error??'');first.dispose();
  // The routine clock ran on for three village days while the headset was off.
  routine=4000+3*1440*4000;
  const back=createNativeObserverRecovery(options);back.advance();
  assert.equal(back.snapshot().status,'ready',back.snapshot().error??'');
  assert.equal(back.projectedPopulation()?.clock.simulatedElapsedMilliseconds,4000,'the physical village resumes where it was');
  assert.equal(back.getSave().offsetMilliseconds,4000-routine,'the held offset is saved');
  assert.equal(JSON.parse(data.get(back.key)!).offsetMilliseconds,4000-routine);
  // From there it lives on with the routine clock, one step at a time.
  routine+=3*4000;back.advance();
  assert.equal(back.snapshot().status,'ready',back.snapshot().error??'');assert.equal(back.projectedPopulation()?.clock.simulatedElapsedMilliseconds,16000);
  back.dispose();
});

test('Native catches up a short lead in bounded steps and leaves the target alone before any physical checkpoint',()=>{
  const {canonical,source}=fixture(),data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  let routine=4000;
  const recovery=createNativeObserverRecovery({worldKey,storage,readPopulation:()=>canonical,readRequestedMilliseconds:()=>routine,readSites:()=>raidSites,readDisasterSource:()=>source});
  recovery.advance();assert.equal(recovery.snapshot().status,'ready',recovery.snapshot().error??'');
  routine=4000+10*4000;recovery.advance();
  assert.equal(recovery.snapshot().status,'catching-up');
  assert.equal(recovery.projectedPopulation()?.clock.simulatedElapsedMilliseconds,4000+NATIVE_CATCH_UP_STEP_MINUTES*4000,'one bounded step per tick');
  recovery.advance();recovery.advance();
  assert.equal(recovery.snapshot().status,'ready',recovery.snapshot().error??'');assert.equal(recovery.projectedPopulation()?.clock.simulatedElapsedMilliseconds,routine);
  assert.equal(recovery.getSave().offsetMilliseconds,0,'a lead it could live through moves no offset');
  recovery.dispose();
  // No physical checkpoint yet: the routine clock is the target as before.
  assert.deepEqual(nativeRecoveryTarget({...recovery.getSave(),buildingEmergency:undefined},5_000_000,4000),{requestedMilliseconds:5_000_000,offsetMilliseconds:0});
  assert.ok(OBSERVER_CATCH_UP_LIMIT_MINUTES*4000>10*4000);
});
