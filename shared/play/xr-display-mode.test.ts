import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBoardWidth, isMixedRealitySession, MIXED_REALITY_OPTIONAL_FEATURES, mixedRealityCopy, normalizeXrDisplayMode,
  readXrDisplayMode, resolveXrDisplayMode, saveXrDisplayMode, XR_DISPLAY_MODE_KEY, xrSessionModeFor,
} from "./xr-display-mode";
import { SUPPORTED_LOCALES } from "../menu/localization";

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, values };
}

test("the display mode choice is remembered, and only 'mr' means Mixed Reality", () => {
  const storage = memory();
  assert.equal(readXrDisplayMode(storage), "vr", "nothing stored is VR");
  assert.equal(saveXrDisplayMode(storage, "mr"), true);
  assert.equal(storage.values.get(XR_DISPLAY_MODE_KEY), "mr");
  assert.equal(readXrDisplayMode(storage), "mr");
  saveXrDisplayMode(storage, "vr");
  assert.equal(readXrDisplayMode(storage), "vr");
  for (const junk of ["MR", "ar", "", "immersive-ar", null, undefined, 1, {}]) assert.equal(normalizeXrDisplayMode(junk), "vr", String(junk));
  assert.equal(readXrDisplayMode(memory({ [XR_DISPLAY_MODE_KEY]: "garbage" })), "vr");
});

test("a browser that refuses storage still launches (VR read, the choice kept for this launch)", () => {
  const refusing = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.equal(readXrDisplayMode(refusing), "vr");
  assert.equal(saveXrDisplayMode(refusing, "mr"), false);
  assert.equal(readXrDisplayMode(null), "vr");
  assert.equal(saveXrDisplayMode(null, "mr"), false);
});

test("Mixed Reality is used only where the headset offers immersive-ar", () => {
  assert.equal(resolveXrDisplayMode("mr", true), "mr");
  assert.equal(resolveXrDisplayMode("mr", false), "vr", "no immersive-ar: the MR choice falls back to VR");
  assert.equal(resolveXrDisplayMode("vr", true), "vr");
  assert.equal(xrSessionModeFor("mr"), "immersive-ar");
  assert.equal(xrSessionModeFor("vr"), "immersive-vr");
});

test("the session's blend mode is the shared signal for Mixed Reality", () => {
  assert.equal(isMixedRealitySession({ environmentBlendMode: "alpha-blend" }), true);
  assert.equal(isMixedRealitySession({ environmentBlendMode: "additive" }), true);
  assert.equal(isMixedRealitySession({ environmentBlendMode: "opaque" }), false);
  assert.equal(isMixedRealitySession(null), false);
  assert.equal(isMixedRealitySession(undefined), false);
});

test("an MR session asks for its extras as optional features only", () => {
  for (const feature of ["hand-tracking", "hit-test", "plane-detection", "anchors", "depth-sensing"]) assert.ok((MIXED_REALITY_OPTIONAL_FEATURES as readonly string[]).includes(feature), feature);
});

test("the Mixed Reality words exist in all six menu languages, with a size line", () => {
  for (const { value } of SUPPORTED_LOCALES) {
    const copy = mixedRealityCopy(value);
    for (const [key, text] of Object.entries(copy)) assert.ok(typeof text === "string" && text.length > 0, `${value}.${key}`);
    assert.ok(copy.across.includes("{size}"), `${value} size line`);
  }
  assert.equal(formatBoardWidth(mixedRealityCopy("en"), 0.8), "0.80 m across");
  assert.equal(formatBoardWidth(mixedRealityCopy("en"), 1.234), "1.23 m across");
  assert.equal(formatBoardWidth(mixedRealityCopy("fr"), 0.4), "0.40 m de côté");
});
