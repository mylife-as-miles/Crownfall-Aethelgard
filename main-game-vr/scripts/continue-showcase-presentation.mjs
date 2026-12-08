// Continue only the remaining125/150 presentation cases after a harness attempted a disabled endpoint.
import assert from 'node:assert/strict';import{mkdir,writeFile}from'node:fs/promises';import{createLegacyDriver}from'./legacy-driver.mjs';
const out='../artifacts/showcase/native-presentation-continuation';await mkdir(out,{recursive:true});const d=createLegacyDriver();
const evidence={passed:false,scope:'Same live source/session as native-presentation-verified; default group/captures retained there',startedAt:new Date().toISOString(),physicalHeadset:false,checks:[],interactions:d.interactions,cliRetries:d.cliRetries,captures:[]};
const probe=(mode='read',raw)=>d.browserRun('scripts/verify-showcase.mjs',{CROWNFALL_SHOWCASE_PROBE:mode,CROWNFALL_SHOWCASE_RAW:JSON.stringify(raw||{})});
const state=()=>d.state(),press=(id,p)=>d.menuPinch(id,p);
function capture(label){d.cli('xr','set-device-state',{state:{fov:90}});const file=`${out}/${label}.png`,frame=d.inspect('Showcase_StageFrame');assert.equal(frame.properties.pointerEvents,'none');const target=d.cli('ecs','find',{namePattern:'^Showcase stationary table anchor$',limit:1}).entities[0];evidence.captures.push({file,fov:90,activeXR:d.cli('xr','status').sessionActive,state:state(),frame,diagnostics:probe('observe').showcase,actualStageTransform:d.cli('ecs','query',{entityIndex:target.entityIndex,components:['Transform']}),metadata:d.screenshot(file)});d.cli('xr','set-device-state',{state:{fov:60}});}
let original,failure;
try{
 original=probe();d.discover();d.assertHandsOnly();assert.equal(d.cli('xr','status').sessionActive,true);assert.equal(state().textScale,125);assert.equal(state().showcasePly,0);assert.equal(state().showcaseLoad,'ready');
 evidence.disabledEndpoint=d.inspect('Showcase_First');assert.equal(evidence.disabledEndpoint.properties.pointerEvents,'none','Start is correctly disabled at ply0');
 press('Showcase_Next',s=>s.showcasePly===1);press('Showcase_First',s=>s.showcasePly===0);press('Showcase_Next',s=>s.showcasePly===1);press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));capture('quest-player125');
 evidence.checks.push('125%backing/frame presentation, disabled endpoint and real enabled Next→Start→Next/seek input pass');console.log(`PASS ${evidence.checks.at(-1)}`);
 press('Nav_Settings',s=>s.screen==='settings');press('Settings_video',s=>s.category==='video');press('Setting_Increase_1',s=>s.textScale===150);press('Setting_Increase_0',s=>s.quality==='high');press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.8)<.001);press('Setting_Increase_2',s=>Math.abs(s.panelDistance-1.2)<.001);press('Setting_4',s=>s.posture==='standing');press('Btn_Back',s=>!s.category);press('Nav_Showcase',s=>s.screen==='showcase');press('Showcase_battles',s=>s.screen==='library'&&s.showcaseLoad==='ready');
 if(state().showcasePly>0)press('Showcase_First',s=>s.showcasePly===0);press('Showcase_Next',s=>s.showcasePly===1);press('Showcase_Seek_2',s=>s.showcasePly===Math.round(s.showcaseLength/2));capture('quest-player150');
 evidence.checks.push('150%near/standing backing/frame retains proven table pose and actual transport input');console.log(`PASS ${evidence.checks.at(-1)}`);evidence.device=d.assertHandsOnly();evidence.final=state();
 try{press('Btn_Exit',s=>!s.entered&&!s.showcasePlaying);}catch(error){if(d.cli('xr','status').sessionActive||state().entered||state().showcasePlaying)throw error;evidence.exitAcknowledgement=String(error);}
 evidence.console=d.cli('browser','logs',{count:30});evidence.passed=true;
}catch(error){failure=error;evidence.failure=String(error.stack||error);try{evidence.final=state();}catch{}}
finally{if(original)try{evidence.originalStorageRestored=JSON.stringify(probe('restore',original))===JSON.stringify(original);}catch(error){evidence.restoreFailure=String(error);}evidence.finishedAt=new Date().toISOString();await writeFile(`${out}/verification.json`,JSON.stringify(evidence,null,2)+'\n');}
console.log(`${evidence.passed?'PASS':'FAIL'} presentation continuation:${evidence.checks.length}groups`);if(failure)throw failure;
