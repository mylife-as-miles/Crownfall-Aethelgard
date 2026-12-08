import assert from 'node:assert/strict';
import test from 'node:test';
import { endXrSession, launchXrSession, type XrSessionHost } from './xr-launch.js';

const instant = () => Promise.resolve();

function host(answer: 'grant' | 'deny' | 'throw' | 'never', polls = 3): XrSessionHost & { ended: number } {
  let pending = false, session: { end(): Promise<void> } | undefined, left = polls;
  const world = {
    ended: 0,
    launchXR() {
      if (answer === 'throw') throw new Error('no xr');
      pending = true;
    },
    get sessionRequestPending() {
      if (pending && answer !== 'never' && --left <= 0) {
        pending = false;
        if (answer === 'grant') session = { end: async () => { world.ended += 1; session = undefined; } };
      }
      return pending;
    },
    get xrSession() { return session; },
  };
  return world;
}

test('Enter VR reports a session the browser refused, which IWSDK never throws for (Q-01)', async () => {
  const errors: unknown[] = []; const error = console.error; console.error = (...args) => errors.push(args);
  try {
    assert.equal(await launchXrSession(host('grant'), { poll: instant }), 'started');
    assert.equal(await launchXrSession(host('deny'), { poll: instant }), 'refused');
    assert.equal(await launchXrSession(host('throw'), { poll: instant }), 'refused');
    assert.equal(await launchXrSession(host('never'), { poll: instant, patienceMs: 500 }), 'waiting', 'an open headset prompt is not a failure');
  } finally { console.error = error; }
  assert.equal(errors.length, 1, 'a throw leaves a trace');
});

test('Exit VR waits for the session to end', async () => {
  const world = host('grant', 1);
  assert.equal(await launchXrSession(world, { poll: instant }), 'started');
  await endXrSession(world);
  assert.equal(world.ended, 1); assert.equal(world.xrSession, undefined);
  await endXrSession(world);
  assert.equal(world.ended, 1, 'no session, nothing to end');
});
