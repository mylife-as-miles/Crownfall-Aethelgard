import assert from "node:assert/strict";
import test from "node:test";
import { connectExistingXRInputs, releaseXRSession, trackXRRenderer } from "./xr-session-lease";

test("renderer handoffs preserve external session observers and real session exit", () => {
  const session = new EventTarget() as XRSession;
  const ended: string[] = [];
  session.addEventListener("end", () => ended.push("session observer"));

  trackXRRenderer(session);
  session.addEventListener("end", event => {
    assert.equal(event.target, session);
    ended.push("Quest renderer");
  });
  releaseXRSession(session);
  assert.deepEqual(ended, ["Quest renderer"]);
  assert.equal(session.addEventListener, EventTarget.prototype.addEventListener);

  trackXRRenderer(session);
  const removed = () => ended.push("removed listener");
  session.addEventListener("end", removed);
  session.removeEventListener("end", removed);
  session.addEventListener("end", () => ended.push("desktop renderer"), { once: true });
  releaseXRSession(session);
  assert.deepEqual(ended, ["Quest renderer", "desktop renderer"]);

  trackXRRenderer(session);
  session.addEventListener("end", () => ended.push("returning Quest renderer"));
  session.dispatchEvent(new Event("end"));
  assert.deepEqual(ended, ["Quest renderer", "desktop renderer", "session observer", "returning Quest renderer"]);
});

test("an adopting renderer receives already connected hands without broadcasting an input change", () => {
  const hand = { handedness: "right", hand: {} } as XRInputSource;
  const session = Object.assign(new EventTarget(), { inputSources: [hand] }) as XRSession;
  let observedOutside = 0;
  session.addEventListener("inputsourceschange", () => { observedOutside++; });
  trackXRRenderer(session);
  let connected: XRInputSource[] = [];
  session.addEventListener("inputsourceschange", event => { connected = Array.from(event.added); });
  connectExistingXRInputs(session);
  assert.deepEqual(connected, [hand]);
  assert.equal(observedOutside, 0);
  releaseXRSession(session);
  session.dispatchEvent(new Event("inputsourceschange"));
  assert.equal(observedOutside, 1);
});

test("releasing a renderer restores a canvas moved by the emulator", () => {
  const session = new EventTarget() as XRSession;
  const canvas = { parentNode: null as unknown, nextSibling: null as unknown, style: { zIndex: "0" } };
  const host = {
    insertBefore(node: typeof canvas, next: unknown) {
      assert.equal(node, canvas);
      assert.equal(next, sibling);
      node.parentNode = host;
    },
  };
  const sibling = { parentNode: host };
  canvas.parentNode = host;
  canvas.nextSibling = sibling;
  trackXRRenderer(session, canvas as unknown as HTMLCanvasElement);
  canvas.parentNode = {};
  canvas.nextSibling = null;
  canvas.style.zIndex = "2";
  releaseXRSession(session);
  assert.equal(canvas.parentNode, host);
  assert.equal(canvas.style.zIndex, "0");
});
