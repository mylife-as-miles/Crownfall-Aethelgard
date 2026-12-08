// The First Lesson's row on the Quest Play view (scripts/generate-quest-ui.ts, the [vr-tutorial] block): its controls
// are generated, hand-sized, between the cards and the footer, and its words are the lesson's own, translated for the panel.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { generateQuestUI } from '../../../scripts/generate-quest-ui.ts';
import { MENU_LAYOUT } from '../../menu/theme.ts';
import { translate } from '../../menu/localization.ts';
import { LESSON_UI } from './lines.ts';
import { QUEST_UI_LAYOUT } from '../../../main-game-vr/src/ui-contract.ts';

function rect(source: string, id: string): { x: number; y: number; width: number; height: number; style: string } {
  const match = new RegExp(`id="${id}"[^>]*style="([^"]*)"`).exec(source);
  assert.ok(match, `${id} is generated`);
  const style = match[1]!;
  const value = (name: string) => Number(new RegExp(`(?:^|;)\\s*${name}:\\s*(-?[\\d.]+)`).exec(style)?.[1]);
  return { x: value('position-left'), y: value('position-top'), width: value('width'), height: value('height'), style };
}

test('the First Lesson row is generated under the Play cards, hand-sized and above the footer', async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'crownfall-lesson-ui-'));
  try {
    const output = join(scratch, 'menu.uikitml');
    await generateQuestUI(output);
    const source = await readFile(output, 'utf8');
    const play = MENU_LAYOUT.play, cardsBottom = play.y + play.cardHeight, footerTop = 610;
    for (const id of ['Play_Lesson', 'Play_LessonLater']) {
      const box = rect(source, id);
      assert.ok(box.height >= QUEST_UI_LAYOUT.minimumHitSize, `${id} is at least the menu's hit size`);
      assert.ok(box.y >= cardsBottom + 8 && box.y + box.height <= footerTop, `${id} sits between the cards and the footer`);
      assert.ok(box.x >= play.x && box.x + box.width <= play.x + play.width + 1, `${id} keeps to the cards' width`);
    }
    const offer = rect(source, 'Play_LessonOffer');
    assert.match(offer.style, /display: none/, 'the offer is shown by the runtime only while it stands');
    assert.ok(Number(/font-size: ([\d.]+)/.exec(offer.style)?.[1]) >= 15, 'no readable copy under 15 units');
    assert.ok(offer.y >= cardsBottom && offer.y + offer.height <= footerTop);
    assert.match(source, /id="Play_Lesson_Label"[^>]*>Take the First Lesson</);
  } finally { await rm(scratch, { recursive: true, force: true }); }
});

test("the row's words come from the lesson and are translated for the panel in every language", () => {
  for (const id of ['button', 'offerTitle', 'offerBody', 'offerTake', 'offerLater'] as const) {
    const row = LESSON_UI[id];
    assert.equal(translate(row[0], 'es'), row[1]);
    assert.equal(translate(row[0], 'fr'), row[2]);
    assert.equal(translate(row[0], 'zh-CN'), row[3]);
    assert.equal(translate(row[0], 'ja'), row[4]);
    assert.equal(translate(row[0], 'pcm'), row[5]);
  }
});
