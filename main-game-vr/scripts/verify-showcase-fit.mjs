// Focused native placement follow-up. The full8-group functional packet is retained separately.
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createLegacyDriver,sleep } from './legacy-driver.mjs';
const out=process.env.CROWNFALL_SHOWCASE_OUT||'../artifacts/showcase/native-fit-final';
await mkdir(out,{recursive:true});
const d=createLegacyDriver();
const evidence={passed:false,scope:'Focused corrected native placement and visible-hand-control validation; full functional packet in native-corrected-final',startedAt:new Date().toISOString(),physicalHeadset:false,
  input:'Active IWER Quest3 hands; both controllers disconnected',checks:[],interactions:d.interactions,cliRetries:d.cliRetries,captures:[],
  softwareAccommodations:{requestedViewport:'640x480',framebufferScale:d.emulatorScale,mono:true,defaultCaptureFov:60,largeTextCaptureFov:90}};
const probe=(mode='read',raw)=>d.browserRun('scripts/verify-showcase.mjs',{CROWNFALL_SHOWCASE_PROBE:mode,CROWNFALL_SHOWCASE_RAW:JSON.stringify(raw||{})});
const state=()=>d.state();
const press=(id,predicate)=>d.menuPinch(id,predicate);
const note=text=>{evidence.checks.push(text);console.log(`PASS ${text}`);};
const wait=predicate=>{for(let i=0;i<30;i++){const s=state();if(predicate(s))return s;sleep(.25);}throw Error(`Expected focused state absent: ${JSON.stringify(state())}`);};
const metrics=specs=>probe('text-metrics',{items:specs.map(([id,size,weight])=>{const item=d.inspect(id);assert.equal(typeof item.text,'string',`${id} exposes real text for measurement`);return{id,text:item.text,width:item.layout.size[0],height:item.layout.size[1],size,weight,layout:item.layout};})});
function capture(name,fov){
  d.cli('xr','set-device-state',{state:{fov}});
  const file=`${out}/${name}.png`;
  evidence.captures.push({file,captureFov:fov,activeXR:d.cli('xr','status').sessionActive,state:state(),diagnostics:probe('observe').showcase,metadata:d.screenshot(file)});
  d.cli('xr','set-device-state',{state:{fov:60}});
}
function collect(label){
  const s=state();
  const inspected=['Showcase_Play','Showcase_Save','Showcase_Seek_4','Btn_Back','Btn_Pause','Btn_Recenter','Btn_Exit'].map(id=>({id,element:d.inspect(id),target:d.target(id)}));
  const text=metrics([['Showcase_Move',28,600],['Showcase_Turn',15,400],...(s.showcasePly===s.showcaseLength?[['Showcase_Result',15,400]]:[]),['Showcase_Play_Label',16,500],['Showcase_Save_Label',16,500],['Showcase_Speed_Label',16,500],['Showcase_Seek_4_Label',16,500]]);
  assert.ok(text.every(item=>item.fitsWidth));
  const stageEntity=d.cli('ecs','find',{namePattern:'^Showcase stationary table anchor$',limit:1}).entities[0];
  const menuEntity=d.cli('ecs','find',{namePattern:'^Crownfall Menu$',limit:1}).entities[0];
  const actualTransforms={stage:stageEntity?d.cli('ecs','query',{entityIndex:stageEntity.entityIndex,components:['Transform']}):null,menu:menuEntity?d.cli('ecs','query',{entityIndex:menuEntity.entityIndex,components:['Transform']}):null};
  evidence[label]={state:s,resultMeasurement:s.showcasePly===s.showcaseLength?'Terminal result measured':'Result intentionally empty before completion; measured in125/150 terminal cases',diagnostics:probe('observe').showcase,actualTransforms,inspected,text};
}
let original,failure;
try{
  original=probe();probe('empty-archive');
  d.prepareEmulation({viewport:'640x480',preferences:{quality:'medium',motion:true,showHints:true,textScale:100,panelDistance:1.5,panelHeight:'middle',posture:'seated',contrast:'standard',volume:65,musicVolume:35,sfxVolume:70,music:true,soundEffects:true},reloadIf:()=>true});
  d.discover();probe('watch-workers');d.enterXR();d.prepareHands();d.assertHandsOnly();
  if(state().paused)press('Btn_Resume',s=>!s.paused);
  if(state().screen==='onboarding')press('Btn_SkipVisit',s=>s.screen==='home');
  press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_battles',s=>s.screen==='library');
  wait(s=>s.showcaseLoad==='ready'&&s.showcaseLength>0);
  if(state().showcasePlaying)press('Showcase_Play',s=>!s.showcasePlaying);
  press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));
  const middle=state().showcasePly;
  press('Showcase_Next',s=>s.showcasePly===middle+1);press('Showcase_Previous',s=>s.showcasePly===middle);
  for(const index of[1,2,3,0])press(`Showcase_Arena_${index}`,s=>s.showcaseArena===index);
  press('Showcase_Save',s=>s.showcaseSaved&&s.showcaseReplays===1);
  press('Showcase_Archive',s=>s.showcaseView==='archive');
  const archiveText=metrics([['Showcase_ReplayTitle_0',16,600],['Showcase_ReplayDetail_0',13,400],['Showcase_Delete_0_Label',16,500],['Showcase_Reload_Label',16,500]]);assert.ok(archiveText.every(item=>item.fitsWidth));evidence.archiveText=archiveText;
  press('Showcase_Delete_0',s=>s.showcaseView==='delete');press('Showcase_DeleteCancel',s=>s.showcaseView==='archive'&&s.showcaseReplays===1);
  capture('quest-archive100',60);
  press('Showcase_Replay_0',s=>s.showcaseView==='player'&&s.showcaseLoad==='ready');
  press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));
  collect('default100');capture('quest-player100',60);
  note('Default fitted stage, actual visible transport/seek/save/archive/open/delete-cancel and all four arena controls respond to hands');
  for(const scale of[125,150]){
    press('Nav_Settings',s=>s.screen==='settings');press('Settings_video',s=>s.category==='video');
    press('Setting_Increase_1',s=>s.textScale===scale);
    if(scale===150){press('Setting_Increase_0',s=>s.quality==='high');press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.8)<.001);press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.2)<.001);press('Setting_4',s=>s.posture==='standing');}
    press('Btn_Back',s=>!s.category);press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_battles',s=>s.screen==='library'&&s.showcaseLoad==='ready');
    press('Showcase_Last',s=>s.showcasePly===s.showcaseLength);collect(`comfort${scale}`);capture(`quest-player${scale}`,90);
    press('Showcase_First',s=>s.showcasePly===0);press('Showcase_Next',s=>s.showcasePly===1);press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));
    const saveArena=state().showcaseArena===1?0:1;press(`Showcase_Arena_${saveArena}`,s=>s.showcaseArena===saveArena);press('Showcase_Save',s=>s.showcaseSaved);press('Showcase_Archive',s=>s.showcaseView==='archive');
    press('Showcase_Delete_0',s=>s.showcaseView==='delete');press('Showcase_DeleteCancel',s=>s.showcaseView==='archive');press('Showcase_Replay_0',s=>s.showcaseView==='player'&&s.showcaseLoad==='ready');
    note(`${scale}%text retains measured labels, fitted-stage capture and actual transport/save/archive/delete-cancel control`);
  }
  evidence.workers=probe('worker-stats');assert.ok(evidence.workers.records.some(x=>x.completed));assert.ok(evidence.workers.records.every(x=>x.terminated&&x.errors===0&&x.jobErrors===0));assert.ok(evidence.workers.requests.every(x=>x.status===200));
  evidence.device=d.assertHandsOnly();evidence.final=state();
  try{press('Btn_Exit',s=>!s.entered&&!s.showcasePlaying);}catch(error){if(d.cli('xr','status').sessionActive||state().entered||state().showcasePlaying)throw error;evidence.exitAcknowledgement=String(error);}
  evidence.console=d.cli('browser','logs',{count:30});evidence.passed=true;
}catch(error){failure=error;evidence.failure=String(error.stack||error);try{evidence.final=state();}catch{}}
finally{
  try{probe('restore-workers');}catch{}
  if(original)try{evidence.originalStorageRestored=JSON.stringify(probe('restore',original))===JSON.stringify(original);}catch(error){evidence.restoreFailure=String(error);}
  evidence.finishedAt=new Date().toISOString();await writeFile(`${out}/verification.json`,JSON.stringify(evidence,null,2)+'\n');
}
console.log(`${evidence.passed?'PASS':'FAIL'} focused native fit: ${evidence.checks.length}groups`);if(failure)throw failure;
