import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStageBlueprint } from '../../../shared/showcase/stage-data';
import { fitQuestStage, placeQuestStageBacking, stageFitPoints } from './showcase-staging';

test('all native model vertices and motion envelopes stay inside aperture and behind controls at every comfort size',()=>{
  const points=stageFitPoints(buildStageBlueprint('high'));
  for(const textScale of [100,125,150])for(const panelDistance of [1.2,1.5,1.8])for(const posture of ['seated','standing'])for(const panelHeight of [-.08,0,.08]){
    const fit=fitQuestStage(points,{textScale,panelDistance,posture,panelHeight});
    assert.ok(Number.isFinite(fit.scale)&&fit.scale>0);
    assert.ok(fit.nearGap>=.044999,`near plane at ${textScale}/${panelDistance}/${posture}`);
    assert.ok(fit.projected.left>=117&&fit.projected.right<=813);
    assert.ok(fit.projected.top>=200&&fit.projected.bottom<=472);
    // Independent projection of the actual support vertices, not just the reported box.
    const unit=.0015*textScale/100,menuY=(posture==='standing'?-.2:-.12)+panelHeight;
    for(let i=0;i<points.length;i+=3){const x=fit.position[0]+fit.scale*points[i],y=fit.position[1]+fit.scale*points[i+1],z=fit.position[2]+fit.scale*points[i+2];
      assert.ok(z<=-panelDistance-.044999);
      const u=640+(x*panelDistance/-z)/unit,v=360-((y*panelDistance/-z)-menuY)/unit;
      assert.ok(u>=117-1e-6&&u<=813+1e-6&&v>=200-1e-6&&v<=472+1e-6);
    }
  }
});


test('separate native backing stays beyond all fitted geometry and clips to the actual UI aperture for either eye',()=>{
  const points=stageFitPoints(buildStageBlueprint('high'));
  for(const textScale of [100,125,150])for(const panelDistance of [1.2,1.5,1.8])for(const arena of [false,true]){
    const comfort={textScale,panelDistance,posture:'seated'},fit=fitQuestStage(points,comfort),p=placeQuestStageBacking(points,fit,comfort,arena);
    assert.ok(p.modelFarGap>=.049999);
    for(let i=2;i<points.length;i+=3)assert.ok(p.position[2]<fit.position[2]+fit.scale*points[i]-.049999);
    assert.deepEqual(p.projected,{left:105,top:188,right:825,bottom:arena?522:484});
    const unit=.0015*textScale/100;
    for(const eyeX of [-.10,-.032,.032,.10])for(const [u,v] of [[105,188],[825,188],[105,arena?522:484],[825,arena?522:484]]){
      const ui=[(u-640)*unit,-.12+(360-v)*unit,-panelDistance],t=(-p.depth)/ui[2];
      const backX=eyeX+(ui[0]-eyeX)*t,backY=ui[1]*t;
      const localX=(backX-p.position[0])/p.width,localY=(backY-p.position[1])/p.height;
      assert.ok(Math.abs(localX)<=.5&&Math.abs(localY)<=.5,'overscan covers both eyes and lean');
      const eye=[(eyeX-p.position[0])/p.width,-p.position[1]/p.height,p.depth],clipT=(p.portalZ-eye[2])/-eye[2];
      const at=[eye[0]+(localX-eye[0])*clipT,eye[1]+(localY-eye[1])*clipT];
      const expectedX=u===105?p.clip[0]:p.clip[2],expectedY=v===188?p.clip[3]:p.clip[1];
      assert.ok(Math.abs(at[0]-expectedX)<1e-8&&Math.abs(at[1]-expectedY)<1e-8);
    }
  }
});
