/**
 * Reads a binding's probe (bindings.ts) against the page while a step waits: the page's own state each poll, and the
 * player's own events (clicks, keys, drags, the wheel, a gamepad's stick) as they happen. A watch is made for each step
 * and thrown away after it, so what it remembers (a baseline, a click seen, a sequence half done) belongs to that step.
 */
import type { Probe } from "./bindings";

/** Whether `element` is on screen for the player: laid out, not hidden, not inside an inert or hidden subtree. */
export function visible(element: Element): boolean {
  if (element.closest("[inert], [aria-hidden='true'], [hidden]")) return false;
  if (!element.getClientRects().length) return false;
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && style.display !== "none";
}

export function firstVisible(selector: string, root: ParentNode = document): Element | null {
  let list: NodeListOf<Element>;
  try { list = root.querySelectorAll(selector); } catch { return null; }
  for (const element of list) if (visible(element)) return element;
  return null;
}

export function countVisible(selector: string, root: ParentNode = document): number {
  let count = 0;
  try { for (const element of root.querySelectorAll(selector)) if (visible(element)) count++; } catch { return 0; }
  return count;
}

/** A probe that needs no memory: true while it holds now (area and blocker checks). Event probes never hold here. */
export function holdsNow(probe: Probe, root: ParentNode = document): boolean {
  if ("present" in probe) return firstVisible(probe.present, root) !== null;
  if ("absent" in probe) return firstVisible(probe.absent, root) === null;
  if ("any" in probe) return probe.any.some(inner => holdsNow(inner, root));
  if ("all" in probe) return probe.all.every(inner => holdsNow(inner, root));
  return false;
}

interface Node { probe: Probe; done: boolean; baseline?: unknown; started?: boolean; index?: number; children?: Node[]; drag?: { x: number; y: number } | null }

const build = (probe: Probe): Node => {
  const node: Node = { probe, done: false };
  if ("any" in probe) node.children = probe.any.map(build);
  if ("all" in probe) node.children = probe.all.map(build);
  if ("sequence" in probe) { node.children = probe.sequence.map(build); node.index = 0; }
  return node;
};

const STICK = 0.5;
const DRAG = 24;

export class ProbeWatch {
  private readonly root: Node;
  private satisfied = false;

  constructor(probe: Probe, private readonly scope: ParentNode = document) { this.root = build(probe); }

  get done(): boolean { return this.satisfied; }

  /** Reads the page now; true once the probe has held (it stays true). */
  evaluate(): boolean {
    if (!this.satisfied) this.satisfied = this.check(this.root);
    return this.satisfied;
  }

  click(target: EventTarget | null): void { this.visit(this.root, node => { const p = node.probe; if ("click" in p && target instanceof Element && target.closest(p.click)) node.done = true; }); }

  key(event: KeyboardEvent): void {
    this.visit(this.root, node => { const p = node.probe; if ("key" in p && p.key.includes(event.code) && (!p.shift || event.shiftKey)) node.done = true; });
  }

  pointerDown(event: PointerEvent): void {
    this.visit(this.root, node => { const p = node.probe; if ("drag" in p) node.drag = event.target instanceof Element && event.target.closest(p.drag) ? { x: event.clientX, y: event.clientY } : null; });
  }

  pointerMove(event: PointerEvent): void {
    if (!event.buttons) return;
    this.visit(this.root, node => { if ("drag" in node.probe && node.drag && Math.hypot(event.clientX - node.drag.x, event.clientY - node.drag.y) >= DRAG) node.done = true; });
  }

  hover(target: EventTarget | null): void { this.visit(this.root, node => { const p = node.probe; if ("hover" in p && target instanceof Element && target.closest(p.hover)) node.done = true; }); }

  pointerUp(): void { this.visit(this.root, node => { if ("drag" in node.probe) node.drag = null; }); }

  wheel(target: EventTarget | null): void { this.visit(this.root, node => { const p = node.probe; if ("wheel" in p && target instanceof Element && target.closest(p.wheel)) node.done = true; }); }

  private visit(node: Node, act: (node: Node) => void): void {
    act(node);
    for (const child of node.children ?? []) this.visit(child, act);
  }

  private check(node: Node): boolean {
    const p = node.probe;
    if ("present" in p || "absent" in p) return holdsNow(p, this.scope);
    if ("any" in p) { let any = false; for (const child of node.children!) any = this.check(child) || any; return any; }
    if ("all" in p) return node.children!.every(child => this.check(child));
    if ("sequence" in p) {
      while (node.index! < node.children!.length && this.check(node.children![node.index!]!)) node.index!++;
      return node.index! >= node.children!.length;
    }
    if ("changed" in p) {
      const element = firstVisible(p.changed, this.scope);
      const value = element ? (p.attr ? element.getAttribute(p.attr) : element) : null;
      if (!node.started) { node.started = true; node.baseline = value; return false; }
      return value !== null && value !== node.baseline;
    }
    if ("grows" in p) {
      const count = countVisible(p.grows, this.scope);
      if (!node.started) { node.started = true; node.baseline = count; return false; }
      return count > (node.baseline as number);
    }
    if ("stick" in p && !node.done) {
      try {
        for (const pad of navigator.getGamepads?.() ?? []) if (pad?.connected && (Math.abs(pad.axes[2] ?? 0) > STICK || Math.abs(pad.axes[3] ?? 0) > STICK)) node.done = true;
      } catch { /* a frame without gamepad access */ }
    }
    return node.done;
  }
}
