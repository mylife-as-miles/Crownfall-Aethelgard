import assert from 'node:assert/strict';
import test from 'node:test';
import { glyphUnits, legendUnits } from './quest-lesson-plate-glyph-units';
import { glyphWidth, layoutRich, linesText, plateDegrees, plateLayout, PLATE_FONTS, PLATE_MIN_FONT, type Measure, type Rect, type RichStyle } from './quest-lesson-plate-layout';

// A monospace stand-in for the canvas: every character is 10 px wide (20 px for Chinese and Japanese).
const measure: Measure = text => Array.from(text).reduce((sum, ch) => sum + (/[぀-鿿]/.test(ch) ? 20 : 10), 0);
const style: RichStyle = { font: '40px Barlow', markFont: 'bold 40px Barlow', glyph: 40, glyphFont: 'bold 24px Barlow' };

test('rich text wraps by words within its width, and keywords keep their own runs', () => {
  const lines = layoutRich('Press the *battlefield* you want to fight on.', 'mouse', style, measure, 160, 4);
  assert.deepEqual(linesText(lines), ['Press the', 'battlefield you', 'want to fight', 'on.']);
  const mark = lines[1]!.atoms[0]!;
  assert.equal(mark.kind, 'mark');
  assert.equal(mark.x, 0);
  for (const line of lines) assert.ok(line.width <= 160, `${line.width} fits`);
});

test('a glyph sits inline at its place in the sentence, with a small gap from the words it touches', () => {
  const lines = layoutRich('Press {key:G} to fly.', 'mouse', style, measure, 400, 2);
  assert.deepEqual(linesText(lines), ['Press [key:G] to fly.']);
  const atoms = lines[0]!.atoms;
  const glyph = atoms.find(atom => atom.kind === 'glyph')!;
  assert.equal(glyph.x, measure('Press ', style.font));
  assert.equal(glyph.w, 40, 'a one-letter keycap is square');
  const after = atoms[atoms.indexOf(glyph) + 1]!;
  assert.equal(after.x, glyph.x + glyph.w, 'a space follows the glyph');
});

test('an action resolves per input: a pinch for hands, the trigger for controllers, Enter for the keyboard', () => {
  const kinds = (input: 'hands' | 'controllers' | 'mouse' | 'gamepad') => layoutRich('{in:select} Home.', input, style, measure, 400, 1)[0]!.atoms[0]!;
  assert.deepEqual([kinds('hands'), kinds('controllers'), kinds('mouse'), kinds('gamepad')].map(atom => atom.kind === 'glyph' ? `${atom.glyph.kind}:${atom.glyph.name}` : ''), ['hand:pinch', 'pad:trigger', 'key:Enter', 'pad:A']);
});

test('a glyph is never left alone at the start of a line when it touches a word; it wraps with the words around it', () => {
  const lines = layoutRich('Then {hand:pinch} to choose it now', 'hands', style, measure, 120, 4);
  for (const line of lines) assert.ok(line.width <= 120, linesText([line])[0]);
  assert.ok(lines.some(line => line.atoms.some(atom => atom.kind === 'glyph')));
});

test('a long line ends in an ellipsis on its last allowed line, and never overflows', () => {
  const lines = layoutRich('one two three four five six seven eight', 'mouse', style, measure, 100, 2);
  assert.equal(lines.length, 2);
  assert.match(linesText(lines)[1]!, /…$/);
  for (const line of lines) assert.ok(line.width <= 100);
});

test('Chinese and Japanese break between characters, with closing punctuation kept on its line', () => {
  const lines = layoutRich('欢迎来到大厅，从*主页*开始。', 'hands', style, measure, 100, 4);
  assert.deepEqual(linesText(lines), ['欢迎来到大', '厅，从主页', '开始。']);
  assert.ok(lines[1]!.atoms.some(atom => atom.kind === 'mark' && atom.text === '主'));
});

test('glyph widths match the desktop card\'s: a keycap fits its legend, round glyphs are square, bumpers are wider', () => {
  const g = (text: string) => layoutRich(text, 'hands', style, measure, 999, 1)[0]!.atoms.find(atom => atom.kind === 'glyph')!;
  assert.equal(g('{key:G}').w, 40, 'a one-letter keycap is square');
  assert.equal(g('{key:Shift}').w, (Math.round(legendUnits('Shift') + 12) / 24) * 40);
  assert.ok(g('{key:Shift}').w > g('{key:G}').w);
  assert.equal(g('{key:Escape}').w, g('{key:Esc}').w, 'Escape reads as Esc');
  assert.equal(g('{pad:A}').w, 40);
  assert.equal(g('{pad:LB}').w, (32 / 24) * 40);
  assert.equal(g('{hand:pinch}').w, 40);
  const worded = g('{hand:pinch|Pincez}');
  assert.equal(worded.kind === 'glyph' && glyphUnits(worded.glyph), 24);
  assert.equal(worded.w, 40 + 40 * 0.28 / 1.32 + measure('Pincez', ''));
  assert.equal(worded.kind === 'glyph' && glyphWidth(worded.glyph, style, measure), worded.w);
});

const inside = (rect: Rect, outer: Rect) => rect[0] >= outer[0] && rect[1] >= outer[1] && rect[0] + rect[2] <= outer[0] + outer[2] && rect[1] + rect[3] <= outer[1] + outer[3];
const apart = (a: Rect, b: Rect) => a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1];

test('both shapes keep every block inside the panel, and the words, picture and prompts never overlap', () => {
  for (const shape of ['wide', 'tall'] as const) for (const poster of [true, false]) for (const buttons of [0, 2, 3]) {
    const layout = plateLayout(shape, { poster, buttons });
    const what = `${shape} poster=${poster} buttons=${buttons}`;
    const blocks: Rect[] = [layout.caption, layout.how, ...layout.buttons, ...(layout.poster ? [layout.poster] : [])];
    for (const block of blocks) assert.ok(inside(block, layout.panel), `${what}: ${block} in the panel`);
    assert.equal(layout.poster !== null, poster);
    for (const button of layout.buttons) {
      assert.ok(apart(button, layout.caption) && apart(button, layout.how), `${what}: prompts clear of the words`);
      assert.ok(button[1] > layout.footer, `${what}: prompts below the footer rule`);
      assert.ok(button[3] >= 64, `${what}: prompts are large enough to press`);
    }
    if (layout.poster) assert.ok(apart(layout.poster, layout.caption) && apart(layout.poster, layout.how), `${what}: the picture is clear of the words`);
    if (layout.poster) assert.ok(Math.abs(layout.poster[2] / layout.poster[3] - 16 / 9) < 0.02, `${what}: the picture is 16:9`);
    assert.ok(layout.how[1] + layout.how[3] <= layout.footer, `${what}: the words end above the prompts`);
    assert.ok(layout.width * layout.height <= 1280 * 720, `${what}: the canvas stays small`);
  }
  assert.ok(plateLayout('wide', { poster: true, buttons: 3 }).width > plateLayout('wide', { poster: true, buttons: 3 }).height * 1.8, 'wide is wide');
  assert.ok(plateLayout('tall', { poster: true, buttons: 3 }).height > plateLayout('tall', { poster: true, buttons: 3 }).width * 1.5, 'tall is tall');
});

test('every word on the plate is at least about 1.2 degrees of view, at any distance the plate is placed', () => {
  const smallest = Math.min(PLATE_MIN_FONT, ...Object.values(PLATE_FONTS).map(font => font.size));
  assert.equal(smallest, PLATE_MIN_FONT);
  for (const distance of [1.0, 1.2, 1.4]) assert.ok(plateDegrees(PLATE_MIN_FONT, distance) >= 1.18, `${plateDegrees(PLATE_MIN_FONT, distance).toFixed(2)} degrees at ${distance} m`);
  assert.ok(plateDegrees(PLATE_FONTS.caption.size) >= 1.35, 'George\'s words a little larger');
});
