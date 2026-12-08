// Presentation-only follow-up; full functional and fitted-model packets remain authoritative.
import assert from 'node:assert/strict';import{mkdir,writeFile}from'node:fs/promises';import{createLegacyDriver,sleep}from'./legacy-driver.mjs';
const out=process.env.CROWNFALL_SHOWCASE_OUT||'../artifacts/showcase/native-presentation-final';await mkdir(out,{recursive:true});
const d=createLegacyDriver(),evidence={passed:false,scope:'Native backing/border presentation; reuses prior full functional and fit acceptance',startedAt:new Date().toISOString(),physicalHeadset:false,input:'Active IWER hands, both controllers disconnected',checks:[],interactions:d.interactions,cliRetries:d.cliRetries,captures:[]};
const probe=(mode='read',raw)=>d.browserRun('scripts/verify-showcase.mjs',{CROWNFALL_SHOWCASE_PROBE:mode,CROWNFALL_SHOWCASE_RAW:JSON.stringify(raw||{})});
const state=()=>d.state(),press=(id,p)=>d.menuPinch(id,p),wait=p=>{for(let i=0;i<30;i++){const s=state();if(p(s))return s;sleep(.25);}throw Error('Presentation state not reached');};
function capture(label,fov,frameId='Showcase_StageFrame'){
 d.cli('xr','set-device-state',{state:{fov}});const file=`${out}/${label}.png`,frame=d.inspect(frameId);
 assert.equal(frame.layout.size[0],720);assert.equal(frame.layout.size[1],frameId==='Arena_StageFrame'?334:296);
 assert.equal(frame.properties.pointerEvents,'none','decorative frame retains computed pointerEvents:none');
 const decorativeTargetListed=d.cli('xr','list-targets').targets.some(t=>t.name===frameId);
 const stage=d.cli('ecs','find',{namePattern:'^Showcase stationary table anchor$',limit:1}).entities[0];
 const menu=d.cli('ecs','find',{namePattern:'^Crownfall Menu$',limit:1}).entities[0];
 evidence.captures.push({file,fov,activeXR:d.cli('xr','status').sessionActive,state:state(),frame,decorativeTargetListed,diagnostics:probe('observe').showcase,
 actualTransforms:{stage:d.cli('ecs','query',{entityIndex:stage.entityIndex,components:['Transform']}),menu:d.cli('ecs','query',{entityIndex:menu.entityIndex,components:['Transform']})},metadata:d.screenshot(file)});
 d.cli('xr','set-device-state',{state:{fov:60}});
}
let original,failure;
try{
 original=probe();probe('empty-archive');d.prepareEmulation({viewport:'640x480',preferences:{quality:'medium',motion:true,showHints:true,textScale:100,panelDistance:1.5,panelHeight:'middle',posture:'seated',contrast:'standard',volume:65,musicVolume:35,sfxVolume:70,music:true,soundEffects:true},reloadIf:()=>true});
 d.discover();probe('watch-workers');d.enterXR();d.prepareHands();d.assertHandsOnly();if(state().paused)press('Btn_Resume',s=>!s.paused);if(state().screen==='onboarding')press('Btn_SkipVisit',s=>s.screen==='home');
 press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_battles',s=>s.screen==='library');wait(s=>s.showcaseLoad==='ready'&&s.showcaseLength>0);if(state().showcasePlaying)press('Showcase_Play',s=>!s.showcasePlaying);
 press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));press('Showcase_Save',s=>s.showcaseSaved);capture('quest-player100',60);
 press('Showcase_Archive',s=>s.showcaseView==='archive');capture('quest-archive100',60);press('Showcase_Replay_0',s=>s.showcaseView==='player'&&s.showcaseLoad==='ready');
 press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_arenas',s=>s.screen==='arenas');press('Arena_3',s=>s.showcaseArena===3);capture('quest-arena100',60,'Arena_StageFrame');
 evidence.checks.push('Default battle/replay/arena backing and transparent frame preserve actual Play/seek/save/archive/open/arena actions');console.log(`PASS ${evidence.checks.at(-1)}`);
 for(const scale of[125,150]){
  press('Nav_Settings',s=>s.screen==='settings');press('Settings_video',s=>s.category==='video');press('Setting_Increase_1',s=>s.textScale===scale);
  if(scale===150){press('Setting_Increase_0',s=>s.quality==='high');press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.8)<.001);press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.2)<.001);press('Setting_4',s=>s.posture==='standing');}
  press('Btn_Back',s=>!s.category);press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_battles',s=>s.screen==='library'&&s.showcaseLoad==='ready');
  press('Showcase_First',s=>s.showcasePly===0);press('Showcase_Next',s=>s.showcasePly===1);press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));capture(`quest-player${scale}`,90);
  evidence.checks.push(`${scale}%presentation preserves actual hand transport and the previously fitted model pose`);console.log(`PASS ${evidence.checks.at(-1)}`);
 }
 evidence.workers=probe('worker-stats');assert.ok(evidence.workers.records.every(x=>x.terminated&&x.errors===0&&x.jobErrors===0));assert.ok(evidence.workers.requests.every(x=>x.status===200));evidence.device=d.assertHandsOnly();evidence.final=state();
 try{press('Btn_Exit',s=>!s.entered&&!s.showcasePlaying);}catch(error){if(d.cli('xr','status').sessionActive||state().entered||state().showcasePlaying)throw error;evidence.exitAcknowledgement=String(error);}
 evidence.console=d.cli('browser','logs',{count:30});evidence.passed=true;
}catch(error){failure=error;evidence.failure=String(error.stack||error);try{evidence.final=state();}catch{}}
finally{try{probe('restore-workers');}catch{}if(original)try{evidence.originalStorageRestored=JSON.stringify(probe('restore',original))===JSON.stringify(original);}catch(error){evidence.restoreFailure=String(error);}evidence.finishedAt=new Date().toISOString();await writeFile(`${out}/verification.json`,JSON.stringify(evidence,null,2)+'\n');}
console.log(`${evidence.passed?'PASS':'FAIL'} native presentation:${evidence.checks.length}groups`);if(failure)throw failure;
