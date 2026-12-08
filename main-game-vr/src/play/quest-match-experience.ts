/** Lazy Quest player match. Showcase replays remain a separate route. */
import type { Entity, UIKit, UIKitMLAsset, World } from '@iwsdk/core';
import type { MatchConfig } from '../../../shared/play/match';
import { AiClient } from '../../../web/src/ai/aiClient';
import { CrownfallQuestState } from '../quest-components';
import { createQuestShowcaseStage } from '../showcase/showcase-stage';
import { loadQuestMatchArena, type QuestMatchArena } from './quest-match-arena';
import { QuestMatchSession, type Promotion } from './quest-match-session';

export interface QuestMatchHost {
  active: boolean;
  entered: boolean;
  paused: boolean;
  hidden: boolean;
  obscured: boolean;
}
export interface QuestMatchComfort {
  quality: 'low' | 'medium' | 'high'; posture: 'seated' | 'standing'; textScale: number;
  panelDistance: number; panelHeight: number; reducedMotion: boolean;
}

const CLOCK = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

export class QuestMatchExperience {
  private session: QuestMatchSession;
  private readonly stage;
  private readonly ai = new AiClient();
  private host: QuestMatchHost = { active: false, entered: false, paused: false, hidden: false, obscured: false };
  private readonly elements = new Map<string, UIKit.Text>();
  private readonly cleanup: (() => void)[] = [];
  private alive = true;
  private flipped = false;
  private request = 0;
  private aiFailed = false;
  private clockLabel = '';
  private arenaArt: QuestMatchArena | null = null;
  private arenaStatus: 'loading' | 'ready' | 'failed' = 'loading';

  static async create(world: World, entity: Entity, panel: UIKitMLAsset, config: MatchConfig): Promise<QuestMatchExperience> {
    const experience = new QuestMatchExperience(world, entity, panel, config);
    try {
      experience.connect();
      await experience.stage.prewarm({ renderer: world.renderer, camera: world.camera, scene: world.scene });
      void experience.loadArenaArt(world);
      return experience;
    } catch (error) { experience.dispose(); throw error; }
  }

  private constructor(world: World, private readonly entity: Entity, private readonly panel: UIKitMLAsset, config: MatchConfig) {
    this.session = new QuestMatchSession(config);
    this.stage = createQuestShowcaseStage({
      world, parent: world.requireSceneEntity('experience-anchor'), quality: 'medium', reducedMotion: false,
      onSquare: square => { if (this.canRun() && this.session.select(square)) { this.render(); this.maybeComputer(); } },
    });
    this.stage.setVisible(false);
    this.stage.setArena(config.setting === 'scene-01' ? 0 : 1);
    this.stage.setView('arena');
    this.render();
  }

  private async loadArenaArt(world: World): Promise<void> {
    try {
      const art = await loadQuestMatchArena(world.renderer, this.session.config.setting);
      if (!this.alive) { art.dispose(); return; }
      try { await world.renderer.compileAsync(art.root, world.camera, world.scene); }
      catch (error) { console.warn('[Match] Arena shaders will compile when first shown.', error); }
      if (!this.alive) { art.dispose(); return; }
      this.arenaArt = art;
      this.stage.attachMatchArena(art.root, art.sky);
      this.arenaStatus = 'ready';
      this.render();
    } catch (error) {
      if (!this.alive) return;
      this.arenaStatus = 'failed';
      console.error('[Match] The original Play arena is unavailable; the chess board remains playable.', error);
      this.render();
    }
  }

  private element(id: string): UIKit.Text {
    let element = this.elements.get(id);
    if (!element) { element = this.panel.requireElementById<UIKit.Text>(id); this.elements.set(id, element); }
    return element;
  }
  private text(id: string, value: string): void { this.element(id).setProperties({ text: value }); }
  private display(id: string, visible: boolean): void { this.element(id).setProperties({ display: visible ? 'flex' : 'none', pointerEvents: visible ? 'auto' : 'none' }); }
  private bind(id: string, action: () => void): void {
    const element = this.element(id);
    const click = () => { if (this.canRun()) { action(); this.render(); } };
    element.addEventListener('click', click);
    this.cleanup.push(() => element.removeEventListener('click', click));
  }
  private connect(): void {
    this.bind('Match_Undo', () => { this.invalidateComputer(); if (this.session.undo()) this.maybeComputer(); });
    this.bind('Match_Flip', () => { this.flipped = !this.flipped; this.stage.setFlipped(this.flipped); });
    this.bind('Match_Resign', () => { this.invalidateComputer(); this.session.resign(); });
    this.bind('Match_Rematch', () => {
      const config = this.session.config;
      this.invalidateComputer(); this.session = new QuestMatchSession(config); this.aiFailed = false;
      this.maybeComputer();
    });
    this.bind('Match_Retry', () => { this.aiFailed = false; this.maybeComputer(); });
    for (const piece of ['q', 'r', 'b', 'n'] as const) this.bind(`Match_Promote_${piece}`, () => {
      if (this.session.promote(piece as Promotion)) this.maybeComputer();
    });
  }
  private canRun(): boolean { return this.alive && this.host.active && this.host.entered && !this.host.paused && !this.host.hidden && !this.host.obscured; }
  private invalidateComputer(): void { this.request++; this.ai.cancel(); this.session.thinking = false; }
  private maybeComputer(): void {
    if (!this.canRun() || this.aiFailed || this.session.config.mode !== 'classic'
      || this.session.turn === this.session.config.playerColor || this.session.finished || this.session.thinking) return;
    const request = ++this.request, fen = this.session.fen;
    this.session.thinking = true;
    this.render();
    void this.ai.bestMove(fen, this.session.config.difficulty, { remainingMs: this.session.timeLeft?.[this.session.turn] ?? null })
      .then(move => {
        if (!this.alive || request !== this.request) return;
        this.session.thinking = false;
        if (!this.canRun() || this.session.fen !== fen || this.session.finished) return;
        if (!move || !this.session.move(move.from, move.to, move.promotion == null ? undefined : move.promotion as Promotion)) this.aiFailed = true;
        this.render();
      });
  }
  sync(host: QuestMatchHost): void {
    const wasRunning = this.canRun();
    this.host = host;
    const running = this.canRun();
    if (wasRunning && !running) this.invalidateComputer();
    this.stage.setVisible(host.active && host.entered && !host.paused && !host.obscured);
    this.stage.setPaused(!running);
    this.render();
    if (running) this.maybeComputer();
  }
  setComfort(comfort: QuestMatchComfort): void { this.stage.setComfort(comfort); }
  update(delta: number): void {
    if (!this.canRun()) return;
    this.stage.update(delta);
    if (this.session.tick(Math.min(delta, 1))) {
      if (this.session.finished) this.invalidateComputer();
      const clocks = this.session.timeLeft;
      const label = clocks ? `${CLOCK(clocks.w)} / ${CLOCK(clocks.b)}` : '';
      if (label !== this.clockLabel || this.session.finished) { this.clockLabel = label; this.render(); }
    }
  }
  private render(): void {
    if (!this.alive) return;
    const snapshot = this.session.snapshot();
    this.stage.setFrame(snapshot.frame);
    this.stage.setSelection(snapshot.selected, snapshot.legalTargets);
    this.text('Match_Title', this.session.config.mode === 'classic' ? 'CLASSIC / COMPUTER' : 'LOCAL DUEL');
    this.text('Match_Status', snapshot.outcome || (this.aiFailed ? 'Computer stopped. Select Retry.' : snapshot.thinking ? 'Computer thinking...' : `${snapshot.turn === 'w' ? 'White' : 'Black'} to move${snapshot.frame.check ? ' / Check' : ''}`));
    this.text('Match_Move', snapshot.lastMove ? `Move ${Math.ceil(snapshot.ply / 2)} / ${snapshot.lastMove}` : 'Select a piece, then its destination');
    this.text('Match_WhiteClock', snapshot.clocks ? `White  ${CLOCK(snapshot.clocks.w)}` : 'White  /  no clock');
    this.text('Match_BlackClock', snapshot.clocks ? `Black  ${CLOCK(snapshot.clocks.b)}` : 'Black  /  no clock');
    this.text('Match_Hint', this.arenaStatus === 'loading' ? `Loading ${this.session.config.setting === 'scene-01' ? 'Eclipse' : 'Violet Night'} arena...`
      : this.arenaStatus === 'failed' ? 'Arena art unavailable; install the private Play look package.'
      : this.host.entered ? snapshot.promotion ? 'Choose a promotion' : 'Point and pinch a square, or touch it.' : 'Enter VR to play.');
    this.display('Match_Promotion', !!snapshot.promotion);
    this.display('Match_Retry', this.aiFailed);
    this.display('Match_Rematch', !!snapshot.outcome);
    this.display('Match_Resign', !snapshot.outcome);
    this.element('Match_Undo').setProperties({ pointerEvents: snapshot.ply > 0 ? 'auto' : 'none', opacity: snapshot.ply > 0 ? 1 : .35 });
    this.entity.setValue(CrownfallQuestState, 'matchPly', snapshot.ply);
    this.entity.setValue(CrownfallQuestState, 'matchFen', snapshot.fen);
    this.entity.setValue(CrownfallQuestState, 'matchSelected', snapshot.selected || '');
    this.entity.setValue(CrownfallQuestState, 'matchStatus', snapshot.outcome || (this.aiFailed ? 'ai-error' : snapshot.thinking ? 'thinking' : 'playing'));
  }
  dispose(): void {
    if (!this.alive) return;
    this.alive = false; this.invalidateComputer(); this.ai.dispose();
    for (const cleanup of this.cleanup) cleanup();
    this.arenaArt?.dispose(); this.arenaArt = null;
    this.stage.dispose(); this.elements.clear();
  }
}
