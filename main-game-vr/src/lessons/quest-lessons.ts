/**
 * The lessons on the Quest app's own screens (its menu, My Legacy's village): the same lessons as desktop
 * (shared/lessons), offered on a first visit to an area and played step by step, with the gates read from what the Quest
 * screens say the player did (shared/lessons/signals.ts emits from the menu system and the village). This runner is pure:
 * no scene, no audio element. It decides what the caption plate shows (quest-lesson-plate.ts draws it) and what George
 * says; the menu system feeds it the area on screen, the time, and the plate's presses.
 */
import type { Locale } from '../../../shared/menu/localization';
import { LESSONS, lineKey, type LessonArea, type LessonCapability, type LessonDef, type LessonId, type LessonInput } from '../../../shared/lessons/registry';
import { lessonsHow, lessonsHowRich, lessonsLine, lessonsLineRich, lessonsUi, lessonSummary, lessonTitle } from '../../../shared/lessons/lines';
// The posters' own list only: the Quest build carries the stills and none of the clips.
import { lessonPoster } from '../../../shared/lessons/media-poster';
import { currentLessonStep, reduceSteps, startSteps, type LessonsEvent, type LessonsState } from '../../../shared/lessons/machine';
import { SessionLessonMemory } from '../../../shared/lessons/memory';
import { lessonSteps, placeOf, QUEST_NATIVE_LESSONS } from '../../../shared/lessons/plan';

export { QUEST_NATIVE_LESSONS };

export type QuestLessonButton = 'show' | 'later' | 'repeat' | 'skip-step' | 'skip-lesson';
export type QuestLessonGesture = 'poke' | 'pinch';

/** What the caption plate shows. */
export interface QuestLessonPlateModel {
  visible: boolean;
  mode: 'offer' | 'step' | 'done';
  eyebrow: string;
  /** The offer's lesson title, the step's caption (George's words), or "Lesson learned". */
  text: string;
  /** The offer's summary, or the step's how-to line for the input in use. */
  detail: string;
  /** The step dots: done, now, next. */
  dots: readonly ('done' | 'now' | 'next')[];
  passed: boolean;
  gesture?: QuestLessonGesture;
  buttons: readonly { id: QuestLessonButton; label: string; primary?: boolean }[];
  /** [lessons-ui] The lesson and step shown (null on an offer's step, or when hidden). */
  lessonId?: LessonId | null;
  stepId?: string | null;
  /** [lessons-ui] The ribbon nameplate's words: the lesson's title (the offer's "A short lesson"). */
  ribbon?: string;
  /** [lessons-ui] The step's count ("Step 2 of 5"), beside the diamonds. */
  count?: string;
  /** [lessons-ui] `text` and `detail` with their rich-text marks (keywords, input glyphs: shared/lessons/rich-text.ts). */
  richText?: string;
  richDetail?: string;
  /** [lessons-ui] The input the glyphs are drawn for. */
  input?: LessonInput;
  /** [lessons-ui] The step's demonstration still (shared/lessons/media.ts), or null. The plate shows posters, never video. */
  poster?: string | null;
  /** [lessons-ui] The plate's shape: wide (text left, picture right) below the menu panel; tall (picture on top) in the
   * village, where it stands beside the view. */
  shape?: 'wide' | 'tall';
  /** [lessons-ui] George is speaking (the medallion's glow pulses), and whether motion is reduced (a steady glow). */
  speaking?: boolean;
  reducedMotion?: boolean;
}

export interface QuestLessonsHost {
  locale(): Locale;
  input(): LessonInput;
  capabilities(): readonly LessonCapability[];
  /** The menus' translate(), for control names. */
  translate(text: string): string;
  /** George says the line `key` (its caption is `text`); returns the seconds it lasts, or null when there is no voice. */
  speak(key: string, text: string): void;
  speaking(): boolean;
  stopSpeaking(): void;
  /** [lessons-ui] Reduced motion (the menu's Ambient Motion off): the plate's medallion glows steadily. Optional. */
  reducedMotion?(): boolean;
}

const SETTLE = 2.5, LEFT = 1.4, PASS = { min: 0.9, max: 3.2 }, DONE = 1.8;

export class QuestLessonRunner {
  private readonly memory: SessionLessonMemory;
  private area: LessonArea | null = null;
  private areaAt = 0;
  private time = 0;
  private offer: LessonDef | null = null;
  private running: { def: LessonDef; state: LessonsState; passedAt: number; leftAt: number; doneAt: number } | null = null;
  private readonly offered = new Set<LessonId>();
  private pending: { id: LessonId; at: number } | null = null;
  private offers = true;

  constructor(private readonly host: QuestLessonsHost, storage: () => Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.memory = new SessionLessonMemory(storage);
  }

  /** Whether lessons may offer themselves (not under automation, as desktop). */
  setOffers(offers: boolean): void { this.offers = offers; }

  /** The area on screen now (null: none of the lessons' areas, or covered by a film, a dialog or a loading screen). */
  setArea(area: LessonArea | null): void {
    if (area !== this.area) { this.area = area; this.areaAt = this.time; }
  }

  /** A lesson asked for (Settings): played once its area is on screen. */
  replay(id: LessonId): void { this.pending = { id, at: this.time }; }

  /** What the player did, from the Quest screens (signals.ts). */
  signal(signal: string): void {
    const running = this.running;
    const step = running ? currentLessonStep(running.state) : null;
    if (running && step && !running.state.passed && step.gate.signal === signal) this.dispatch({ type: 'signal', signal });
  }

  press(button: QuestLessonButton): void {
    if (button === 'show' && this.offer) { this.start(this.offer); return; }
    if (button === 'later' && this.offer) { this.memory.write(this.offer.id, 'dismissed'); this.offer = null; return; }
    const running = this.running;
    if (!running) return;
    if (button === 'repeat') { const step = currentLessonStep(running.state); if (step) this.say(running.def.id, step.id); }
    else if (button === 'skip-step') this.dispatch({ type: 'skip-step' });
    else if (button === 'skip-lesson') this.dispatch({ type: 'skip-lesson' });
  }

  /** The steps of `def` played here. */
  steps(def: LessonDef) {
    return lessonSteps(def, placeOf('quest', this.host.capabilities()));
  }

  update(delta: number): void {
    this.time += delta;
    const t = this.time, running = this.running;
    if (running) {
      if (running.doneAt) { if (t - running.doneAt > DONE) this.running = null; return; }
      if (running.state.passed) {
        const held = t - running.passedAt;
        if (held >= PASS.min && (!this.host.speaking() || held >= PASS.max)) this.dispatch({ type: 'next' });
      }
      if (this.area !== running.def.area && !running.state.passed) {
        running.leftAt ||= t;
        if (t - running.leftAt > LEFT) { this.host.stopSpeaking(); this.running = null; }
      } else running.leftAt = 0;
      return;
    }
    if (this.offer && this.offer.area !== this.area) this.offer = null;
    const asked = this.pending;
    if (asked) {
      const def = LESSONS.find(item => item.id === asked.id);
      if (!def || t - asked.at > 90) this.pending = null;
      else if (this.area === def.area) { this.pending = null; this.offered.add(def.id); this.start(def); return; }
    }
    if (this.offer || !this.offers || !this.area || t - this.areaAt < SETTLE) return;
    const def = LESSONS.find(item => item.area === this.area && QUEST_NATIVE_LESSONS.includes(item.id) && this.steps(item).length > 0);
    if (!def || this.offered.has(def.id) || !this.memory.shouldOffer(def.id)) return;
    this.offered.add(def.id);
    this.offer = def;
  }

  get active(): boolean { return !!this.running || !!this.offer; }
  get lessonId(): LessonId | null { return this.running?.def.id ?? this.offer?.id ?? null; }
  get stepId(): string | null { const r = this.running; return r ? currentLessonStep(r.state)?.id ?? null : null; }
  /** The current step's target (the plate's pointer, and where a ghost hand would point). */
  get target(): string | null { const r = this.running; return r && !r.state.passed ? currentLessonStep(r.state)?.target ?? null : null; }

  model(): QuestLessonPlateModel {
    const locale = this.host.locale(), input = this.host.input();
    const hidden: QuestLessonPlateModel = { visible: false, mode: 'offer', eyebrow: '', text: '', detail: '', dots: [], passed: false, buttons: [] };
    const extra = (def: LessonDef, stepId: string | null, poster: string | null) => ({
      lessonId: def.id, stepId, input, poster, shape: def.area === 'legacy-ealdholt' ? 'tall' as const : 'wide' as const,
      speaking: this.host.speaking(), reducedMotion: this.host.reducedMotion?.() ?? false,
    });
    if (this.offer) {
      const first = this.steps(this.offer)[0];
      const title = lessonTitle(this.offer.id, locale), summary = lessonSummary(this.offer.id, locale);
      return {
        visible: true, mode: 'offer', eyebrow: lessonsUi('offerTitle', locale), text: title, detail: summary,
        dots: [], passed: false, buttons: [{ id: 'show', label: lessonsUi('showMe', locale), primary: true }, { id: 'later', label: lessonsUi('notNow', locale) }],
        ...extra(this.offer, null, first ? lessonPoster(this.offer.id, first.id) : null), ribbon: lessonsUi('offerTitle', locale), richText: title, richDetail: summary,
      };
    }
    const running = this.running;
    if (!running) return hidden;
    if (running.doneAt) return {
      ...hidden, visible: true, mode: 'done', eyebrow: lessonTitle(running.def.id, locale), text: lessonsUi('done', locale),
      dots: running.state.steps.map(() => 'done' as const), ...extra(running.def, null, null), ribbon: lessonTitle(running.def.id, locale), richText: lessonsUi('done', locale), richDetail: '',
    };
    const step = currentLessonStep(running.state);
    if (!step) return hidden;
    const key = lineKey(running.def.id, step.id), { index, steps, passed } = running.state;
    const translateName = (text: string) => this.host.translate(text);
    return {
      visible: true, mode: 'step', passed,
      eyebrow: `${lessonTitle(running.def.id, locale)} / ${lessonsUi('stepOf', locale, { n: index + 1, total: steps.length })}`,
      text: lessonsLine(key, locale),
      detail: lessonsHow(key, input, locale, step.demo, step.target, translateName),
      dots: steps.map((_, i) => i < index || (i === index && passed) ? 'done' : i === index ? 'now' : 'next'),
      buttons: [{ id: 'repeat', label: lessonsUi('repeat', locale) }, { id: 'skip-step', label: lessonsUi('skipStep', locale) }, { id: 'skip-lesson', label: lessonsUi('skipLesson', locale) }],
      ...extra(running.def, step.id, lessonPoster(running.def.id, step.id)),
      ribbon: lessonTitle(running.def.id, locale), count: lessonsUi('stepOf', locale, { n: index + 1, total: steps.length }),
      richText: lessonsLineRich(key, locale),
      richDetail: lessonsHowRich(key, input, locale, step.demo, step.target, translateName),
    };
  }

  private start(def: LessonDef): void {
    const steps = this.steps(def);
    if (!steps.length) return;
    this.offer = null;
    this.memory.write(def.id, 'started');
    this.running = { def, state: startSteps(def.id, steps), passedAt: 0, leftAt: 0, doneAt: 0 };
    this.say(def.id, steps[0]!.id);
  }

  private say(lesson: LessonId, step: string): void {
    const key = lineKey(lesson, step);
    this.host.speak(key, lessonsLine(key, this.host.locale()));
  }

  private dispatch(event: LessonsEvent): void {
    const running = this.running;
    if (!running || running.doneAt) return;
    const before = running.state;
    running.state = reduceSteps(running.state, event);
    if (running.state === before) return;
    if (running.state.outcome === 'skipped') { this.memory.write(running.def.id, 'skipped'); this.host.stopSpeaking(); this.running = null; return; }
    if (running.state.outcome === 'completed') { this.memory.write(running.def.id, 'completed'); running.doneAt = this.time; return; }
    if (running.state.index !== before.index) { const step = currentLessonStep(running.state); if (step) this.say(running.def.id, step.id); }
    else if (running.state.passed && !before.passed) running.passedAt = this.time;
  }
}
