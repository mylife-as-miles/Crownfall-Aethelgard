import assert from 'node:assert/strict';
import test from 'node:test';
import { translate, type Locale } from '../../../shared/menu/localization';
import type { LessonCapability, LessonInput } from '../../../shared/lessons/registry';
import { readLessonsRecord } from '../../../shared/lessons/memory';
import { QuestLessonRunner, QUEST_NATIVE_LESSONS, type QuestLessonsHost } from './quest-lessons';
import { wrap } from './quest-lesson-plate-wrap';

class MemoryStorage { readonly data = new Map<string, string>(); getItem(key: string) { return this.data.get(key) ?? null; } setItem(key: string, value: string) { this.data.set(key, value); } }

function harness(options: { locale?: Locale; input?: LessonInput; has?: LessonCapability[] } = {}) {
  const said: string[] = [];
  let speaking = false;
  const host: QuestLessonsHost = {
    locale: () => options.locale ?? 'en', input: () => options.input ?? 'hands', capabilities: () => options.has ?? [],
    translate: text => translate(text, options.locale ?? 'en'),
    speak: key => { said.push(key); speaking = true; }, speaking: () => speaking, stopSpeaking: () => { speaking = false; },
  };
  const storage = new MemoryStorage();
  const runner = new QuestLessonRunner(host, () => storage);
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.1) runner.update(0.1); };
  return { runner, said, storage, run, quiet: () => { speaking = false; } };
}

test('Welcome is offered on the Quest menu after it settles, and Not now is remembered', () => {
  const { runner, storage, run } = harness();
  runner.setArea('menu');
  run(1);
  assert.equal(runner.model().visible, false, 'not while the menu is still settling');
  run(2);
  const offer = runner.model();
  assert.equal(offer.mode, 'offer');
  assert.equal(offer.text, 'Welcome');
  assert.deepEqual(offer.buttons.map(button => button.id), ['show', 'later']);
  runner.press('later');
  assert.equal(runner.model().visible, false);
  assert.equal(readLessonsRecord(storage, 'welcome')?.status, 'dismissed');
  runner.setArea(null); run(1); runner.setArea('menu'); run(4);
  assert.equal(runner.model().visible, false, 'offered once');
});

test('Show me plays Welcome on the Quest menu: each step opens on the menu\'s own signal', () => {
  const { runner, said, storage, run, quiet } = harness({ input: 'controllers' });
  runner.setArea('menu'); run(3);
  runner.press('show');
  assert.equal(runner.stepId, 'home');
  assert.deepEqual(said, ['welcome.home']);
  const card = runner.model();
  assert.equal(card.mode, 'step');
  assert.match(card.eyebrow, /Welcome \/ Step 1 of 4/);
  assert.equal(card.detail, 'Point at Home and pull the trigger.');
  assert.deepEqual(card.buttons.map(button => button.id), ['repeat', 'skip-step', 'skip-lesson']);
  runner.signal('menu.play');
  assert.equal(runner.model().passed, false, 'another step\'s signal does nothing');
  runner.signal('menu.home');
  assert.equal(runner.model().passed, true);
  quiet(); run(1.2);
  assert.equal(runner.stepId, 'legacy');
  runner.press('repeat');
  assert.deepEqual(said.slice(-2), ['welcome.legacy', 'welcome.legacy']);
  runner.press('skip-step');
  assert.equal(runner.stepId, 'play');
  runner.signal('menu.play'); quiet(); run(1.2);
  runner.signal('menu.settings');
  // Settings opens the desktop page: the menu is no longer the area, but the step has passed.
  runner.setArea(null); quiet(); run(1.2);
  assert.equal(runner.model().mode, 'done');
  run(2);
  assert.equal(runner.model().visible, false);
  assert.equal(readLessonsRecord(storage, 'welcome')?.status, 'completed');
});

test('leaving the area ends a lesson; Skip lesson is remembered', () => {
  const { runner, storage, run } = harness();
  runner.setArea('menu'); run(3); runner.press('show');
  runner.setArea(null); run(2);
  assert.equal(runner.active, false);
  assert.equal(readLessonsRecord(storage, 'welcome')?.status, 'started');
  runner.replay('welcome'); runner.setArea('menu'); run(0.3);
  assert.equal(runner.stepId, 'home', 'a replay starts as soon as its area is up');
  runner.press('skip-lesson');
  assert.equal(runner.active, false);
  assert.equal(readLessonsRecord(storage, 'welcome')?.status, 'skipped');
});

test('My Legacy on Quest: House Ealdholt\'s tray lesson with the full village, and no lesson without it', () => {
  const village = harness({ has: ['ealdholt', 'hands'], locale: 'fr' });
  village.runner.setArea('legacy-ealdholt'); village.run(3);
  assert.equal(village.runner.model().text, 'House Ealdholt');
  village.runner.press('show');
  assert.equal(village.runner.stepId, 'tray');
  assert.equal(village.runner.model().detail, 'Touchez Views du bout du doigt.');
  village.runner.signal('ealdholt.quest.tray'); village.quiet(); village.run(1.2);
  assert.equal(village.runner.stepId, 'eagle-seat');
  village.runner.signal('ealdholt.quest.eagle'); village.quiet(); village.run(1.2);
  assert.equal(village.runner.target, 'ealdholt.quest.perches');
  // Without the full village there is no My Legacy lesson on Quest (the Quest menu offers none in My Legacy then).
  const none = harness({ has: [] });
  none.runner.setArea('legacy-ealdholt'); none.run(4);
  assert.equal(none.runner.model().visible, false);
});

test('My Legacy on Quest: the village\'s walk adds teleport, then the comfort vignette, on the village\'s own signals', () => {
  const village = harness({ has: ['ealdholt', 'ealdholt-walk'], input: 'controllers' });
  village.runner.setArea('legacy-ealdholt'); village.run(3);
  village.runner.press('show');
  for (const signal of ['ealdholt.quest.tray', 'ealdholt.quest.eagle', 'ealdholt.quest.perch']) { village.runner.signal(signal); village.quiet(); village.run(1.2); }
  assert.equal(village.runner.stepId, 'teleport');
  assert.equal(village.runner.target, 'ealdholt.quest.walk');
  assert.equal(village.runner.model().detail, 'Choose Walk, then push the right stick forward and let go where the arc turns gold.');
  village.runner.signal('ealdholt.quest.comfort');
  assert.equal(village.runner.model().passed, false, 'a turn before a teleport does not pass the teleport');
  village.runner.signal('ealdholt.quest.teleport'); village.quiet(); village.run(1.2);
  assert.equal(village.runner.stepId, 'comfort');
  assert.deepEqual(village.said.slice(-2), ['ealdholt.teleport', 'ealdholt.comfort']);
  village.runner.signal('ealdholt.quest.comfort');
  assert.equal(village.runner.model().passed, true);
});

test('the Quest app plays only its own screens\' lessons', () => {
  assert.deepEqual([...QUEST_NATIVE_LESSONS].sort(), ['ealdholt', 'hand-menu', 'mixed-reality', 'online-duel', 'welcome']);
  const { runner, run } = harness();
  runner.setArea('play-setup'); run(4);
  assert.equal(runner.model().visible, false, 'the embedded desktop setup has its own host');
  runner.setOffers(false);
  runner.setArea('menu'); run(4);
  assert.equal(runner.model().visible, false, 'no offers when offers are off');
});

test('the caption plate wraps words, and Chinese and Japanese by characters, within its lines', () => {
  const g = { measureText: (text: string) => ({ width: text.length * 10 }) as TextMetrics };
  assert.deepEqual(wrap(g, 'one two three four five', 90, 3), ['one two', 'three', 'four five']);
  assert.deepEqual(wrap(g, 'one two three four five six seven', 90, 2), ['one two', 'thre…'], 'the last line ends in an ellipsis');
  assert.deepEqual(wrap(g, '欢迎来到大厅从主页开始', 50, 3), ['欢迎来到大', '厅从主页开', '始']);
});
