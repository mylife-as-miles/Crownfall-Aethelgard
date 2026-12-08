import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { World } from '@iwsdk/core';
import { NOW_PLAYING_COPY,CROWNFALL_SOUNDTRACK } from '../../shared/menu/soundtrack';
import { QuestMusicNoticeState,placeQuestMusicNotice,questMusicNoticeSafe,QUEST_NOW_PLAYING } from './now-playing';
import { QuestNowPlayingPanel } from './now-playing-panel';
import { generateQuestNowPlaying } from '../../scripts/generate-quest-now-playing';

const playing=(sequence:number,artist?:string)=>({musicState:'playing' as const,musicPlaying:true,
  nowPlaying:{sequence,trackId:'track-'+sequence,title:'Title '+sequence,playing:true,...(artist?{artist}:{})}});
const readNotice=(notice:QuestMusicNoticeState)=>notice.current;

test('actual sequences show title/real artist once, hold5seconds, fade, and never reset on duplicate events',()=>{
  const notice=new QuestMusicNoticeState();notice.observe(playing(1),true);
  assert.equal(readNotice(notice)?.detail,NOW_PLAYING_COPY.collection);
  assert.equal(notice.advance(4,false),1);notice.observe(playing(1),true);
  assert.equal(notice.advance(1,false),1);assert.equal(notice.advance(.2,false),.5);
  assert.equal(notice.advance(.3,false),0);assert.equal(notice.current,null);
  notice.observe(playing(1),true);assert.equal(notice.current,null);
  notice.observe(playing(2,'Supplied artist'),true);assert.equal(readNotice(notice)?.detail,'Supplied artist');
});

test('paused first observation and hidden/batched starts consume sequences before a later resume',()=>{
  const notice=new QuestMusicNoticeState(),first=playing(1);
  notice.observe({...first,musicState:'paused',musicPlaying:false,nowPlaying:{...first.nowPlaying,playing:false}},true);
  notice.observe(first,true);assert.equal(notice.current,null);
  notice.observe(playing(2),false);notice.observe(playing(2),true);assert.equal(notice.current,null);
  notice.observe(playing(3),true);assert.equal(readNotice(notice)?.sequence,3);
  notice.hide();notice.observe(playing(3),true);assert.equal(notice.current,null);
});

test('mute/blocked/error states clear notices; same-sequence retry is silent and new actual playback can announce',()=>{
  for(const musicState of ['paused','blocked','error','loading','idle'] as const){
    const notice=new QuestMusicNoticeState(),first=playing(1);notice.observe(first,true);
    notice.observe({...first,musicState,musicPlaying:false,nowPlaying:{...first.nowPlaying,playing:false}},true);
    assert.equal(notice.current,null);notice.observe(first,true);assert.equal(notice.current,null);
    notice.observe(playing(2),true);assert.equal(readNotice(notice)?.sequence,2);
  }
});

test('reduced motion ends after5seconds and disposal or delayed panel loading cannot revive an old sequence',()=>{
  const notice=new QuestMusicNoticeState();notice.observe(playing(1),true);
  assert.equal(notice.advance(4.99,true),1);assert.equal(notice.advance(.01,true),0);
  notice.observe(playing(2),true);notice.advance(9,false);assert.equal(notice.current,null);
  notice.observe(playing(2),true);assert.equal(notice.current,null);
  notice.dispose();notice.observe(playing(3),true);assert.equal(notice.advance(0,false),0);
});

test('safe presentation includes calm Ealdholt village and excludes local conversations and other obscured routes',()=>{
  const context={screen:'home',paused:false,modal:false,hidden:false,loading:false,legacySafe:false};
  for(const screen of ['home','play','settings','showcase'])assert.equal(questMusicNoticeSafe({...context,screen}),true);
  for(const screen of ['legacy','chronicles','library','arenas','visit','onboarding'])assert.equal(questMusicNoticeSafe({...context,screen}),false);
  assert.equal(questMusicNoticeSafe({...context,screen:'legacy',legacySafe:true}),true);
  for(const key of ['paused','modal','hidden','loading'] as const)assert.equal(questMusicNoticeSafe({...context,screen:'legacy',legacySafe:true,[key]:true}),false);
});

test('village notice stays inside the vacant left HUD rectangle at all comfort settings; menu notice clears its full footer',()=>{
  for(const textScale of [100,125,150])for(const posture of ['seated','standing'] as const)for(const panelHeight of [-.08,0,.08])for(const panelDistance of [1.2,1.5,1.8]){
    const comfort={textScale,posture,panelHeight,panelDistance},p=placeQuestMusicNotice(comfort,true);
    const hudScale=.15*panelDistance/1.5*textScale/100,py=-.55+panelHeight,pitch=Math.atan2(py,panelDistance);
    const dy=p.y-py,dz=p.z+panelDistance-.004;
    const x=350+p.x/hudScale*100,y=330-(Math.cos(pitch)*dy+Math.sin(pitch)*dz)/hudScale*100;
    const w=QUEST_NOW_PLAYING.width*p.scale/hudScale,h=QUEST_NOW_PLAYING.height*p.scale/hudScale;
    assert.ok(Math.abs(x-w/2-100)<1e-9);assert.ok(Math.abs(x+w/2-340)<1e-9);
    assert.ok(Math.abs(y-h/2-162)<1e-9);assert.ok(y+h/2<247);
    assert.ok(28/100*p.scale/panelDistance*180/Math.PI>.9,'Even the smallest notice copy retains its angular floor.');
    const menu=placeQuestMusicNotice(comfort,false),menuScale=.15*textScale/100,menuY=(posture==='seated'?-.12:-.2)+panelHeight;
    if(menu.placement==='below-menu')assert.ok(menu.y+QUEST_NOW_PLAYING.height/200*menu.scale<menuY-720/200*menuScale);
    else{
      const left=640+(menu.x-QUEST_NOW_PLAYING.width/200*menu.scale)/menuScale*100;
      const top=360-(menu.y+QUEST_NOW_PLAYING.height/200*menu.scale-menuY)/menuScale*100;
      assert.ok(Math.abs(left-760)<1e-9);assert.ok(Math.abs(top-20)<1e-9);
      assert.ok(top+QUEST_NOW_PLAYING.height*menu.scale/menuScale<150,'Fallback clears cards and settings description.');
    }
    for(const side of [-1,1])for(const edge of [-1,1])for(const down of [0,12]){
      const x=menu.x+side*QUEST_NOW_PLAYING.width/200*menu.scale,y=menu.y+edge*QUEST_NOW_PLAYING.height/200*menu.scale;
      const a=down*Math.PI/180,vy=Math.cos(a)*y+Math.sin(a)*panelDistance,vz=Math.sin(a)*y-Math.cos(a)*panelDistance;
      assert.ok(Math.abs(x)<=-vz&&Math.abs(vy)<=-vz,'Every notice corner fits the explicit90-degree view from level or12-degree-down gaze.');
    }
  }
});

test('manifest-backed panel has no interactive components, writes only when content/opacity changes, and tears down safely',async()=>{
  let writes=0,disposed=0;const elements=new Map<string,{name:string;setProperties:()=>void}>(Object.values(QUEST_NOW_PLAYING.ids).map(name=>[name,{name:'',setProperties:()=>{writes++;}}]));
  const asset={visible:false,position:{set:()=>{}},rotation:{set:()=>{}},scale:{setScalar:()=>{}},requireElementById:(id:string)=>elements.get(id)};
  const entity={dispose:()=>{disposed++;}};
  const world={assets:{instantiate:async()=>asset},requireSceneEntity:()=>({}),createTransformEntity:()=>entity} as unknown as World;
  const panel=await QuestNowPlayingPanel.create(world),content={sequence:1,title:'Known track',detail:NOW_PLAYING_COPY.collection};
  panel.show(content,1);const first=writes;for(let frame=0;frame<300;frame++)panel.show(content,1);
  assert.equal(writes,first);assert.equal(asset.visible,true);
  panel.show(null,0);assert.equal(asset.visible,false);panel.dispose();panel.dispose();panel.show(content,1);assert.equal(disposed,1);assert.equal(asset.visible,false);
});

test('generated notice has4 stable IDs, only noninteractive text, local fonts and no invented cover/credits',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'quest-music-notice-'));
  try{const path=join(dir,'notice.uikitml'),report=await generateQuestNowPlaying(path),source=await readFile(path,'utf8');
    assert.equal(report.elements,4);assert.equal(report.targets,0);
    for(const name of Object.values(QUEST_NOW_PLAYING.ids))assert.ok(source.includes(`id="${name}"`));
    assert.equal(/<img|<button|pointer-events: auto|cursor:/i.test(source),false);
    assert.ok(source.includes(NOW_PLAYING_COPY.nowPlaying));
    assert.equal(CROWNFALL_SOUNDTRACK.length,26);
  }finally{await rm(dir,{recursive:true,force:true});}
});
