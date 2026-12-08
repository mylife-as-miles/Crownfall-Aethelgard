import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { SUPPORTED_LOCALES } from '../../shared/menu/localization';
import { adjustQuestPreference, DEFAULT_QUEST_PREFERENCES, getQuestSettingsRows, normalizeQuestPreferences, resetQuestPreferences } from './quest-state';
import { questMenuLabels } from './menu-localization';

test('Quest languages migrate old saves and cycle through all native choices', () => {
  assert.equal(normalizeQuestPreferences({}).locale, 'en');
  assert.equal(normalizeQuestPreferences({ locale: 'broken' }).locale, 'en');
  assert.equal(normalizeQuestPreferences({ locale: 'ja' }).locale, 'ja');
  let prefs = normalizeQuestPreferences(DEFAULT_QUEST_PREFERENCES);
  for (const locale of SUPPORTED_LOCALES) {
    assert.equal(prefs.locale, locale.value);
    const language = getQuestSettingsRows('general', prefs).find(row => row.id === 'language')!;
    assert.equal(language.value, locale.label); assert.equal(language.action, 'language');
    prefs = adjustQuestPreference(prefs, 'language');
  }
  assert.equal(prefs.locale, 'en');
  assert.equal(adjustQuestPreference(prefs, 'language', -1).locale, 'pcm');
  assert.equal(normalizeQuestPreferences({ locale: 'pcm-NG' }).locale, 'pcm');
  assert.equal(getQuestSettingsRows('general', normalizeQuestPreferences({ locale: 'pcm' }))[0].label, 'Language');
  assert.equal(questMenuLabels('pcm').Btn_Back_Label, 'Go back');
});

test('localized presentation preserves native action IDs and unrelated preferences', () => {
  const prefs = normalizeQuestPreferences({ locale: 'fr', volume: 10 });
  const rows = getQuestSettingsRows('general', prefs);
  assert.equal(rows[0].label, 'Langue');
  assert.equal(rows[0].id, 'language');
  assert.equal(questMenuLabels('es').Nav_Settings_Title, 'AJUSTES');
  assert.equal(questMenuLabels('ja').Btn_Back_Label, '戻る');
  const reset = resetQuestPreferences(prefs, 'general');
  assert.equal(reset.locale, 'en'); assert.equal(reset.volume, 10);
  assert.equal(resetQuestPreferences(prefs, 'audio').locale, 'fr');
});

test('CJK fonts are local TTFs with redistribution licenses', async () => {
  const hashes = {
    NotoSansSC: 'a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da',
    NotoSansJP: 'c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f',
  };
  for (const family of ['NotoSansSC', 'NotoSansJP']) {
    const font = await readFile(new URL(`../public/fonts/locales/${family}.ttf`, import.meta.url));
    assert.equal(font.readUInt32BE(0), 0x00010000);
    const canonical = await readFile(new URL(`../../main game/public/fonts/locales/${family}.ttf`, import.meta.url));
    const hash = createHash('sha256').update(canonical).digest('hex');
    assert.equal(hash, hashes[family as keyof typeof hashes]);
    assert.equal(createHash('sha256').update(font).digest('hex'), hash, 'Quest copy matches the tracked source');
    const license = await readFile(new URL(`../public/fonts/locales/${family}-OFL.txt`, import.meta.url), 'utf8');
    assert.match(license, /SIL OPEN FONT LICENSE/);
  }
});
