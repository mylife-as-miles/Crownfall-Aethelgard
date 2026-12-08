import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultHeraldry } from '../../../shared/legacy/content/heraldry';
import { LEGACY_COPY } from '../../../shared/legacy/content/copy';
import { LEGACY_EXPLORATION_COPY as COPY } from '../../../shared/legacy/exploration/copy';
import type { LegacyExplorationSnapshot } from '../../../shared/legacy/exploration/contract';
import { reduceLegacy } from '../../../shared/legacy/domain/reducer';
import { createLegacyState } from '../../../shared/legacy/domain/state';
import { LEGACY_LANDMARKS } from '../../../shared/legacy/environment-contract';
import { SettlementEditor } from '../../../shared/legacy/settlement/editor';
import { SETTLEMENT_TOOLS } from '../../../shared/legacy/settlement/contract';
import type { SettlementSurface } from '../../../shared/legacy/settlement/validation';
import { LEGACY_STORAGE_KEY } from '../../../shared/legacy/domain/persistence';
import { createLegacyFlow, reduceLegacyFlow } from './legacy-flow';
import { buildLegacyDockModel, buildLegacyPanelModel } from './legacy-view-model';
import type { LegacyModelInput } from './legacy-view-model';

function input(changes: Partial<LegacyExplorationSnapshot> = {}): LegacyModelInput {
  const state = reduceLegacy(createLegacyState(), { type: 'found-banner', nationId: 'korvenia', name: 'Test Banner',
    heraldry: defaultHeraldry('korvenia'), motto: null, at: '2026-11-04T12:00:00Z', seed: 12 }).state;
  const snapshot: LegacyExplorationSnapshot = {
    enabled: true, available: true, unavailableReason: null, status: 'idle', selectedMember: state.members[0].id,
    selectedMemberId: state.members[0].id, destination: null, location: { x: 0, y: 0, z: 0 }, progress: 0, error: null, paused: false,
    members: state.members.map((member, index) => ({ id: member.id, name: member.name, status: member.status,
      role: index === 0 ? 'representative' : 'levy', available: member.status === 'available' })),
    destinations: LEGACY_LANDMARKS.map(id => ({ id, label: LEGACY_COPY.landmarks[id].title, available: true, travelMode: 'walk' })),
    ...changes,
  };
  return { state, flow: reduceLegacyFlow(createLegacyFlow('korvenia'), { type: 'show', view: 'overview' }),
    session: { kind: 'stored', persistent: true, saved: true, saveFailed: false, label: null, error: null, reason: null, title: null },
    pause: { paused: false, canResume: true, reason: '' }, entered: true,
    environment: { kind: 'environment', ready: true, fallback: false }, hover: null, message: '',
    exploration: { requested: true, layout: 'bannerhold', changing: false, snapshot, canChange: true, context: null } };
}

const surface: SettlementSurface = { bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  groundAt: () => 0, dryAt: () => true, obstacles: [], paths: [] };
function editor(storage?: { getItem(key: string): string | null; setItem(key: string, value: string): void }) {
  return new SettlementEditor({ bannerId: 'test-banner', worldId: 'bannerhold', surface, storage: storage ?? null, initialCursor: [30, 30] });
}

test('idle holding exposes actual house counters and an icon dock without a persistent reading surface or party rail', () => {
  const source = input(), model = buildLegacyPanelModel(source), dock = buildLegacyDockModel(source, model);
  assert.equal(model.view, 'LegacyView_Overview');
  assert.equal(model.displays.Legacy_ReadingFrame, false);
  assert.equal(model.displays.Legacy_TerritoryContext, false);
  assert.equal(model.controls.Legacy_ExploreMember_0.visible, false);
  assert.equal(model.texts.Legacy_Holding_Name, source.state.banner!.name);
  assert.equal(model.texts.Legacy_Holding_Members, String(source.state.members.length));
  assert.equal(model.texts.Legacy_Holding_Recognition, String(source.state.standing.recognition));
  assert.equal(model.texts.Legacy_Holding_Conflicts, String(source.state.matches.length));
  assert.equal(model.texts.Legacy_Holding_Unread, String(source.state.notices.filter(n => n.status === 'unread').length));
  for (const id of LEGACY_LANDMARKS) assert.equal(dock.controls[`Legacy_DockLandmark_${id}`].visible, true);
  assert.equal(dock.controls.Legacy_DockBuild.visible, true);
  assert.equal(dock.controls.Legacy_DockFields, undefined);
  assert.equal(dock.controls.Legacy_DockBack.visible, false);
});

test('a selected landmark has a contextual journey and touch stop action with Home, Play and Exit preserved', () => {
  const source = input({ status: 'moving', destination: 'muster-grounds', progress: .35 });
  source.exploration!.context = 'muster-grounds';
  const model = buildLegacyPanelModel(source), dock = buildLegacyDockModel(source, model);
  assert.equal(model.displays.Legacy_TerritoryContext, true);
  assert.equal(model.displays.Legacy_ContextLandmark, true);
  assert.equal(model.texts.Legacy_ContextPrimary_Label, COPY.cancelTravel);
  assert.match(model.texts.Legacy_ExploreStatus, /35%/);
  assert.equal(dock.mirror.back, 'Legacy_ContextClose');
  assert.equal(dock.mirror.primary, 'Legacy_ContextPrimary');
  assert.equal(dock.controls['Legacy_DockLandmark_banner-hall'].visible, false);
  for (const id of ['Legacy_DockHome', 'Legacy_DockPlay', 'Legacy_DockExit']) assert.equal(dock.controls[id].enabled, true);
});

test('only arrival at the selected actual landmark offers inspection while exploring', () => {
  const source = input({ status: 'arrived', destination: 'war-record', progress: 1 });
  source.exploration!.context = 'war-record';
  let model = buildLegacyPanelModel(source);
  assert.equal(model.texts.Legacy_ContextPrimary_Label, LEGACY_COPY.landmarks['war-record'].action);
  source.exploration!.snapshot!.destination = 'route:walk-1';
  model = buildLegacyPanelModel(source);
  assert.match(model.texts.Legacy_ContextPrimary_Label, new RegExp(`^${COPY.walkTo}`));
  source.exploration!.snapshot!.paused = true;
  assert.equal(buildLegacyPanelModel(source).controls.Legacy_ContextPrimary.enabled, false);
});

test('member and environment choosers are contextual, use real availability, and keep Overview inspection available', () => {
  const source = input();
  source.exploration!.context = 'members';
  source.exploration!.snapshot!.members = source.exploration!.snapshot!.members.map(member => ({ ...member, available: false, status: 'captive' }));
  let model = buildLegacyPanelModel(source);
  assert.equal(model.texts.Legacy_ExploreMember_0_Name, source.state.members[0].name);
  assert.equal(model.controls.Legacy_ExploreMember_0.enabled, false);
  source.exploration!.context = 'environment';
  source.exploration!.changing = true;
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls['Legacy_Environment_golden-temple'].enabled, false);
  source.exploration!.context = 'muster-grounds'; source.exploration!.requested = false; source.exploration!.changing = false;
  source.exploration!.snapshot!.available = false;
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_ContextPrimary.enabled, true);
  assert.equal(model.texts.Legacy_ContextPrimary_Label, LEGACY_COPY.landmarks['muster-grounds'].action);
});

test('walking and explicit fast travel retain distinct truthful actions without changing a house', () => {
  const source = input(), before = JSON.stringify(source.state);
  source.exploration!.context = 'war-record';
  source.exploration!.snapshot!.destinations = source.exploration!.snapshot!.destinations.map(entry => ({ ...entry, travelMode: entry.id === 'war-record' ? 'fast-travel' : 'walk' }));
  assert.match(buildLegacyPanelModel(source).texts.Legacy_ContextPrimary_Label, new RegExp(`^${COPY.fastTravelTo}`));
  source.exploration!.context = 'banner-hall';
  assert.match(buildLegacyPanelModel(source).texts.Legacy_ContextPrimary_Label, new RegExp(`^${COPY.walkTo}`));
  for (let i = 0; i < 4; i++) { buildLegacyPanelModel(source); buildLegacyDockModel(source); }
  assert.equal(JSON.stringify(source.state), before);
});

test('an inspection-only fallback still names the actual roster and never offers a nonfunctional party selection', () => {
  const source = input(); source.exploration!.context = 'members'; source.exploration!.snapshot = null;
  const model = buildLegacyPanelModel(source);
  assert.equal(model.texts.Legacy_ExploreMember_0_Name, source.state.members[0].name);
  assert.equal(model.controls.Legacy_ExploreMember_0.visible, true);
  assert.equal(model.controls.Legacy_ExploreMember_0.enabled, false);
  assert.equal(model.texts.Legacy_PartyMessage, COPY.unavailableRenderer);
});

test('pause replaces contextual controls, requires tracked hands to Resume and preserves the pending journey', () => {
  const source = input({ status: 'moving', destination: 'banner-hall', progress: .2, paused: true });
  source.exploration!.context = 'banner-hall';
  source.pause = { paused: true, canResume: false, reason: 'Hand tracking lost' };
  const model = buildLegacyPanelModel(source), dock = buildLegacyDockModel(source, model);
  assert.equal(model.view, 'LegacyView_Pause');
  assert.equal(model.displays.Legacy_ReadingFrame, true);
  assert.equal(model.controls.Legacy_Resume.visible, false);
  assert.equal(dock.controls.Legacy_DockPlay.enabled, true);
  assert.equal(dock.controls.Legacy_DockExit.enabled, true);
  assert.equal(dock.controls['Legacy_DockLandmark_banner-hall'].visible, false);
  assert.equal(source.exploration!.snapshot!.progress, .2);
});

test('building preview enables valid Place and touch mirrors; committed buildings have no Rotate action', () => {
  const source = input(), estate = editor();
  estate.setSettlementTool('cottage');
  source.exploration!.context = 'placement'; source.settlement = { snapshot: estate.getSettlementSnapshot(), page: 0 };
  let model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorRotate.visible, true);
  assert.equal(model.controls.Legacy_EditorCommit.enabled, true);
  const dock = buildLegacyDockModel(source, model);
  assert.equal(dock.mirror.primary, 'Legacy_EditorCommit');
  assert.equal(dock.texts.Legacy_DockPrimary_Label, COPY.editor.place);
  assert.equal(dock.mirror.back, 'Legacy_EditorCancel');
  assert.equal(estate.commitSettlementPlacement(), true);
  source.exploration!.context = 'selection'; source.settlement.snapshot = estate.getSettlementSnapshot();
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorRotate.visible, false);
  assert.equal(model.controls.Legacy_EditorDelete.enabled, true);
  assert.equal(estate.rotateSettlementPreview(), false);
});

test('invalid ground and missing renderer APIs give honest unavailable controls rather than fake placements', () => {
  const source = input();
  const estate = new SettlementEditor({ bannerId: 'test-banner', worldId: 'bannerhold', surface: { ...surface, dryAt: () => false }, initialCursor: [30, 30] });
  estate.setSettlementTool('cottage'); source.exploration!.context = 'placement';
  source.settlement = { snapshot: estate.getSettlementSnapshot(), page: 0 };
  let model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorCommit.enabled, false);
  assert.ok(model.texts.Legacy_EditorPreviewStatus.includes(source.settlement.snapshot!.preview!.reason!));
  assert.equal(estate.commitSettlementPlacement(), false);
  assert.equal(estate.getSettlementSnapshot().placements.length, 0);
  source.exploration!.context = 'build'; source.settlement = { snapshot: null, page: 0 };
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorTool_cottage.enabled, false);
  assert.equal(model.texts.Legacy_EditorBuildStatus, COPY.editor.unavailable);
});

test('actual placed buildings paginate and can be selected or removed independently of the house save', () => {
  const values = new Map<string, string>();
  const source = input(), before = JSON.stringify(source.state), estate = editor({ getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } });
  for (const [x, z] of [[-30, 30], [30, 30], [30, -30]]) { estate.setSettlementTool('cottage'); estate.setSettlementCursor(x, z); assert.equal(estate.commitSettlementPlacement(), true); }
  source.exploration!.context = 'placements'; source.settlement = { snapshot: estate.getSettlementSnapshot(), page: 1 };
  let model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorItem_0.visible, true);
  assert.equal(model.controls.Legacy_EditorItem_1.visible, false);
  assert.equal(model.controls.Legacy_EditorPrevious.enabled, true);
  assert.equal(model.controls.Legacy_EditorNext.enabled, false);
  const placements = estate.getSettlementSnapshot().placements;
  const last = placements[placements.length - 1];
  assert.equal(estate.selectSettlementPlacement(last.id), true);
  source.exploration!.context = 'selection'; source.settlement.snapshot = estate.getSettlementSnapshot();
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorDelete.enabled, true);
  assert.equal(estate.deleteSettlementPlacement(last.id), true);
  assert.equal(estate.getSettlementSnapshot().placements.length, 2);
  assert.equal(values.has(LEGACY_STORAGE_KEY), false);
  assert.equal(JSON.stringify(source.state), before);
});

test('estate storage failure never inherits the banner Saved label and remains visible in the selected context', () => {
  const source = input();
  const estate = editor({ getItem: () => null, setItem: () => { throw new Error('device storage unavailable'); } });
  estate.setSettlementTool('cottage'); assert.equal(estate.commitSettlementPlacement(), true);
  source.exploration!.context = 'selection'; source.settlement = { snapshot: estate.getSettlementSnapshot(), page: 0 };
  assert.ok(source.settlement.snapshot!.storageError);
  const model = buildLegacyPanelModel(source), dock = buildLegacyDockModel(source, model);
  assert.equal(dock.texts.Legacy_DockLabel, COPY.editor.unsaved);
  assert.ok(model.texts.Legacy_EditorSelectionBody.includes(source.settlement.snapshot!.storageError!));
});

test('the combined source catalogue exposes all four building tools across bounded pages', () => {
  const source = input(), estate = editor();
  source.exploration!.context = 'build'; source.settlement = { snapshot: estate.getSettlementSnapshot(), page: 0 };
  let model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorTool_cottage.visible, true);
  assert.equal(model.controls.Legacy_EditorTool_storehouse.visible, true);
  assert.equal(model.controls.Legacy_EditorTool_pavilion.visible, false);
  assert.equal(model.controls['Legacy_EditorTool_ruin-arch'].visible, false);
  assert.equal(model.controls.Legacy_EditorNext.enabled, true);
  assert.equal(model.controls.Legacy_EditorPrevious.enabled, false);
  source.settlement.page = 1;
  model = buildLegacyPanelModel(source);
  assert.equal(model.controls.Legacy_EditorTool_cottage.visible, false);
  assert.equal(model.controls.Legacy_EditorTool_pavilion.visible, true);
  assert.equal(model.controls['Legacy_EditorTool_ruin-arch'].visible, true);
  assert.equal(model.controls.Legacy_EditorNext.enabled, false);
  assert.equal(model.controls.Legacy_EditorPrevious.enabled, true);
  assert.equal(model.controls.Legacy_EditorNewField, undefined, 'obsolete farming controls are absent');
});

test('pavilion and stone arch use their fixed metadata footprints without farming controls', () => {
  for (const kind of ['pavilion', 'ruin-arch'] as const) {
    const source = input(), estate = editor(), metadata = SETTLEMENT_TOOLS.find(tool => tool.id === kind)!;
    assert.equal(estate.setSettlementTool(kind), true);
    const snapshot = estate.getSettlementSnapshot();
    assert.equal(snapshot.preview!.width, metadata.width);
    assert.equal(snapshot.preview!.depth, metadata.depth);
    assert.equal(snapshot.preview!.valid, true, 'the actual 3m arch depth remains valid');
    source.exploration!.context = 'placement'; source.settlement = { snapshot, page: 0 };
    let model = buildLegacyPanelModel(source);
    assert.equal(model.texts.Legacy_ContextTitle, metadata.label);
    assert.ok(model.texts.Legacy_EditorPreviewStatus.includes(`${metadata.width} x ${metadata.depth} m`));
    assert.equal(model.controls.Legacy_EditorCommit.enabled, true);
    assert.equal(model.controls.Legacy_EditorRotate.visible, true);
    assert.ok(!Object.keys(model.controls).some(id => /Legacy_Editor(?:Crop|NewField|FieldOptions|Width|Depth|ChangeCrop|SelectionCrop)/.test(id)));
    assert.equal(estate.commitSettlementPlacement(), true);
    source.exploration!.context = 'selection'; source.settlement.snapshot = estate.getSettlementSnapshot();
    model = buildLegacyPanelModel(source);
      assert.equal(model.controls.Legacy_EditorRotate.visible, false);
  }
});
