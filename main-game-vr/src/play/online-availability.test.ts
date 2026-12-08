import assert from 'node:assert/strict';
import test from 'node:test';
import { originalPlaySetupEntry, readOriginalPlaySetup } from '../../../shared/play/original-play-link';
import { createQuestState, reduceQuestState } from '../quest-state';
import { questOnlineEntry } from './online-availability';

const play = () => reduceQuestState(createQuestState(), { type: 'nav', screen: 'play' });

test('Online Duel opens the desktop online lobby on the menu panel only where online play is offered', () => {
  const unavailable = reduceQuestState(play(), { type: 'play', id: 'online-duel' });
  assert.equal(unavailable.modal, 'online-duel', 'without online play the card keeps its unavailable dialog');
  const offered = reduceQuestState(play(), { type: 'play', id: 'online-duel', online: true });
  assert.equal(offered.modal, null);
  assert.equal(offered.screen, 'match-setup');
  assert.equal(offered.playMode, 'online-duel');
  assert.equal(reduceQuestState(offered, { type: 'back' }).screen, 'play');
  assert.equal(reduceQuestState(play(), { type: 'play', id: 'classic', online: true }).playMode, 'classic', 'the flag changes nothing else');
});

test('the setup link carries the online mode, and the local transport only from a build that offers it', () => {
  const entry = originalPlaySetupEntry('https://localhost:8081/', 'online-duel');
  assert.deepEqual(readOriginalPlaySetup(entry.search), { mode: 'online-duel' });
  assert.equal(questOnlineEntry(new URL(entry), null).searchParams.get('onlineLocal'), null);
  assert.equal(questOnlineEntry(new URL(entry), { transport: 'supabase', url: 'https://a.supabase.co', key: 'k', local: false }).searchParams.get('onlineLocal'), null);
  assert.equal(questOnlineEntry(new URL(entry), { transport: 'local', local: true }).searchParams.get('onlineLocal'), '1');
  assert.equal(readOriginalPlaySetup('?questSetup=1&mode=online-race'), null);
});
