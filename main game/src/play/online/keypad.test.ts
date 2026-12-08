import assert from "node:assert/strict";
import test from "node:test";
import { KEYPAD_ROWS, KEY_SHARE, keyMetres, subtendedDegrees } from "./keypad";
import { ROOM_CODE_ALPHABET } from "../../../../shared/play/online/room-code";
import { QUEST_UI_LAYOUT } from "../../../../main-game-vr/src/ui-contract";
import { DEFAULT_QUEST_PREFERENCES } from "../../../../main-game-vr/src/quest-state";
import { transportChoices } from "./online-room";

test("the keypad holds every letter a code can have, once", () => {
  assert.equal(KEYPAD_ROWS.join(""), ROOM_CODE_ALPHABET);
});

test("on the Quest panel every key meets the comfort gates at the farthest menu distance and the smallest text size", () => {
  // The desktop screen stands where the menu panel stands, as wide as the menu (QUEST_UI_LAYOUT.width units at the
  // menu's authored scale); Text Size only grows it, so 100% is the smallest.
  const panelWidth = (QUEST_UI_LAYOUT.width / 100) * QUEST_UI_LAYOUT.authoredScale;
  const key = keyMetres(panelWidth);
  for (const distance of [1.2, 1.5, 1.8]) {
    assert.ok(subtendedDegrees(key, distance) >= 3, `${(key * 100).toFixed(1)} cm subtends ${subtendedDegrees(key, distance).toFixed(2)} degrees at ${distance} m`);
  }
  assert.ok(key >= 0.035, `a key is ${(key * 100).toFixed(1)} cm across, enough for a fingertip`);
  assert.equal(DEFAULT_QUEST_PREFERENCES.panelDistance, 1.5);
  assert.ok(KEY_SHARE * 1280 >= 80, "on a 1280-pixel desktop screen a key is a large target too");
});

test("transports offered: Supabase where configured (and the local one too in development), local only in development", () => {
  assert.deepEqual(transportChoices(null), []);
  assert.deepEqual(transportChoices({ transport: "local", local: true }), ["local"]);
  assert.deepEqual(transportChoices({ transport: "supabase", url: "https://a.supabase.co", key: "k", local: false }), ["supabase"]);
  assert.deepEqual(transportChoices({ transport: "supabase", url: "https://a.supabase.co", key: "k", local: true }), ["supabase", "local"]);
});
