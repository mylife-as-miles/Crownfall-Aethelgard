import assert from 'node:assert/strict';
import test from 'node:test';
import { EALDHOLT_VILLAGE_POPULATION as POP } from './village-population';
import { advanceDemography, createDemography, demographyEventText, demographyStatus, parseDemography, serializeDemography } from './village-demography';

test('over a season villagers die, households mourn, and the empty places are filled by births and newcomers', () => {
  let save = createDemography('test-world'), deaths = 0, births = 0, newcomers = 0;
  const seen: string[] = [];
  for (let day = 1; day <= 120; day++) {
    const step = advanceDemography(save, day);
    save = step.save;
    for (const event of step.events) {
      seen.push(event.id);
      if (event.kind === 'death') {
        deaths++;
        const status = demographyStatus(save, day);
        assert.ok(status.hidden.has(event.residentId), 'the dead are no longer seen');
        const house = POP.households.find(h => h.id === event.householdId)!;
        for (const member of house.memberIds) if (member !== event.residentId && !status.hidden.has(member) && Math.floor(event.minute / 1440) >= day - 2)
          assert.ok(status.homebound.has(member), 'the household mourns at home');
        assert.match(demographyEventText(event), /died of (old age|a fever|an accident while cutting wood)\. The household mourns\.$/);
      }
      if (event.kind === 'birth') { births++; assert.ok(demographyStatus(save, day).hidden.has(event.residentId), 'an infant is cared for indoors'); }
      if (event.kind === 'newcomer') { newcomers++; const s = demographyStatus(save, day); assert.ok(!s.hidden.has(event.residentId) && s.newcomers.has(event.residentId)); }
    }
  }
  assert.ok(deaths >= 5 && deaths <= 40, `${deaths} deaths in 120 days`);
  assert.ok(births + newcomers >= deaths - 8, `${births} births and ${newcomers} newcomers refill the ${deaths} places`);
  assert.equal(new Set(seen).size, seen.length, 'no event is recorded twice');
  // Mourning ends after two days.
  const later = demographyStatus(save, 500);
  assert.equal([...later.homebound].length, 0);
});

test('the same world reloads to the same history; another world has its own', () => {
  const run = (key: string) => { let s = createDemography(key); for (let d = 1; d <= 60; d++) s = advanceDemography(s, d).save; return s; };
  const a = run('house-a'), again = run('house-a'), b = run('house-b');
  assert.deepEqual(a, again);
  assert.notDeepEqual(a.events.map(e => e.id), b.events.map(e => e.id));
  const restored = parseDemography(serializeDemography(a), 'house-a');
  assert.deepEqual(restored, a);
  assert.deepEqual(parseDemography(serializeDemography(a), 'house-b'), createDemography('house-b'), 'a save from another world is not adopted');
  // Advancing in one jump gives the same result as day by day.
  let stepwise = createDemography('house-a');
  for (let d = 1; d <= 60; d++) stepwise = advanceDemography(stepwise, d).save;
  assert.deepEqual(advanceDemography(createDemography('house-a'), 60).save.places, stepwise.places);
});

test('elders die more often than the young', () => {
  const tally = new Map<string, number>(), count = new Map<string, number>();
  for (const r of POP.residents) count.set(r.ageBand, (count.get(r.ageBand) ?? 0) + 1);
  for (let w = 0; w < 30; w++) {
    let s = createDemography(`w${w}`);
    for (const e of advanceDemography(s, 60).events) if (e.kind === 'death') { const band = POP.residents.find(r => r.id === e.residentId)!.ageBand; tally.set(band, (tally.get(band) ?? 0) + 1); }
    s = createDemography(`w${w}`);
  }
  const rate = (band: string) => (tally.get(band) ?? 0) / (count.get(band) ?? 1);
  assert.ok(rate('elder') > 3 * rate('adult'), `elder ${rate('elder').toFixed(2)} vs adult ${rate('adult').toFixed(2)}`);
});
