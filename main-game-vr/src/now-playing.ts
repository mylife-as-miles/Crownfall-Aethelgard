import type { MenuAudioStatus } from '../../shared/menu/audio';
import { NOW_PLAYING_COPY } from '../../shared/menu/soundtrack';

export const QUEST_NOW_PLAYING = {
  asset: 'crownfall-now-playing', path: 'ui/now-playing.uikitml', name: 'Crownfall Now Playing',
  width: 420, height: 148, holdSeconds: 5, fadeSeconds: .4,
  ids: { root: 'NowPlaying_Root', label: 'NowPlaying_Label', title: 'NowPlaying_Title', detail: 'NowPlaying_Detail' },
} as const;
export interface QuestMusicNotice { readonly sequence: number; readonly title: string; readonly detail: string }

/** A new actual playback sequence is announced once. Unsafe routes consume it;
 * returning, unmuting or resuming never manufactures a new announcement. */
export class QuestMusicNoticeState {
  current: QuestMusicNotice | null = null;
  private seen = 0;
  private elapsed = 0;
  private disposed = false;
  observe(status: Pick<MenuAudioStatus,'musicState'|'musicPlaying'|'nowPlaying'>, allowed: boolean): void {
    if(this.disposed)return;
    const playing=status.nowPlaying;
    const fresh=!!playing&&playing.sequence!==this.seen;
    // Consume at first observation even if playback and pause/visibility events
    // were batched before the adapter received the new sequence.
    if(fresh)this.seen=playing!.sequence;
    if(!playing?.playing||!status.musicPlaying||status.musicState!=='playing'||!allowed){this.current=null;return;}
    if(!fresh)return;
    this.elapsed=0;this.current={sequence:playing.sequence,title:playing.title,detail:playing.artist||NOW_PLAYING_COPY.collection};
  }
  hide(): void {this.current=null;}
  advance(delta: number, reducedMotion: boolean): number {
    if(!this.current||this.disposed)return 0;
    if(Number.isFinite(delta)&&delta>0)this.elapsed+=delta;
    if(this.elapsed<QUEST_NOW_PLAYING.holdSeconds)return 1;
    const opacity=reducedMotion?0:Math.max(0,1-(this.elapsed-QUEST_NOW_PLAYING.holdSeconds)/QUEST_NOW_PLAYING.fadeSeconds);
    if(opacity===0)this.current=null;
    return Math.round(opacity*20)/20;
  }
  dispose(): void {this.disposed=true;this.current=null;}
}

const SAFE_MENU_SCREENS=new Set(['home','play','settings','showcase']);
export function questMusicNoticeSafe(context: {
  screen: string; paused: boolean; modal: boolean; hidden: boolean; loading: boolean; legacySafe: boolean;
}): boolean {
  if(context.paused||context.modal||context.hidden||context.loading)return false;
  return SAFE_MENU_SCREENS.has(context.screen)||context.screen==='legacy'&&context.legacySafe;
}

export interface QuestMusicComfort { posture:'seated'|'standing'; textScale:number; panelHeight:number; panelDistance:number }
/** The menu notice sits below the complete menu/footer. The Ealdholt notice
 * occupies only the vacant left HUD rectangle: x100..340,y162..247; its crest,
 * inspection buttons, status, navigation and near modal tray remain clear. */
export function placeQuestMusicNotice(comfort: QuestMusicComfort, village: boolean) {
  const text=Math.max(1,Math.min(1.5,comfort.textScale/100)),d=Math.max(1.2,Math.min(1.8,comfort.panelDistance));
  if(village){
    const hudScale=.15*d/1.5*text,y=-.55+comfort.panelHeight,pitch=Math.atan2(y,d),ratio=240/QUEST_NOW_PLAYING.width;
    const localY=(330-(162+QUEST_NOW_PLAYING.height*ratio/2))/100*hudScale;
    return {x:(220-350)/100*hudScale,y:y+Math.cos(pitch)*localY,z:-d+Math.sin(pitch)*localY+.004,pitch,scale:hudScale*ratio,placement:'village-hud' as const};
  }
  const scale=.12*text,menuScale=.15*text,menuY=(comfort.posture==='seated'?-.12:-.2)+comfort.panelHeight;
  const halfHeight=QUEST_NOW_PLAYING.height/200*scale,y=menuY+(360-736)/100*menuScale-halfHeight;
  if(Math.atan2(-y+halfHeight,d)>Math.PI/4){
    // Largest text at the nearest/lower menu leaves insufficient space below
    // its footer. Only this temporary notice uses a vacant upper-right region;
    // neither the accepted menu nor the tracked view moves or shrinks.
    return{x:(760-640)/100*menuScale+QUEST_NOW_PLAYING.width/200*scale,
      y:menuY+(360-20)/100*menuScale-halfHeight,z:-d,pitch:0,scale,placement:'above-cards' as const};
  }
  return {x:(350-640)/100*menuScale,y,z:-d,pitch:0,scale,placement:'below-menu' as const};
}
