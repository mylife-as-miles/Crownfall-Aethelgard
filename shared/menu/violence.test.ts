import assert from 'node:assert/strict';
import test from 'node:test';
import { MENU_TRANSLATIONS, SUPPORTED_LOCALES, translate } from './localization';
import {
  DEFAULT_VIOLENCE_INTENSITY, VIOLENCE_COPY, VIOLENCE_INTENSITIES, cycleViolenceIntensity, normalizeViolenceIntensity,
} from './violence';
import { GORE_INTENSITIES, DEFAULT_GORE_INTENSITY } from '../../web/src/scene/gore/GoreTypes';
import { INITIAL_PREFERENCES, normalizePreferences } from '../../main game/src/settings-types';

test('Violence Intensity has three levels, cinematic by default, the same as the Gore Director', () => {
  assert.deepEqual([...VIOLENCE_INTENSITIES], ['minimal', 'cinematic', 'full']);
  assert.deepEqual([...VIOLENCE_INTENSITIES], [...GORE_INTENSITIES]);
  assert.equal(DEFAULT_VIOLENCE_INTENSITY, 'cinematic');
  assert.equal(DEFAULT_VIOLENCE_INTENSITY, DEFAULT_GORE_INTENSITY);
  for (const bad of [undefined, null, '', 'gory', 2, {}]) assert.equal(normalizeViolenceIntensity(bad), 'cinematic');
  for (const level of VIOLENCE_INTENSITIES) assert.equal(normalizeViolenceIntensity(level), level);
  assert.deepEqual(VIOLENCE_INTENSITIES.map(level => cycleViolenceIntensity(level, 1)), ['cinematic', 'full', 'minimal']);
  assert.deepEqual(VIOLENCE_INTENSITIES.map(level => cycleViolenceIntensity(level, -1)), ['full', 'minimal', 'cinematic']);
});

test('desktop settings normalize saved violence levels', () => {
  assert.equal(INITIAL_PREFERENCES.violence, 'cinematic');
  assert.equal(normalizePreferences({ violence: 'full' }).violence, 'full');
  assert.equal(normalizePreferences({ violence: 'extreme' }).violence, 'cinematic', 'an unknown saved level falls back');
  assert.equal(normalizePreferences({}).violence, 'cinematic', 'an old save acquires the default');

});

test('every string of the setting is translated in every offered language', () => {
  const strings = [VIOLENCE_COPY.label, ...Object.values(VIOLENCE_COPY.values), VIOLENCE_COPY.description, VIOLENCE_COPY.noMatch, VIOLENCE_COPY.questMatches];
  for (const source of strings) {
    assert.ok(source in MENU_TRANSLATIONS, source);
    for (const { value } of SUPPORTED_LOCALES) if (value !== 'en') assert.notEqual(translate(source, value), source, `${value}: ${source}`);
  }

});
