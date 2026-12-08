import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {EALDHOLT_TOUCH,EALDHOLT_TOUCH_TARGETS} from './preview-contract';
import {generateEaldholtTouchUI} from '../../../../scripts/generate-ealdholt-preview-ui';
test('rebuild controls stay on the existing hand tray with real minimum targets and a noninteractive status reading',async()=>{
 const context=['TouchViews','TouchPeople','TouchCamera','TouchRebuild'].map(name=>EALDHOLT_TOUCH_TARGETS.find(row=>row.name===name)!);
 const actions=['TouchRepairPrevious','TouchRepairNext','TouchRepairStart'].map(name=>EALDHOLT_TOUCH_TARGETS.find(row=>row.name===name)!);
 for(const target of[...context,...actions]){assert.ok(target);assert.ok(target.width>=EALDHOLT_TOUCH.minHit&&target.height>=EALDHOLT_TOUCH.minHit);assert.ok(target.x>=0&&target.y>=0&&target.x+target.width<=EALDHOLT_TOUCH.width&&target.y+target.height<=EALDHOLT_TOUCH.height);}
 for(const group of[context,actions])for(let i=1;i<group.length;i++)assert.ok(group[i-1].x+group[i-1].width<=group[i].x);
 const dir=await mkdtemp(join(tmpdir(),'crownfall-recovery-ui-'));try{const file=join(dir,'touch.uikitml');const report=await generateEaldholtTouchUI(file),source=await readFile(file,'utf8');
  for(const target of[...context,...actions]){assert.ok(source.includes(`id="Ealdholt_${target.name}"`));assert.ok(source.includes(`id="Ealdholt_${target.name}_Label"`));}
  assert.match(source,/id="Ealdholt_TouchRecoveryStatus"[^>]*display: none; pointer-events: none;/);assert.match(source,/id="Ealdholt_TouchRebuild" class="touch-button touch-context"/);assert.match(source,/No buildings need rebuilding\./);assert.equal(report.targets,EALDHOLT_TOUCH_TARGETS.length);assert.equal(report.elements,2+EALDHOLT_TOUCH_TARGETS.length*2);
 }finally{await rm(dir,{recursive:true,force:true});}
});
