/** Lazy native Showcase adapter. No chess domain or stage code enters the menu's cold-start graph. */
import type { Entity, UIKit, UIKitMLAsset, World } from '@iwsdk/core';
import { SHOWCASE_COPY, PLAYBACK_SPEEDS } from '../../../shared/showcase/catalog';
import { ShowcaseSession } from '../../../shared/showcase/session';
import type { ReplayEntry, ShowcaseSnapshot } from '../../../shared/showcase/types';
import { CrownfallQuestState } from '../quest-components.js';
import { createQuestShowcaseStage } from './showcase-stage.js';
import { showcaseSpatialText } from './text-layout.js';
import { controlLook, controlProperties, replayRowText } from './showcase-panel-cache.js';
import { translate, type Locale } from '../../../shared/menu/localization';
import { replayHeadline } from '../../../shared/play/chronicle';

export interface ShowcaseHostActions {
  navigate(view: 'battles' | 'replays' | 'arenas'): void;
  activate(id: string): void;
  refresh(): void;
}
export interface ShowcaseHostStatus {
  locale?: Locale;
  active: boolean;
  view: 'battles' | 'replays' | 'arenas';
  entered: boolean;
  paused: boolean;
  hidden: boolean;
  obscured: boolean;
  arena: number;
}
export interface ShowcaseComfort {
  quality: 'low' | 'medium' | 'high';
  posture: 'seated' | 'standing';
  textScale: number;
  panelDistance: number;
  panelHeight: number;
  reducedMotion: boolean;
}
const PAGE_SIZE = 3;
/** Controls shown only outside the archive list; hoisted so a redraw builds no list (Q-18). */
const PLAYER_ONLY_IDS = Object.freeze(['Showcase_Save', 'Showcase_Generate', 'Showcase_Archive', 'Showcase_Count', 'Showcase_Result', ...Array.from({ length: 4 }, (_, index) => `Showcase_Arena_${index}`)]);
const SEEK_IDS = Object.freeze(Array.from({ length: 5 }, (_, index) => `Showcase_Seek_${index}`));
const ARENA_IDS = Object.freeze(Array.from({ length: 4 }, (_, index) => `Showcase_Arena_${index}`));
const ROW_IDS = Object.freeze(Array.from({ length: PAGE_SIZE }, (_, index) => Object.freeze({
  row: `Showcase_ReplayRow_${index}`, replay: `Showcase_Replay_${index}`, remove: `Showcase_Delete_${index}`,
  title: `Showcase_ReplayTitle_${index}`, detail: `Showcase_ReplayDetail_${index}`,
})));

export class QuestShowcaseExperience {
  private readonly session = new ShowcaseSession();
  private readonly stage;
  private readonly elements = new Map<string, UIKit.Text>();
  private readonly texts = new Map<string, string>();
  /** The source text and locale last drawn per label: an unchanged label skips translation and layout of its text. */
  private readonly sources = new Map<string, string>();
  private sourceLocale: Locale = 'en';
  /** Primitive keys a composed label was last built from: unchanged keys skip building its string (Q-18). */
  private readonly composedKeys = new Map<string, unknown>();
  private readonly composedDetails = new Map<string, unknown>();
  private readonly displays = new Map<string, boolean>();
  private readonly enabled = new Map<string, boolean>();
  /** Each control's last look (enabled, selected); a redraw sends a control nothing when its look holds (Q-18). */
  private readonly looks = new Map<string, number>();
  private readonly cleanup: (() => void)[] = [];
  private host: ShowcaseHostStatus = { active: false, view: 'battles', entered: false, paused: false, hidden: false, obscured: false, arena: 0 };
  private snapshot!: ShowcaseSnapshot;
  private detail = false;
  private page = 0;
  private deleteId = '';
  private alive = true;
  private suspended = false; // Match the session until the first host sync applies lifecycle suspension.
  private notice = '';
  private frameRecord = '';
  private framePly = -1;
  private selectedControl = '';
  private hoveredControl = '';
  private openingRequest = 0;
  /** How long the shader warm-up took (diagnostics). */
  private prewarmMs = 0;

  static async create(world: World, stateEntity: Entity, panel: UIKitMLAsset, actions: ShowcaseHostActions): Promise<QuestShowcaseExperience> {
    const experience = new QuestShowcaseExperience(world, stateEntity, panel, actions);
    try { experience.connect(); }
    catch (error) { experience.dispose(); throw error; }
    // While "Preparing Showcase..." shows, its shaders compile, so its first view drops no frame to them (Q-12).
    // A failure here only costs that first frame; the stage still opens.
    const started = performance.now();
    try { await experience.stage.prewarm({ renderer: world.renderer, camera: world.camera, scene: world.scene }); }
    catch (error) { console.warn('[Showcase] Shaders could not be prepared ahead of the first view.', error); }
    experience.prewarmMs = Math.round(performance.now() - started);
    return experience;
  }
  private constructor(world: World, private readonly entity: Entity, private readonly panel: UIKitMLAsset, private readonly actions: ShowcaseHostActions) {
    this.stage = createQuestShowcaseStage({ world, parent: world.requireSceneEntity('experience-anchor'), quality: 'medium', reducedMotion: false });
    this.stage.setVisible(false);
  }
  private connect(): void {
    this.bind('Showcase_First', () => this.session.seek(0));
    this.bind('Showcase_Previous', () => this.session.step(-1));
    this.bind('Showcase_Play', () => { if (this.canRun()) this.session.toggle(); });
    this.bind('Showcase_Next', () => this.session.step(1));
    this.bind('Showcase_Last', () => this.session.seek(this.snapshot.record?.plies || 0));
    this.bind('Showcase_Speed', () => this.session.setSpeed(PLAYBACK_SPEEDS[(PLAYBACK_SPEEDS.indexOf(this.snapshot.speed) + 1) % PLAYBACK_SPEEDS.length]));
    this.bind('Showcase_Save', () => { this.notice = this.session.save().message; this.render(); });
    this.bind('Showcase_Generate', () => this.generate());
    this.bind('Showcase_Create', () => { this.detail = true; this.actions.navigate('battles'); this.generate(); });
    this.bind('Showcase_Archive', () => { this.detail = false; this.actions.navigate('replays'); });
    this.bind('Showcase_Reload', () => { this.session.pause(); void this.session.reloadArchive().then(result => { if (this.alive) { this.notice = result.message; this.render(); } }); });
    this.bind('Showcase_PagePrevious', () => { this.page = Math.max(0, this.page - 1); this.render(); });
    this.bind('Showcase_PageNext', () => { this.page = Math.min(this.pages() - 1, this.page + 1); this.render(); });
    this.bind('Showcase_DeleteCancel', () => { this.deleteId = ''; this.render(); });
    this.bind('Showcase_DeleteConfirm', () => {
      if (!this.deleteId) return;
      const result = this.session.removeReplay(this.deleteId);
      this.notice = result.message;
      if (result.ok) this.deleteId = ''; this.page = Math.min(this.page, this.pages() - 1); this.render();
    });
    this.bind('Showcase_Retry', () => this.generate());
    for (let index = 0; index < 5; index++) this.bind(`Showcase_Seek_${index}`, () => this.session.seek(Math.round((this.snapshot.record?.plies || 0) * index / 4)));
    for (let index = 0; index < 4; index++) this.bind(`Showcase_Arena_${index}`, () => this.session.setArena(index));
    for (let index = 0; index < PAGE_SIZE; index++) {
      this.bind(`Showcase_Replay_${index}`, () => { const entry = this.entry(index); if (entry) this.open(entry); });
      this.bind(`Showcase_Delete_${index}`, () => {
        const entry = this.entry(index);
        if (entry) { this.deleteId = entry.id; this.notice = ''; this.session.pause(); this.selectedControl = 'Showcase_DeleteCancel'; this.render(); }
      });
    }
    this.cleanup.push(this.session.subscribe(snapshot => {
      if (!this.alive) return;
      this.snapshot = snapshot;
      this.stage.setArena(snapshot.arena);
      const record = snapshot.record?.id || '';
      if (snapshot.frame && (this.frameRecord !== record || this.framePly !== snapshot.ply)) {
        this.frameRecord = record; this.framePly = snapshot.ply; this.stage.setFrame(snapshot.frame);
      }
      this.render();
    }));
  }
  private element(id: string): UIKit.Text {
    let element = this.elements.get(id);
    if (!element) { element = this.panel.requireElementById<UIKit.Text>(id); element.name = id; this.elements.set(id, element); }
    return element;
  }
  /** A language change redraws every label: the source and composed caches are dropped. */
  private checkLocale(): Locale {
    const locale = this.host.locale ?? 'en';
    if (locale !== this.sourceLocale) { this.sourceLocale = locale; this.sources.clear(); this.composedKeys.clear(); this.composedDetails.clear(); }
    return locale;
  }
  private text(id: string, source: string): void {
    const locale = this.checkLocale();
    if (this.sources.get(id) === source) return;
    this.sources.set(id, source);
    const value = showcaseSpatialText(translate(source, locale)); if (this.texts.get(id) === value) return;
    this.texts.set(id, value); this.element(id).setProperties({ text: value });
  }
  /**
   * Whether a label composed from up to two values needs building: false while they hold, so an unchanged label
   * builds no string and no closure (Q-18). The caller then builds and draws it with text().
   */
  private stale(id: string, key: unknown, detail: unknown): boolean {
    this.checkLocale();
    if (this.composedKeys.has(id) && Object.is(this.composedKeys.get(id), key) && Object.is(this.composedDetails.get(id), detail)) return false;
    this.composedKeys.set(id, key); this.composedDetails.set(id, detail);
    return true;
  }
  private display(id: string, show: boolean, interactive = true): void {
    if (this.displays.get(id) === show) return;
    this.displays.set(id, show); this.element(id).setProperties({ display: show ? 'flex' : 'none', pointerEvents: show && interactive ? 'auto' : 'none' });
  }
  private control(id: string, enabled: boolean, selected = false): void {
    this.enabled.set(id, enabled);
    const look = controlLook(enabled, selected || enabled && this.hoveredControl === id);
    if (this.looks.get(id) === look) return;
    this.looks.set(id, look); this.element(id).setProperties(controlProperties(look));
  }
  private bind(id: string, action: () => void): void {
    const element = this.element(id);
    const activate = () => {
      if (!this.alive || !this.host.active || this.host.paused || this.host.obscured || this.enabled.get(id) === false || !this.accepts(id)) return;
      this.selectedControl = id; this.actions.activate(id); action(); this.actions.refresh(); this.writeState();
    };
    element.addEventListener('click', activate);
    element.setProperties({ onHoverChange: (hover: boolean) => {
      if (!this.host.active || !this.accepts(id) || this.enabled.get(id) === false) return;
      this.hoveredControl = hover ? id : this.hoveredControl === id ? '' : this.hoveredControl;
      if (hover) this.selectedControl = id;
      this.render();
    } });
    this.cleanup.push(() => { element.removeEventListener('click', activate); element.setProperties({ onHoverChange: undefined }); });
  }
  private accepts(id: string): boolean {
    if (this.deleteId) return id === 'Showcase_DeleteCancel' || id === 'Showcase_DeleteConfirm';
    if (this.host.view === 'arenas') return false;
    const archiveControl = /^Showcase_(Replay_|Delete_|Page|Create|Reload)/.test(id);
    return this.host.view === 'replays' && !this.detail ? archiveControl || /^Showcase_(First|Previous|Play|Next|Last|Speed|Seek_)/.test(id) : !archiveControl;
  }
  private canRun(): boolean { return this.host.active && this.host.entered && !this.host.paused && !this.host.hidden && !this.host.obscured; }
  private pages(): number { return Math.max(1, Math.ceil(this.snapshot.library.length / PAGE_SIZE)); }
  /** The replay on the current page's row, if any; no slice of the library is made. */
  private entry(row: number): ReplayEntry | undefined { return row < PAGE_SIZE ? this.snapshot.library[this.page * PAGE_SIZE + row] : undefined; }
  private generate(): void {
    if (this.snapshot.phase === 'generating') return;
    if (!this.canRun()) { this.notice = 'Enter VR to start an exhibition. Your place is kept when you leave.'; this.render(); return; }
    this.notice = ''; this.detail = true;
    void this.session.generate({ arena: this.snapshot.arena }).then(record => {
      if (!this.alive || !this.canRun()) return;
      if (record) this.session.play();
      this.render();
    }).catch(() => { if (this.alive) this.render(); });
  }
  private open(entry: ReplayEntry): void {
    const request = ++this.openingRequest;
    this.detail = true; this.notice = ''; this.render();
    void this.session.load(entry, false).then(result => {
      if (!this.alive || request !== this.openingRequest || !this.host.active || this.host.view !== 'replays') return;
      this.notice = result.message;
      if (!result.ok) this.detail = false;
      this.render();
    });
  }
  sync(host: ShowcaseHostStatus): void {
    const viewChanged = host.view !== this.host.view || !this.host.active && host.active;
    const reload = viewChanged && host.view === 'replays' && this.snapshot.storage !== 'loading';
    if (viewChanged || !host.active) this.openingRequest++;
    this.host = host;
    if (viewChanged) {
      this.session.pause();
      this.deleteId = ''; this.notice = '';
      this.detail = host.view === 'battles';
    }
    if (host.view === 'arenas' && this.snapshot.arena !== host.arena) this.session.setArena(host.arena);
    this.render();
    if (reload && this.canRun()) void this.session.reloadArchive();
    if (host.active && host.view === 'battles' && this.canRun() && this.snapshot.phase === 'idle') this.generate();
  }
  /** Internal replay detail/confirmation returns to its archive before the global Back leaves Showcase. */
  back(): boolean {
    if (!this.host.active || this.host.paused) return false;
    if (this.deleteId) { this.deleteId = ''; this.render(); return true; }
    if (this.host.view === 'replays' && this.detail) {
      this.openingRequest++; this.session.cancelOpening();
      this.detail = false; this.session.pause(); this.render(); return true;
    }
    return false;
  }
  get diagnostics(): unknown { return { stage: this.stage.getStats(), prewarmMs: this.prewarmMs, suspended: this.suspended, active: this.host.active, entered: this.host.entered, page: this.page, deletePending: !!this.deleteId }; }
  get hasModal(): boolean { return !!this.deleteId && this.host.active; }
  get selection(): string { return this.host.active && this.accepts(this.selectedControl) ? this.selectedControl : ''; }
  suspend(): void { this.suspended = true; this.session.setSuspended(true); this.stage.setPaused(true); }
  setComfort(comfort: ShowcaseComfort): void { this.stage.setComfort(comfort); }
  private render(): void {
    if (!this.snapshot) return;
    const archive = this.host.view === 'replays' && !this.detail;
    const deleting = !!this.deleteId;
    const shown = this.host.active && !this.host.paused && !this.host.obscured;
    const arena = this.host.view === 'arenas';
    const player = !archive && !deleting && !arena;
    const suspended = !this.canRun() || arena || deleting;
    if (this.suspended !== suspended) { this.suspended = suspended; this.session.setSuspended(suspended); }
    // Suspension may synchronously publish Pause/cancellation. Paint the latest snapshot.
    const s = this.snapshot;
    this.display('Showcase_StageFrame', shown && !deleting, false);
    this.display('Showcase_Player', !deleting && !arena);
    for (const id of PLAYER_ONLY_IDS) this.display(id, !archive);
    this.display('Showcase_ArchiveView', archive && !deleting);
    this.display('Showcase_DeleteView', deleting);
    this.display('Showcase_Title', !deleting);
    this.stage.setVisible(shown && !deleting && !s.record?.match);
    this.stage.setPaused(!this.canRun() || deleting);
    this.stage.setView(arena ? 'arena' : 'battle');
    this.text('Showcase_Title', archive ? SHOWCASE_COPY.replays : SHOWCASE_COPY.battles);
    this.text('Showcase_State', s.phase === 'opening' ? SHOWCASE_COPY.openingReplay : s.phase === 'generating' ? SHOWCASE_COPY.generating : s.record?.source === 'import' ? SHOWCASE_COPY.imported : SHOWCASE_COPY.local);
    this.text('Showcase_Move', s.frame?.move?.san || SHOWCASE_COPY.opening);
    if (this.stale('Showcase_Turn', s.frame?.turn === 'b', !!s.frame?.check)) this.text('Showcase_Turn', `${s.frame?.turn === 'b' ? SHOWCASE_COPY.black : SHOWCASE_COPY.white}${s.frame?.check ? ` / ${SHOWCASE_COPY.check}` : ''}`);
    if (this.stale('Showcase_Count', s.ply, s.record?.plies || 0)) this.text('Showcase_Count', `${s.ply} / ${s.record?.plies || 0} plies`);
    // The chronicle's headline shows how an exhibition or replay ended.
    if (this.stale('Showcase_Result', s.ended, s.record)) this.text('Showcase_Result', s.ended ? s.record?.termination === 'move-limit' ? SHOWCASE_COPY.unknownResult : (s.record && replayHeadline(s.record)) || `${SHOWCASE_COPY.complete} / ${s.record?.result || '*'}` : '');
    this.text('Showcase_Play_Label', s.playing ? SHOWCASE_COPY.pause : SHOWCASE_COPY.play);
    if (this.stale('Showcase_Speed_Label', s.speed, null)) this.text('Showcase_Speed_Label', `${s.speed}x speed`);
    this.text('Showcase_Save_Label', s.saved ? SHOWCASE_COPY.saved : SHOWCASE_COPY.save);
    if (this.stale('Showcase_Progress', s.phase, s.phase === 'generating' ? Math.round(s.progress * 100) : s.error)) {
      this.text('Showcase_Progress', s.phase === 'opening' ? SHOWCASE_COPY.openingReplay : s.phase === 'generating' ? `${SHOWCASE_COPY.generating}\n${Math.round(s.progress * 100)}%` : s.error || 'Enter VR to create an exhibition.');
    }
    this.display('Showcase_Loading', player && !s.record || player && (s.phase === 'generating' || s.phase === 'error'));
    this.display('Showcase_Retry', s.phase !== 'generating');
    const ready = s.phase === 'ready' && !!s.record;
    for (const id of ['Showcase_First', 'Showcase_Previous']) this.control(id, ready && s.ply > 0 && !deleting);
    for (const id of ['Showcase_Next', 'Showcase_Last']) this.control(id, ready && s.ply < (s.record?.plies || 0) && !deleting);
    this.control('Showcase_Play', ready && this.canRun() && !deleting, s.playing);
    this.control('Showcase_Speed', ready && !deleting);
    this.control('Showcase_Save', ready && !s.saved && !deleting && s.storage !== 'loading');
    this.control('Showcase_Generate', s.phase !== 'generating' && s.phase !== 'opening' && this.canRun() && !deleting);
    this.control('Showcase_Create', this.canRun() && !deleting && s.storage !== 'loading');
    this.control('Showcase_Reload', !deleting && s.storage !== 'loading');
    this.control('Showcase_Retry', this.canRun() && s.phase !== 'generating' && s.phase !== 'opening');
    this.control('Showcase_Archive', !deleting);
    for (let index = 0; index < SEEK_IDS.length; index++) this.control(SEEK_IDS[index], ready && !deleting, ready && Math.round(s.ply / (s.record?.plies || 1) * 4) === index);
    for (let index = 0; index < ARENA_IDS.length; index++) this.control(ARENA_IDS[index], !deleting, index === s.arena);
    this.page = Math.min(this.page, this.pages() - 1);
    for (let index = 0; index < PAGE_SIZE; index++) {
      const entry = this.entry(index), ids = ROW_IDS[index]; this.display(ids.row, !!entry);
      this.control(ids.replay, !!entry && !deleting && s.phase !== 'opening');
      this.control(ids.remove, !!entry && !deleting && s.storage !== 'loading');
      if (entry) {
        // Formatted once per stored replay (its date included), not per snapshot (Q-18).
        const row = replayRowText(entry);
        this.text(ids.title, row.title);
        this.text(ids.detail, row.detail);
      }
    }
    this.display('Showcase_Empty', s.library.length === 0);
    this.text('Showcase_EmptyTitle', s.storage === 'loading' ? SHOWCASE_COPY.loadingArchive : SHOWCASE_COPY.emptyTitle);
    this.text('Showcase_EmptyBody', s.storage === 'loading' ? SHOWCASE_COPY.localOnly : SHOWCASE_COPY.emptyBody);
    this.display('Showcase_Create', s.storage !== 'loading');
    this.display('Showcase_PagePrevious', s.library.length > 0);
    this.display('Showcase_PageNext', s.library.length > 0);
    this.display('Showcase_Page', s.library.length > 0);
    this.control('Showcase_PagePrevious', this.page > 0 && !deleting);
    this.control('Showcase_PageNext', this.page < this.pages() - 1 && !deleting);
    this.control('Showcase_DeleteCancel', deleting, deleting);
    this.control('Showcase_DeleteConfirm', deleting);
    if (this.stale('Showcase_Page', this.page, this.pages())) this.text('Showcase_Page', `${SHOWCASE_COPY.page} ${this.page + 1} / ${this.pages()}`);
    let selected: ReplayEntry | undefined;
    if (this.deleteId) for (const entry of s.library) if (entry.id === this.deleteId) { selected = entry; break; }
    if (this.stale('Showcase_DeleteBody', selected, this.notice)) this.text('Showcase_DeleteBody', `${selected?.title || ''}\n${this.notice || SHOWCASE_COPY.deleteBody}`);
    this.text('Showcase_Notice', s.record?.match ? SHOWCASE_COPY.desktopReplayOnly : this.notice || s.error || s.message || (s.storage === 'corrupt' ? SHOWCASE_COPY.corrupt : s.storage === 'session' ? SHOWCASE_COPY.unavailable : ''));
    this.writeState();
  }
  private writeState(): void {
    const s = this.snapshot, c = CrownfallQuestState, e = this.entity;
    e.setValue(c, 'showcasePlaying', s.playing); e.setValue(c, 'showcasePly', s.ply);
    e.setValue(c, 'showcaseLoad', s.phase); e.setValue(c, 'showcaseNotice', this.notice || s.error || s.message);
    e.setValue(c, 'showcaseView', this.deleteId ? 'delete' : this.host.view === 'replays' && !this.detail ? 'archive' : this.host.view === 'arenas' ? 'arena' : 'player');
    e.setValue(c, 'showcaseRecord', s.record?.id || ''); e.setValue(c, 'showcaseArena', s.arena);
    e.setValue(c, 'showcaseLength', s.record?.plies || 0);
    e.setValue(c, 'showcaseSpeed', s.speed); e.setValue(c, 'showcaseProgress', s.progress);
    e.setValue(c, 'showcaseSaved', s.saved); e.setValue(c, 'showcaseReplays', s.library.length);
    if (this.host.active && this.selectedControl) e.setValue(c, 'selectedControl', this.selectedControl);
  }
  update(delta: number): void {
    if (!this.host.active || this.host.paused || this.host.hidden) return;
    if (this.canRun() && !this.suspended && !this.deleteId) this.session.update(delta);
    this.stage.update(delta);
  }
  dispose(): void {
    if (!this.alive) return;
    this.alive = false; for (const cleanup of this.cleanup) cleanup();
    this.session.dispose(); this.stage.dispose(); this.elements.clear();
  }
}
