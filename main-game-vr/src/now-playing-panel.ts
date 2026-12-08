import type { Entity, UIKit, UIKitMLAsset, World } from '@iwsdk/core';
import { questText } from './ui-contract';
import { placeQuestMusicNotice, QUEST_NOW_PLAYING, type QuestMusicComfort, type QuestMusicNotice } from './now-playing';

/** One manifest-backed, noninteractive world-anchored notice. No Ray/Poke
 * component or head parenting: it cannot consume a hand or block navigation. */
export class QuestNowPlayingPanel {
  private readonly root: UIKit.Text;
  private readonly title: UIKit.Text;
  private readonly detail: UIKit.Text;
  private sequence = -1;
  private opacity = -1;
  private visible = false;
  private disposed = false;
  private readonly fades=Array.from({length:21},(_,index)=>({opacity:index/20}));
  static async create(world: World): Promise<QuestNowPlayingPanel> {
    const asset=await world.assets.instantiate<UIKitMLAsset>(QUEST_NOW_PLAYING.asset);
    asset.name=QUEST_NOW_PLAYING.name;asset.visible=false;
    const entity=world.createTransformEntity(asset,{parent:world.requireSceneEntity('experience-anchor')});
    try{return new QuestNowPlayingPanel(entity,asset);}catch(error){entity.dispose();throw error;}
  }
  private constructor(private readonly entity:Entity,private readonly asset:UIKitMLAsset){
    this.root=asset.requireElementById<UIKit.Text>(QUEST_NOW_PLAYING.ids.root);
    this.title=asset.requireElementById<UIKit.Text>(QUEST_NOW_PLAYING.ids.title);
    this.detail=asset.requireElementById<UIKit.Text>(QUEST_NOW_PLAYING.ids.detail);
    for(const name of Object.values(QUEST_NOW_PLAYING.ids))asset.requireElementById<UIKit.Text>(name).name=name;
  }
  place(comfort:QuestMusicComfort,village:boolean):void{
    if(this.disposed)return;const p=placeQuestMusicNotice(comfort,village);
    this.asset.position.set(p.x,p.y,p.z);this.asset.rotation.set(p.pitch,0,0);this.asset.scale.setScalar(p.scale);
  }
  show(notice:QuestMusicNotice|null,opacity:number):void{
    if(this.disposed)return;
    const visible=!!notice&&opacity>0;
    if(visible!==this.visible){this.visible=visible;this.asset.visible=visible;}
    if(notice&&this.sequence!==notice.sequence){
      this.sequence=notice.sequence;this.title.setProperties({text:questText(notice.title)});this.detail.setProperties({text:questText(notice.detail)});
    }
    if(opacity!==this.opacity){this.opacity=opacity;this.root.setProperties(this.fades[Math.max(0,Math.min(20,Math.round(opacity*20)))]);}
  }
  dispose():void{if(this.disposed)return;this.disposed=true;this.asset.visible=false;this.entity.dispose();}
}
