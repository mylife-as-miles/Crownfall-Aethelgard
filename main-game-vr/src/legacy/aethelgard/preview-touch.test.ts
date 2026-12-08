import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Euler, Vector3 } from '@iwsdk/core';
import { EALDHOLT_PANEL, EALDHOLT_TOUCH, EALDHOLT_TOUCH_TARGETS, previewId } from './preview-contract';
import { placeEaldholtTouchTray } from './preview-touch';
import { generateEaldholtPreviewUI, generateEaldholtTouchUI } from '../../../../scripts/generate-ealdholt-preview-ui';
import { HOUSEHOLD_READING_COLUMNS, HOUSEHOLD_READING_LINES } from './household-activity-reading';

const comforts = [100,125,150].flatMap(textScale => (['seated','standing'] as const).flatMap(posture =>
  [-.08,0,.08].flatMap(panelHeight => [1.2,1.5,1.8].map(panelDistance => ({textScale,posture,panelHeight,panelDistance})))));
function trayPoint(x: number, y: number, comfort: typeof comforts[number]) {
  const p=placeEaldholtTouchTray(comfort);
  return new Vector3((x-EALDHOLT_TOUCH.width/2)/100,(EALDHOLT_TOUCH.height/2-y)/100,0)
    .multiplyScalar(p.scale).applyEuler(new Euler(p.pitch,0,0)).add(new Vector3(...p.position));
}
const degrees=(point: Vector3)=>Math.atan2(point.y,-point.z)*180/Math.PI;
function inView(point: Vector3, down: number) {
  const v=point.clone().applyEuler(new Euler(down*Math.PI/180,0,0));
  // Explicit 90-degree horizontal/vertical IWER projection fixture. Actual
  // runtime projection and physical Quest comfort remain separate QA gates.
  return v.z<0 && Math.abs(v.x)<=-v.z+1e-12 && Math.abs(v.y)<=-v.z+1e-12;
}

test('every near action centre is reachable from both fixed Legacy shoulder fixtures at every comfort setting',()=>{
  let maximum=0;
  for(const comfort of comforts) for(const r of EALDHOLT_TOUCH_TARGETS) {
    const point=trayPoint(r.x+r.width/2,r.y+r.height/2,comfort);
    for(const side of [-1,1]) {
      // Same explicit shoulder fixture as legacy-staging.test; never hand
      // origins or an inferred change to the tracked head/body.
      const reach=point.distanceTo(new Vector3(side*.17,-.20,.05));
      maximum=Math.max(maximum,reach); assert.ok(reach<=.72,`${r.name}: ${reach}m`);
    }
    for(const sx of [.14,.22]) for(const sy of [-.30,-.15]) for(const sz of [0,.10]) {
      const best=Math.min(...[-1,1].map(side=>point.distanceTo(new Vector3(side*sx,sy,sz))));
      assert.ok(best<.67,'The appropriate hand retains margin throughout a wider shoulder envelope.');
    }
    assert.ok(Math.min(r.width,r.height)/100*placeEaldholtTouchTray(comfort).scale>=.042-1e-12);
  }
  assert.ok(maximum>.68 && maximum<.72,'The test covers the actual extreme rather than only the tray centre.');
});

test('complete tray and compact reader fit the fixed12-degree-down view with a visible gap, without changing global reading distance',()=>{
  let gap=Infinity,needsLookDown=false;
  for(const comfort of comforts) {
    const points=[0,EALDHOLT_TOUCH.width].flatMap(x=>[0,EALDHOLT_TOUCH.height].map(y=>trayPoint(x,y,comfort)));
    for(const point of points) {
      assert.ok(inView(point,12),'Whole tray bounds fit the matched view, including enlarged text and bottom edge.');
      if(!inView(point,0)) needsLookDown=true;
      assert.ok(-point.z<.75,'The entire tray stays ahead of the complete-world clearance plane.');
    }
    // The transparent700x660 root retains the fixed reading transform; only
    // requested content occupies it, ending at the authored470-unit boundary.
    const d=comfort.panelDistance, y=-.08+comfort.panelHeight, pitch=Math.atan2(y,d);
    const scale=EALDHOLT_PANEL.scale*d/EALDHOLT_PANEL.distance*comfort.textScale/100;
    const reader=(x:number,row:number)=>new Vector3((x-350)/100,(330-row)/100,0)
      .multiplyScalar(scale).applyEuler(new Euler(pitch,0,0)).add(new Vector3(0,y,-d));
    for(const x of [0,700]) for(const row of [0,EALDHOLT_TOUCH.readingBottom]) {
      assert.ok(inView(reader(x,row),0)); assert.ok(inView(reader(x,row),12));
    }
    const top=degrees(trayPoint(280,0,comfort)), bottom=degrees(reader(350,EALDHOLT_TOUCH.readingBottom));
    gap=Math.min(gap,bottom-top);
    assert.ok(bottom-top>4,'The reader footer never overlaps the near tray.');
    assert.ok(inView(reader(350,457),0),'The disclosure note remains in view from a level head.');
  }
  assert.ok(gap>4.4); assert.equal(needsLookDown,true,'A level head naturally looks down for the near tray; no head pose is altered.');
});

test('generated tray targets are real bounded controls and active variants do not overlap',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ealdholt-touch-'));
  try {
    const path=join(dir,'touch.uikitml'),report=await generateEaldholtTouchUI(path),source=await readFile(path,'utf8');
    assert.equal(report.targets,EALDHOLT_TOUCH_TARGETS.length);assert.equal(report.minimumTouchMetres,.042);
    const ids=[...source.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
    for(const r of EALDHOLT_TOUCH_TARGETS) {
      assert.ok(source.includes(`id="${previewId(r.name)}"`));
      assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=560&&r.y+r.height<=280);
      assert.ok(source.includes(`position-left: ${r.x}; position-top: ${r.y}; width: ${r.width}; height: ${r.height};`));
    }
    const footer=['TouchHome','TouchPlay','TouchPause','TouchBack'];
    for(const names of [
      [...footer,'TouchIntroContinue','TouchIntroSkip'],
      [...footer,'TouchPreset_0','TouchPreset_1','TouchPreset_2','TouchPreset_3','TouchCustomize','TouchBannerContinue'],
      [...footer,'TouchFieldPrevious','TouchFieldNext','TouchPartPrevious','TouchPartNext','TouchEditClose','TouchBannerContinue'],
      [...footer,'TouchViews','TouchPeople','TouchCamera'],
      [...footer,'TouchViews','TouchPeople','TouchCamera','TouchInspect_overview','TouchInspect_well','TouchInspect_lakeside','TouchInspect_churchyard','TouchInspect_riverside'],
      [...footer,'TouchViews','TouchPeople','TouchCamera','TouchOrbitLeft','TouchOrbitRight','TouchResetView','TouchEditBanner','TouchTiltUp','TouchTiltDown','TouchZoomIn','TouchZoomOut'],
      [...footer,'TouchPerson_0','TouchPerson_1','TouchPerson_2','TouchActivityOpen'],
      [...footer,'TouchOption_0','TouchOption_1'],
      [...footer,'TouchFollowup'],
      [...footer,'TouchConfirmEntry','TouchConfirmBack'],
      [...footer,'TouchActivityPrevious','TouchActivityDetail','TouchActivityNext'],
      [...footer,'TouchInfo','TouchRecenter','TouchExit','TouchResume'],
      [...footer,'TouchEditBanner'],
      // Walking at life size: every context tool stays on its row, the walk's controls above it.
      [...footer,'TouchViews','TouchPeople','TouchCamera','TouchEagle','TouchWalk','TouchRebuild','TouchWalkLeave','TouchWalkTurnLeft','TouchWalkTurnRight','TouchWalkVignette','TouchWalkTurnMode'],
    ]) {
      const rects=EALDHOLT_TOUCH_TARGETS.filter(r=>names.includes(r.name));
      for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
        const a=rects[i],b=rects[j];assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
      }
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('far Info action rays from either fixed hand clear the actual near dock',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ealdholt-modal-rays-'));
  try {
    const path=join(dir,'panel.uikitml');await generateEaldholtPreviewUI(path);const source=await readFile(path,'utf8');
    const targets=['Info'].map(name=>{
      const attrs=new RegExp(`id="${previewId(name)}"[^>]+style="([^"]+)"`).exec(source)![1];
      const number=(key:string)=>Number(new RegExp(key+': ([\\d.]+)').exec(attrs)![1]);
      return {name,x:number('position-left')+number('width')/2,
        row:number('position-top')+number('height')/2+(name==='Back'?0:EALDHOLT_TOUCH.readingNavigationTop)};
    });
    for(const comfort of comforts) {
      const placement=placeEaldholtTouchTray(comfort),rotation=new Euler(placement.pitch,0,0),inverse=new Euler(-placement.pitch,0,0);
      const centre=new Vector3(...placement.position),normal=new Vector3(0,0,1).applyEuler(rotation);
      const d=comfort.panelDistance,py=-.08+comfort.panelHeight,farRotation=new Euler(Math.atan2(py,d),0,0);
      for(const target of targets) {
        const to=new Vector3((target.x-350)/100,(330-target.row)/100,0)
          .multiplyScalar(EALDHOLT_PANEL.scale*d/EALDHOLT_PANEL.distance*comfort.textScale/100)
          .applyEuler(farRotation).add(new Vector3(0,py,-d));
        for(const side of [-1,1])for(const handY of [-.30,-.10])for(const handZ of [-.10,-.35,-.40]) {
          const from=new Vector3(side*.25,handY,handZ),direction=to.clone().sub(from);
          const t=normal.dot(centre.clone().sub(from))/normal.dot(direction);
          if(t<=0||t>=1)continue;
          const p=from.addScaledVector(direction,t).sub(centre).applyEuler(inverse).multiplyScalar(100/placement.scale);
          const x=p.x+280,y=140-p.y;
          assert.ok(!EALDHOLT_TOUCH_TARGETS.some(r=>x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height),
            `${target.name}: a near control must not intercept this fixed-hand navigation ray`);
        }
      }
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('generated activity reader reserves complete role and bounded detail lines before its disclosure note', async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ealdholt-activity-reader-'));
  try {
    const path=join(dir,'panel.uikitml');await generateEaldholtPreviewUI(path);const source=await readFile(path,'utf8');
    const rectangle=(name:string)=>{
      const attrs=new RegExp(`id="${previewId(name)}"[^>]+style="([^"]+)"`).exec(source)![1];
      const number=(key:string)=>Number(new RegExp(key+': ([\\d.]+)').exec(attrs)![1]);
      return {top:number('position-top'),width:number('width'),height:number('height')};
    };
    const role=rectangle('ActivityRole'),field=rectangle('ActivityField'),body=rectangle('ActivityBody'),hint=rectangle('ActivityNote');
    assert.ok(role.height>=2*20*1.2,'Both authored role/household lines fit their own box.');
    assert.ok(role.top+role.height<=field.top,'The role lines never cross the detail label.');
    assert.ok(body.height>=HOUSEHOLD_READING_LINES*23*1.15,'The conservative reading lines fit the body height.');
    assert.ok(body.width>=HOUSEHOLD_READING_COLUMNS*23,'The column budget keeps room even for wide ASCII glyphs.');
    assert.ok(body.top+body.height<hint.top,'The detail body leaves a gap above the disclosure note.');
  } finally {await rm(dir,{recursive:true,force:true});}
});
