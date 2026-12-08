import type { StageBlueprint } from '../../../shared/showcase/stage-data';
export const QUEST_STAGE_APERTURE={left:105,top:188,right:825,bottom:484,padding:12} as const;
export const QUEST_STAGE_TILT=.48;
export const QUEST_STAGE_BACKDROP={scale:[.48,.18,.35],position:[0,-.20,-.55]} as const;
export interface StageFitComfort {panelDistance?:number;panelHeight?:number;posture?:string;textScale?:number;}
/** Rotated support points, built once per model/quality, including animation envelopes. */
export function stageFitPoints(blueprint:StageBlueprint):Float32Array {
  const points:number[]=[],c=Math.cos(QUEST_STAGE_TILT),s=Math.sin(QUEST_STAGE_TILT);
  const add=(x:number,y:number,z:number)=>points.push(x,y*c-z*s,y*s+z*c);
  for(const object of blueprint.objects){const geometry=blueprint.geometries[object.geometry];
    for(let i=0;i<geometry.positions.length;i+=3){let x=geometry.positions[i],y=geometry.positions[i+1],z=geometry.positions[i+2];
      if(object.backdrop){x=x*QUEST_STAGE_BACKDROP.scale[0];y=y*QUEST_STAGE_BACKDROP.scale[1]+QUEST_STAGE_BACKDROP.position[1];z=z*QUEST_STAGE_BACKDROP.scale[2]+QUEST_STAGE_BACKDROP.position[2];}
      add(x,y,z);
    }
  }
  // Every legal square, largest piece and knight arc, not merely the initial rank.
  for(const x of [-.39,.39])for(const y of [.05,.35])for(const z of [-.39,.39])add(x,y,z);
  // Dust's authored envelope plus its bounded shader drift; all quality modes fit.
  for(const x of [-.50,.50])for(const y of [.10,.52])for(const z of [-.53,-.29])add(x,y,z);
  return new Float32Array(points);
}
/** Closed-form perspective fit to the real native UI plane; no camera or viewer changes. */
export function fitQuestStage(points:Float32Array,comfort:StageFitComfort){
  const distance=Number.isFinite(comfort.panelDistance)?Math.max(1.1,Math.min(2,comfort.panelDistance!)):1.5;
  const percent=Number.isFinite(comfort.textScale)?Math.max(100,Math.min(150,comfort.textScale!)):100;
  const factor=.0015*percent/100,height=Number.isFinite(comfort.panelHeight)?comfort.panelHeight!:0;
  const menuY=(comfort.posture==='standing'?-.20:-.12)+height,margin=QUEST_STAGE_APERTURE.padding;
  const left=(QUEST_STAGE_APERTURE.left+margin-640)*factor,right=(QUEST_STAGE_APERTURE.right-margin-640)*factor;
  const top=menuY+(360-QUEST_STAGE_APERTURE.top-margin)*factor,bottom=menuY+(360-QUEST_STAGE_APERTURE.bottom+margin)*factor;
  let nearest=-Infinity;for(let i=2;i<points.length;i+=3)nearest=Math.max(nearest,points[i]);
  const clearance=.045,baseDepth=distance+clearance;
  let lowerX=-Infinity,upperX=Infinity,lowerY=-Infinity,upperY=Infinity;
  for(let i=0;i<points.length;i+=3){const x=points[i],y=points[i+1],dz=nearest-points[i+2];
    lowerX=Math.max(lowerX,left*dz/distance-x);upperX=Math.min(upperX,right*dz/distance-x);
    lowerY=Math.max(lowerY,bottom*dz/distance-y);upperY=Math.min(upperY,top*dz/distance-y);
  }
  const fitX=lowerX>upperX?(right-left)*baseDepth/distance/(lowerX-upperX):Infinity,fitY=lowerY>upperY?(top-bottom)*baseDepth/distance/(lowerY-upperY):Infinity;
  const scale=Math.min(fitX,fitY)*.97,depth=baseDepth+scale*nearest;
  const x=(left*baseDepth/distance+scale*lowerX+right*baseDepth/distance+scale*upperX)/2;
  const y=(bottom*baseDepth/distance+scale*lowerY+top*baseDepth/distance+scale*upperY)/2;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minGap=Infinity;
  for(let i=0;i<points.length;i+=3){const z=depth-scale*points[i+2],px=(x+scale*points[i])*distance/z,py=(y+scale*points[i+1])*distance/z;
    minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);minGap=Math.min(minGap,z-distance);
  }
  const projected={left:640+minX/factor,right:640+maxX/factor,top:360-(maxY-menuY)/factor,bottom:360-(minY-menuY)/factor};
  return {position:[x,y,-depth] as const,scale,tilt:QUEST_STAGE_TILT,nearGap:minGap,projected,
    margins:{left:projected.left-105,right:825-projected.right,top:projected.top-188,bottom:484-projected.bottom},textScale:percent,panelDistance:distance};
}

/** Separate presentation backing; excluded from the already-proven table fit. */
export function placeQuestStageBacking(points:Float32Array,fit:ReturnType<typeof fitQuestStage>,comfort:StageFitComfort,arena:boolean){
  let farDepth=0;for(let i=2;i<points.length;i+=3)farDepth=Math.max(farDepth,-fit.position[2]-fit.scale*points[i]);
  const depth=farDepth+.05,ratio=depth/fit.panelDistance,unit=.0015*fit.textScale/100;
  const height=arena?334:296,menuY=(comfort.posture==='standing'?-.20:-.12)+(Number.isFinite(comfort.panelHeight)?comfort.panelHeight!:0);
  const uiWidth=720*unit,uiHeight=height*unit,cx=-175*unit,cy=menuY+(360-188-height/2)*unit;
  const width=uiWidth*ratio+.60,worldHeight=uiHeight*ratio+.40,x=cx*ratio,y=cy*ratio;
  return {position:[x,y,-depth] as const,width,height:worldHeight,portalZ:depth-fit.panelDistance,depth,modelFarGap:depth-farDepth,
    clip:[(cx-uiWidth/2-x)/width,(cy-uiHeight/2-y)/worldHeight,(cx+uiWidth/2-x)/width,(cy+uiHeight/2-y)/worldHeight] as const,
    uvScale:[width/(uiWidth*ratio),worldHeight/(uiHeight*ratio)] as const,
    projected:{left:105,top:188,right:825,bottom:188+height}};
}
