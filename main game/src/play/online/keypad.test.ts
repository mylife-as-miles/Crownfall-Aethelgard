import assert from "node:assert/strict";
import test from "node:test";
import { KEYPAD_ROWS } from "./keypad";
import { ROOM_CODE_ALPHABET } from "../../../../shared/play/online/room-code";
import { transportChoices } from "./online-room";

test("the keypad holds every letter a code can have, once", () => {
  assert.equal(KEYPAD_ROWS.join(""), ROOM_CODE_ALPHABET);
});

test("transports offered: Supabase where configured (and the local one too in development), local only in development", () => {
  assert.deepEqual(transportChoices(null), []);
  assert.deepEqual(transportChoices({ transport: "local", local: true }), ["local"]);
  assert.deepEqual(transportChoices({ transport: "supabase", url: "https://a.supabase.co", key: "k", local: false }), ["supabase"]);
  assert.deepEqual(transportChoices({ transport: "supabase", url: "https://a.supabase.co", key: "k", local: true }), ["supabase", "local"]);
});
