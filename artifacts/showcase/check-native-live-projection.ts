// Read-only, independent check using captured ECS transforms; deliberately does not call the production fitter/support helper.
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { buildStageBlueprint } from '../../shared/showcase/stage-data.ts';
const path=process.argv[2]||'../artifacts/showcase/native-fit-verified/verification.json';
const packet=JSON.parse(readFileSync(path,'utf8'));
const cases=[];
for(const name of ['default100','comfort125','comfort150']){
 const sample=packet[name];assert.ok(sample?.actualTransforms?.stage&&sample.actualTransforms.menu,`${name} captured actual ECS transforms`);
 const root=sample.actualTransforms.stage.components.find((v:any)=>v.componentId==='Transform').values;
 const menu=sample.actualTransforms.menu.components.find((v:any)=>v.componentId==='Transform').values;
 assert.ok(menu.orientation.slice(0,3).every((n:number)=>Math.abs(n)<1e-7));
 const factor=menu.scale[0]/100,distance=-menu.position[2],blueprint=buildStageBlueprint(sample.state.quality);
 const q=root.orientation,scale=root.scale[0],pos=root.position;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,nearGap=Infinity,count=0;
 const project=(x:number,y:number,z:number)=>{
  // Standard quaternion-vector multiplication from the actual renderer-owned ECS orientation.
  const tx=2*(q[1]*z-q[2]*y),ty=2*(q[2]*x-q[0]*z),tz=2*(q[0]*y-q[1]*x);
  const rx=x+q[3]*tx+q[1]*tz-q[2]*ty,ry=y+q[3]*ty+q[2]*tx-q[0]*tz,rz=z+q[3]*tz+q[0]*ty-q[1]*tx;
  const wx=pos[0]+rx*scale,wy=pos[1]+ry*scale,wz=pos[2]+rz*scale;
  const u=640+(wx*distance/-wz-menu.position[0])/factor,v=360-(wy*distance/-wz-menu.position[1])/factor;
  left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);nearGap=Math.min(nearGap,-wz-distance);count++;
 };
 for(const object of blueprint.objects){
  const points=blueprint.geometries[object.geometry].positions,p=object.position||[0,0,0];
  for(let i=0;i<points.length;i+=3){let x=points[i]+p[0],y=points[i+1]+p[1],z=points[i+2]+p[2];
   if(object.backdrop){x*=.48;y=y*.18-.20;z=z*.35-.55;}project(x,y,z);
  }
 }
 // Independent authored extrema for every legal square/largest role/knight jump and bounded dust drift.
 for(const x of[-.39,.39])for(const y of[.05,.35])for(const z of[-.39,.39])project(x,y,z);
 for(const x of[-.50,.50])for(const y of[.10,.52])for(const z of[-.53,-.29])project(x,y,z);
 assert.ok(left>=116.99&&right<=813.01&&top>=199.99&&bottom<=472.01,`${name} stays in actual aperture`);
 assert.ok(nearGap>=.04498,`${name} entire support stays behind actual UI plane`);
 const reported=sample.diagnostics.stage.placement.projected;
 const delta=Math.max(Math.abs(left-reported.left),Math.abs(right-reported.right),Math.abs(top-reported.top),Math.abs(bottom-reported.bottom));assert.ok(delta<.05,'captured renderer transform matches declared fit');
 cases.push({name,quality:sample.state.quality,points:count,actualStageTransform:root,actualMenuTransform:menu,projected:{left,right,top,bottom},margins:{left:left-105,right:825-right,top:top-188,bottom:484-bottom},nearGap,reportedDeltaPixels:delta});
}
const result={passed:true,method:'Actual captured ECS transforms + independently quaternion-transformed authored geometry/all-arena background + conservative piece/dust envelopes; does not call fitQuestStage/stageFitPoints',scope:'Stationary recentered emulated viewer. No physical headset optics/comfort/performance claim.',cases};
writeFileSync('../artifacts/showcase/native-live-projection.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result.cases.map(v=>({name:v.name,projected:v.projected,nearGap:v.nearGap,margins:v.margins}))));
