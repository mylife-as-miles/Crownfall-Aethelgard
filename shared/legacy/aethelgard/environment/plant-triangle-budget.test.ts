import assert from 'node:assert/strict';
import test from 'node:test';
import {ealdholtPlantTriangleBudget} from './plant-triangle-budget';
import {EALDHOLT_GROUNDCOVER_VISIBILITY} from './groundcover-visibility';

test('Extra High keeps the plant budgets the village was built and approved with; High is tuned below it', () => {
  const each = (kind: 'trees' | 'groundcover' | 'regionalGroundcover') => (['low', 'medium', 'high', 'ultra'] as const).map(q => ealdholtPlantTriangleBudget(kind, q));
  assert.deepEqual(each('trees'), [700_000, 3_000_000, 6_000_000, 9_000_000]);
  assert.deepEqual(each('groundcover'), [200_000, 900_000, 2_000_000, 3_000_000]);
  assert.deepEqual(each('regionalGroundcover'), [120_000, 250_000, 320_000, 400_000]);
  for (const quality of ['low', 'medium', 'high', 'ultra'] as const) {
    assert.equal(EALDHOLT_GROUNDCOVER_VISIBILITY[quality].triangleBudget, ealdholtPlantTriangleBudget('groundcover', quality));
  }
});

test('each quality step up never draws fewer plants', () => {
  for (const kind of ['trees', 'groundcover', 'regionalGroundcover'] as const) {
    assert.ok(ealdholtPlantTriangleBudget(kind, 'low') < ealdholtPlantTriangleBudget(kind, 'medium'));
    assert.ok(ealdholtPlantTriangleBudget(kind, 'medium') < ealdholtPlantTriangleBudget(kind, 'high'));
    assert.ok(ealdholtPlantTriangleBudget(kind, 'high') < ealdholtPlantTriangleBudget(kind, 'ultra'));
  }
});
