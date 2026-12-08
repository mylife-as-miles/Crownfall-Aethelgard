import assert from 'node:assert/strict';
import test from 'node:test';
import { EALDHOLT_VILLAGE_POPULATION as POP, type PopulationResident } from './village-population';
import { createVillageAmbientLife, VILLAGE_AMBIENT_DAY } from './village-ambient-life';
import { resolvePopulationPresentation, displayPopulationActivity } from './village-activity-presentation';
import type { VillageSiteLayout, VillageSitePoint } from './village-site';
import type { VillagePopulationResidentState, VillagePopulationSample } from './village-population-runtime';

// A small made-up lane: two house doors, a run of lane points and the well, 2 m apart, as the measured grid is.
const crowd = POP.residents.filter(r => r.appearance.kind === 'crowd');
const [ada, bran, cole] = [crowd[0], crowd.find(r => r.homePlaceId !== crowd[0].homePlaceId)!, crowd[2]];
const ids = ['candidate-v1-door-1', 'candidate-v1-grid-1', 'candidate-v1-grid-2', 'candidate-v1-grid-3', 'candidate-v1-well-1', 'candidate-v1-door-2'];
const point = (i: number): VillageSitePoint => [i * 2, 1, 0];
const site = {
  profile: 'desktop', sourceSha256: 'a'.repeat(64), frame: 'source-root-local-metres', capsule: { height: 3.5, radius: 0.85 },
  anchors: ids.map((id, i) => ({ id, sourceActor: 'Landscape', sourceGroundPoint: point(i), capsuleBottomPoint: point(i), standingOnly: true })),
  routes: ids.slice(1).map((id, i) => ({ id: `r${i}`, from: ids[i], to: id, reversible: true, lengthMetres: 2,
    sourceGroundPolyline: [point(i), point(i + 1)], capsuleBottomPolyline: [point(i), point(i + 1)] })),
  placeBindings: [],
  residentPlaceBindings: [
    { residentId: ada.id, placeId: ada.homePlaceId, anchorId: ids[0], status: 'mapped-exterior' },
    { residentId: cole.id, placeId: cole.homePlaceId, anchorId: ids[0], status: 'mapped-exterior' },
    { residentId: bran.id, placeId: bran.homePlaceId, anchorId: ids[5], status: 'mapped-exterior' },
  ],
} as unknown as VillageSiteLayout;
const clock = (minute: number) => ({ simulatedElapsedMilliseconds: minute * 4000, millisecondsPerWorldMinute: 4000 });

function heldState(r: PopulationResident, patch: Partial<VillagePopulationResidentState> = {}): VillagePopulationResidentState {
  const slot = r.registry.routine[0];
  return { residentId: r.id, tier: r.fidelityTier, activity: slot.activity, roleClip: null, availableRoleClips: r.appearance.motion.roleClips,
    scheduledPlaceId: slot.placeId, placeId: null, fromPlaceId: r.homePlaceId, slotIndex: 0, slotStartMinute: slot.startMinute, slotEndMinute: slot.endMinute,
    status: 'unmapped', reason: 'place-unmapped', position: null, yawRadians: 0, moving: false, presentable: false, ...patch };
}
function sampleAt(minute: number, residents: readonly VillagePopulationResidentState[]): VillagePopulationSample {
  const day = Math.floor(minute / 1440);
  return { generation: 1, time: { absoluteWorldMinute: Math.floor(minute), dayIndex: day, dayMinute: Math.floor(minute) - day * 1440,
    fractionalMinute: minute - Math.floor(minute), elapsedWorldMinutes: minute, deferredMilliseconds: 0 },
    residents, counts: { total: 100, households: 25, major: 20, scheduled: 80, mapped: 0, unmapped: residents.length, moving: 0, blocked: 0 } } as VillagePopulationSample;
}
const onNetwork = (p: readonly number[]) => Math.abs(p[1] - 1) < 1e-9 && p[0] >= -0.5 && p[0] <= 10.5 && Math.abs(p[2]) <= 0.46;

/** Minutes in the day window at which the villager is out, sampled every 5 minutes. */
function outMinutes(life: ReturnType<typeof createVillageAmbientLife>, r: PopulationResident, day = 0): number[] {
  const out: number[] = [];
  for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m <= VILLAGE_AMBIENT_DAY.lastMinute; m += 5) {
    const shown = life.apply(sampleAt(day * 1440 + m, [heldState(r)]), clock(day * 1440 + m), 1.3).residents[0];
    if (shown.ambient) out.push(m);
  }
  return out;
}

test('a villager the population cannot show goes out on errands along the certified lane during the day', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  const out = outMinutes(life, ada);
  assert.ok(out.length >= 10, `out for ${out.length * 5} of the day's minutes`);
  for (const m of out) {
    const shown = life.apply(sampleAt(m, [heldState(ada)]), clock(m), 1.3).residents[0];
    assert.ok(onNetwork(shown.position!), `${m}: ${shown.position} stays on the certified lane`);
    assert.equal(shown.presentable, true);
    assert.equal(shown.moving, shown.ambient!.phase === 'walking');
    const presentation = resolvePopulationPresentation(shown);
    assert.equal(presentation.presentable, true, `${m}: ${presentation.reason}`);
    assert.equal(presentation.motion, shown.moving ? 'walk' : 'idle');
    assert.match(displayPopulationActivity(shown), /^(Walks through the village|Pauses on the way|Stops for a word)\.$/);
  }
});

test('nobody is out at night, sheltering, or while the population already shows them', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  const minute = 1440 + 120;
  assert.equal(life.apply(sampleAt(minute, [heldState(ada)]), clock(minute), 1.3).residents[0].ambient, undefined);
  const noon = outMinutes(life, ada)[0];
  const visible = heldState(ada, { status: 'at-place', reason: null, presentable: true, position: [4, 1, 0], placeId: ada.registry.routine[0].placeId });
  const sheltering = heldState(ada, { lifeIntent: { residentId: ada.id, activityKey: 'shelter', reason: 'weather', indoor: true } as never });
  const travelling = heldState(ada, { status: 'travelling', moving: true, presentable: true, position: [2, 1, 0] });
  for (const real of [sheltering, travelling]) {
    const shown = life.apply(sampleAt(noon, [real]), clock(noon), 1.3).residents[0];
    assert.equal(shown, real, 'the real state is kept untouched');
  }
  const shownVisible = life.apply(sampleAt(noon, [visible]), clock(noon), 1.3).residents[0];
  if (resolvePopulationPresentation(visible).presentable) assert.equal(shownVisible, visible);
});

test('the same world, villager and day always give the same errands', () => {
  const a = createVillageAmbientLife(site, 'test-world'), b = createVillageAmbientLife(site, 'test-world');
  assert.deepEqual(outMinutes(a, ada), outMinutes(b, ada));
  assert.notDeepEqual(outMinutes(a, ada, 0), outMinutes(a, ada, 1), 'another day is another set of errands');
});

test('a walker moves smoothly between samples at walking pace', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m < VILLAGE_AMBIENT_DAY.lastMinute; m += 0.25) {
    const shown = life.apply(sampleAt(m, [heldState(ada)]), clock(m), 1.3).residents[0];
    if (shown.ambient?.phase !== 'walking') continue;
    let previous = shown.position!;
    for (let step = 1; step <= 10; step++) {
      const seconds = m * 4 + step * 0.1; // the animation clock: 4 s of simulated time per world minute
      const pose = life.poseAt(ada.id, seconds);
      if (pose?.phase !== 'walking') break;
      const moved = Math.hypot(pose.position[0] - previous[0], pose.position[2] - previous[2]);
      assert.ok(moved <= 1.3 * 0.1 * 1.6 + 0.05, `${moved} m in 0.1 s`);
      previous = pose.position;
    }
    return;
  }
  assert.fail('no walk found in the day');
});

test('two villagers pausing side by side turn to each other and talk', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m <= VILLAGE_AMBIENT_DAY.lastMinute; m += 1) {
    const shown = life.apply(sampleAt(m, [heldState(ada), heldState(bran), heldState(cole)]), clock(m), 1.3).residents;
    const chatting = shown.filter(r => r.ambient?.phase === 'chatting');
    if (!chatting.length) continue;
    assert.equal(chatting.length % 2, 0);
    const [a, b] = chatting;
    const toward = Math.atan2(b.position![0] - a.position![0], b.position![2] - a.position![2]);
    assert.ok(Math.abs(Math.atan2(Math.sin(a.yawRadians - toward), Math.cos(a.yawRadians - toward))) < 1e-9);
    const quiet = life.withoutChat(a);
    assert.equal(quiet.ambient?.phase, 'pausing');
    assert.equal(life.stats.chatting, chatting.length);
    return;
  }
  assert.fail('nobody met in the day');
});

// ---- links, work and passing -------------------------------------------------------------------------------------
import { proposeVillageAmbientLinks } from './village-ambient-life';

// Two separate lanes 3 m apart (no route between them), and a woodcutter living on the first.
const woodcutter = crowd.find(r => r.appearance.motion.roleClips.includes('work_chop_wood'))!;
const laneA = ['candidate-v1-door-9', 'candidate-v1-grid-90', 'candidate-v1-grid-91', 'candidate-v1-grid-92'];
const laneB = ['candidate-v1-grid-93', 'candidate-v1-well-94', 'candidate-v1-grid-95'];
const lanePoint = (id: string): VillageSitePoint => laneA.includes(id) ? [laneA.indexOf(id) * 2, 1, 0] : [laneB.indexOf(id) * 2, 1, 3];
const split = {
  ...site,
  anchors: [...laneA, ...laneB].map(id => ({ id, sourceActor: 'Landscape', sourceGroundPoint: lanePoint(id), capsuleBottomPoint: lanePoint(id), standingOnly: true })),
  routes: [...laneA.slice(1).map((id, i) => [laneA[i], id]), ...laneB.slice(1).map((id, i) => [laneB[i], id])].map(([from, to], i) => ({ id: `s${i}`, from, to, reversible: true, lengthMetres: 2,
    sourceGroundPolyline: [lanePoint(from), lanePoint(to)], capsuleBottomPolyline: [lanePoint(from), lanePoint(to)] })),
  residentPlaceBindings: [{ residentId: woodcutter.id, placeId: woodcutter.homePlaceId, anchorId: laneA[0], status: 'mapped-exterior' }],
} as unknown as VillageSiteLayout;

test('separate walking areas are joined by the shortest level links, and a refused link gives way to the next best', () => {
  const links = proposeVillageAmbientLinks(split);
  assert.equal(links.length, 1, 'one link joins two areas');
  assert.equal(links[0].gap, 3);
  const again = proposeVillageAmbientLinks(split, { rejected: new Set([`${links[0].from}>${links[0].to}`]) });
  assert.equal(again.length, 1); assert.notEqual(`${again[0].from}>${again[0].to}`, `${links[0].from}>${links[0].to}`);
  assert.equal(proposeVillageAmbientLinks(split, { maxGap: 2 }).length, 0, 'never a long jump');
  const life = createVillageAmbientLife(split, 'test-world', { links });
  assert.equal(life.stats.areas, 1, 'the linked village is one walking area');
});

test('a woodcutter cuts wood beside a real tree with their own clip and carries the bundle home', () => {
  const tree: VillageSitePoint = [4, 1, 2];
  const life = createVillageAmbientLife(split, 'test-world', { links: proposeVillageAmbientLinks(split), trees: [tree] });
  assert.ok(life.stats.spots.timber > 0);
  let worked = false, carried = false;
  for (let day = 0; day < 4 && !(worked && carried); day++) for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m <= VILLAGE_AMBIENT_DAY.lastMinute; m += 1) {
    const at = day * 1440 + m, shown = life.apply(sampleAt(at, [heldState(woodcutter)]), clock(at), 1.3).residents[0];
    if (shown.ambient?.phase === 'working' && shown.ambient.job === 'timber') {
      worked = true;
      assert.ok(Math.hypot(tree[0] - shown.position![0], tree[2] - shown.position![2]) <= 3.5, 'beside the tree');
      const p = resolvePopulationPresentation(shown);
      assert.equal(p.presentable, true, String(p.reason)); assert.equal(p.motion, 'work'); assert.equal(p.activity.roleClip, shown.ambient.clip);
      assert.equal(displayPopulationActivity(shown), 'Cuts wood among the trees.');
    }
    if (shown.ambient?.phase === 'walking' && shown.ambient.job === 'timber' && shown.ambient.carry) {
      carried = true;
      const p = resolvePopulationPresentation(shown);
      assert.equal(p.motion, 'walk'); assert.equal(p.activity.roleClip, shown.ambient.carry);
      assert.equal(displayPopulationActivity(shown), 'Carries firewood home.');
      const quiet = life.plain(shown);
      assert.equal(quiet.ambient?.carry, undefined, 'a body without the carry clip walks plainly');
    }
  }
  assert.ok(worked, 'worked during four days'); assert.ok(carried, 'carried wood home');
});

test('walkers keep to the right, so two people on one path in opposite directions pass apart', () => {
  // The same path walked both ways: the right-hand offsets land on opposite sides of its line.
  const life = createVillageAmbientLife(site, 'test-world');
  const poses: { dir: number; z: number }[] = [];
  for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m < VILLAGE_AMBIENT_DAY.lastMinute && poses.length < 200; m += 0.1) {
    const shown = life.apply(sampleAt(m, [heldState(ada)]), clock(m), 1.3).residents[0];
    if (shown.ambient?.phase !== 'walking' || !shown.position) continue;
    const x = shown.position[0];
    if (x > 1.5 && x < 8.5) poses.push({ dir: Math.sign(Math.sin(shown.yawRadians)), z: shown.position[2] });
  }
  const east = poses.filter(p => p.dir > 0), west = poses.filter(p => p.dir < 0);
  assert.ok(east.length && west.length, 'walked both ways');
  // Facing east (+x) the right hand points north (+z); facing west it points south. Near a stop the walker eases onto
  // the line itself, so compare the averages.
  const mean = (list: { z: number }[]) => list.reduce((s, p) => s + p.z, 0) / list.length;
  assert.ok(mean(east) > 0.12 && mean(west) < -0.12, `eastward ${mean(east).toFixed(2)} m north, westward ${mean(west).toFixed(2)} m south`);
  assert.ok(mean(east) - mean(west) > 0.3, 'the two directions pass at least 0.3 m apart');
});

test('people stopping to talk stand a body-width apart', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  for (let m = VILLAGE_AMBIENT_DAY.firstMinute; m <= VILLAGE_AMBIENT_DAY.lastMinute; m += 1) {
    const chatting = life.apply(sampleAt(m, [heldState(ada), heldState(bran), heldState(cole)]), clock(m), 1.3).residents.filter(r => r.ambient?.phase === 'chatting');
    if (chatting.length < 2) continue;
    const [a, b] = chatting;
    assert.ok(Math.abs(Math.hypot(a.position![0] - b.position![0], a.position![2] - b.position![2]) - 0.9) < 1e-9);
    return;
  }
  assert.fail('nobody met');
});

test('demography hides the dead and keeps mourners at home', () => {
  const life = createVillageAmbientLife(site, 'test-world');
  const noon = outMinutes(life, ada)[0];
  life.setDemography({ hidden: new Set([ada.id]), homebound: new Set([bran.id]) });
  const [a, b] = life.apply(sampleAt(noon, [heldState(ada, { presentable: true, status: 'at-place', position: [2, 1, 0], reason: null }), heldState(bran)]), clock(noon), 1.3).residents;
  assert.equal(a.presentable, false); assert.equal(a.position, null); assert.equal(a.ambient, undefined, 'the dead are not seen, not even on an errand');
  assert.equal(b.ambient, undefined, 'a mourner is not sent on errands');
  life.setDemography(null);
  assert.ok(outMinutes(life, ada).length > 0, 'without demography the errands return');
});
