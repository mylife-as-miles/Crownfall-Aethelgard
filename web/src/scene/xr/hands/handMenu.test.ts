import assert from "node:assert/strict";
import test from "node:test";
import { CONFIRM_WINDOW, ConfirmGate, MENU_LAYOUT, POKE, Poke, menuRows, rowAt } from "./handMenuModel";
import {
  XR_HAND_MENU_KEY, emitXRHandMenuEvent, getXRHandMenuSide, hasXRHandMenu, isXRHandMenuActionEnabled, isXRHandMenuOpen,
  listXRHandMenuActions, nextXRHandMenuSide, onXRHandMenuChange, onXRHandMenuEvent, readLabel, registerXRHandMenuAction,
  setXRHandMenuSide,
} from "./handMenuRegistry";

test("other parts of the game add, replace and remove palm menu actions; the menu lists them by order", () => {
  const changes: number[] = [];
  const unsubscribe = onXRHandMenuChange(() => changes.push(1));
  const offA = registerXRHandMenuAction({ id: "test-b", label: "B", run() {}, order: 30 });
  const offB = registerXRHandMenuAction({ id: "test-a", label: () => "A", run() {}, order: 10 });
  let shown = true;
  const offC = registerXRHandMenuAction({ id: "test-hidden", label: "Hidden", run() {}, visible: () => shown });
  assert.deepEqual(listXRHandMenuActions().map((action) => action.id).filter((id) => id.startsWith("test-")), ["test-a", "test-b", "test-hidden"]);
  shown = false;
  assert.deepEqual(listXRHandMenuActions().map((action) => action.id).filter((id) => id.startsWith("test-")), ["test-a", "test-b"]);
  assert.equal(readLabel(listXRHandMenuActions().find((action) => action.id === "test-a")!.label), "A");
  // Replacing an id keeps one entry; the earlier registration's remover no longer removes the new one.
  const replacement = registerXRHandMenuAction({ id: "test-b", label: "B2", run() {}, order: 30 });
  offA();
  assert.equal(listXRHandMenuActions().find((action) => action.id === "test-b")?.label, "B2");
  replacement(); offB(); offC();
  assert.equal(listXRHandMenuActions().filter((action) => action.id.startsWith("test-")).length, 0);
  assert.ok(changes.length >= 5);
  unsubscribe();
  assert.throws(() => registerXRHandMenuAction({ id: "", label: "x", run() {} }));
});

test("a throwing visibility or enabled test hides or disables the action instead of breaking the menu", () => {
  const off = registerXRHandMenuAction({ id: "test-throws", label: "x", run() {}, visible: () => { throw new Error("boom"); } });
  assert.equal(listXRHandMenuActions().some((action) => action.id === "test-throws"), false);
  off();
  assert.equal(isXRHandMenuActionEnabled({ id: "e", label: "e", run() {}, enabled: () => { throw new Error("boom"); } }), false);
  assert.equal(isXRHandMenuActionEnabled({ id: "e", label: "e", run() {} }), true);
});

test("the registry is shared through a global symbol, so another bundle in the page sees it", () => {
  assert.equal(hasXRHandMenu(), true);
  const store = (globalThis as unknown as Record<symbol, { actions: Map<string, unknown> }>)[XR_HAND_MENU_KEY];
  assert.ok(store);
  const off = registerXRHandMenuAction({ id: "test-global", label: "G", run() {} });
  assert.ok(store.actions.has("test-global"));
  off();
});

test("menu events reach listeners and track whether it is open", () => {
  const seen: string[] = [];
  const off = onXRHandMenuEvent((event) => seen.push(event.type === "run" ? `run:${event.id}` : event.type));
  emitXRHandMenuEvent({ type: "open", hand: "left" });
  assert.equal(isXRHandMenuOpen(), true);
  emitXRHandMenuEvent({ type: "run", id: "undo" });
  emitXRHandMenuEvent({ type: "close" });
  assert.equal(isXRHandMenuOpen(), false);
  off();
  emitXRHandMenuEvent({ type: "open", hand: "right" });
  emitXRHandMenuEvent({ type: "close" });
  assert.deepEqual(seen, ["open", "run:undo", "close"]);
});

test("the menu hand is either by default, cycles, and is remembered (or not, when storage fails)", () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value) };
  assert.equal(getXRHandMenuSide(storage), "either");
  setXRHandMenuSide("right", storage);
  assert.equal(getXRHandMenuSide(storage), "right");
  memory.set("crownfall.xr.handMenuSide", "nonsense");
  assert.equal(getXRHandMenuSide(storage), "either");
  assert.equal(nextXRHandMenuSide("either"), "left");
  assert.equal(nextXRHandMenuSide("left"), "right");
  assert.equal(nextXRHandMenuSide("right"), "either");
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.equal(getXRHandMenuSide(broken), "either");
  assert.doesNotThrow(() => setXRHandMenuSide("left", broken));
  assert.equal(getXRHandMenuSide(null), "either");
});

test("the menu's rows are fingertip-sized and found under a point", () => {
  const { height, rows } = menuRows(4);
  assert.ok(MENU_LAYOUT.row >= 0.035, "rows at least the Quest panels' 3.5 cm fingertip gate");
  assert.equal(rows.length, 4);
  assert.ok(rows[0].top <= height / 2 && rows[3].bottom >= -height / 2 - 1e-9);
  const middle = (rows[1].top + rows[1].bottom) / 2;
  assert.equal(rowAt(0, middle, rows), 1);
  assert.equal(rowAt(0, rows[1].bottom - MENU_LAYOUT.gap / 2, rows), -1, "the gap between rows hits nothing");
  assert.equal(rowAt(MENU_LAYOUT.width, middle, rows), -1);
});

test("a fingertip from in front presses a row once, and must back out before it presses again", () => {
  const poke = new Poke();
  poke.update(1, 0.04, true);
  assert.equal(poke.hover, 1); assert.equal(poke.phase, "armed"); assert.equal(poke.pressed, -1);
  poke.update(1, 0.01, true); assert.equal(poke.pressed, -1);
  poke.update(1, 0.004, true); assert.equal(poke.pressed, 1, "pressed on crossing the press depth");
  poke.update(1, 0.002, true); assert.equal(poke.pressed, -1, "once");
  poke.update(1, 0.012, true); assert.equal(poke.pressed, -1, "within the release band it stays pressed");
  poke.update(1, 0.004, true); assert.equal(poke.pressed, -1);
  poke.update(1, POKE.release + 0.002, true); assert.equal(poke.phase, "armed");
  poke.update(1, 0.003, true); assert.equal(poke.pressed, 1, "a second deliberate press");
});

test("a fingertip that arrives from behind, sweeps across, or is lost presses nothing", () => {
  const poke = new Poke();
  poke.update(0, -0.02, true); assert.equal(poke.phase, "away");
  poke.update(0, 0.004, true); assert.equal(poke.pressed, -1, "came from behind the press depth");
  assert.equal(poke.phase, "away");
  poke.update(0, 0.03, true); poke.update(-1, 0.003, true); assert.equal(poke.pressed, -1, "left the rows");
  poke.update(0, 0.03, true); poke.update(0, 0.003, false); assert.equal(poke.pressed, -1, "tracking lost");
  poke.update(0, 0.03, true); poke.update(0, -0.05, true); assert.equal(poke.pressed, -1, "jumped far behind");
});

test("a destructive action asks first and runs on a second press within the window", () => {
  const gate = new ConfirmGate();
  assert.equal(gate.press("leave", 10), "ask");
  assert.equal(gate.pending, "leave");
  assert.equal(gate.press("leave", 11), "run");
  assert.equal(gate.pending, null);
  assert.equal(gate.press("leave", 20), "ask");
  assert.equal(gate.expire(20 + CONFIRM_WINDOW + 0.01), true);
  assert.equal(gate.press("leave", 20 + CONFIRM_WINDOW + 0.02), "ask", "a lapsed question asks again");
  // A press on another action replaces the question.
  assert.equal(gate.press("other", 30), "ask");
  assert.equal(gate.press("leave", 30.5), "ask");
});
