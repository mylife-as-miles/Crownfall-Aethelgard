// SPDX-License-Identifier: MIT
// Dev preview of the Wyrdmark environment (no characters, no UI): /?storyPreview=wyrdmark
//   cam=<name>           a named camera (int_hero, door, ext_hero ...). Keys 1-9 and 0 step through them.
//   zones=a,b            build only these zones (cathedral, graveyard), so one can be loaded alone
//   q=low|medium|high    quality (MSAA 0/2/4)
//   w=1920&h=1080        fixed canvas size in pixels (default: the window)
//   t=<seconds>          fixed clock: render on demand only, for deterministic captures (the default under automation)
//   pose=x,y,z,tx,ty,tz,fov[,shiftX,shiftY]   a custom camera instead of a named one
//   exp=<factor>         exposure multiplier
// Free-fly when the clock is not fixed: drag to look, W A S D to move, Q/E down/up, Shift faster, C prints the pose.

import * as THREE from "three";
import { WyrdmarkStage, loadWyrdmarkModels } from "./stage";
import type { StageInfo, StageQuality } from "./stage";

interface PreviewApi {
  stage: WyrdmarkStage;
  ready: Promise<void>;
  cameras(): string[];
  setCamera(name: string): boolean;
  setPose(pose: number[]): void;
  resize(width: number, height: number): void;
  render(timeSeconds?: number): StageInfo;
  /** Render and return the frame as a PNG data URL. */
  png(timeSeconds?: number): string;
}
declare global { interface Window { __wyrdmark?: PreviewApi } }

export async function mountWyrdmarkPreview(root: HTMLElement): Promise<void> {
  const q = new URLSearchParams(window.location.search), num = (key: string) => (q.has(key) ? Number(q.get(key)) : undefined);
  const fixedSize = num("w") && num("h") ? { w: num("w")!, h: num("h")! } : null;
  const fixedClock = q.has("t") || navigator.webdriver === true, zones = q.get("zones")?.split(",").filter(Boolean);
  Object.assign(document.body.style, { margin: "0", background: "#000", overflow: "hidden" });
  root.replaceChildren();
  const canvas = document.createElement("canvas");
  canvas.id = "wyrdmark-canvas";
  canvas.width = fixedSize?.w ?? window.innerWidth; canvas.height = fixedSize?.h ?? window.innerHeight;
  Object.assign(canvas.style, fixedSize ? { width: `${fixedSize.w}px`, height: `${fixedSize.h}px`, display: "block" } : { width: "100vw", height: "100vh", display: "block" });
  root.append(canvas);
  const label = document.createElement("div");
  Object.assign(label.style, { position: "fixed", left: "8px", bottom: "6px", font: "11px/1.3 monospace", color: "#cfc8b8", textShadow: "0 0 3px #000", pointerEvents: "none", whiteSpace: "pre" });
  if (!fixedClock) root.append(label);

  const stage = new WyrdmarkStage(canvas, (q.get("q") as StageQuality | null) ?? "high", zones, await loadWyrdmarkModels(zones));
  stage.exposureScale = num("exp") ?? 1;
  let time = num("t") ?? 0, camName = q.get("cam") ?? stage.cameras[0]?.name ?? "";
  const pose = q.get("pose")?.split(",").map(Number);
  if (pose && pose.length >= 7 && pose.every(Number.isFinite)) { stage.setPose(pose.slice(0, 3), pose.slice(3, 6), pose[6], undefined, pose[8] ?? 0, pose[7] ?? 0); camName = "pose"; }
  else stage.setCamera(camName);

  const api: PreviewApi = {
    stage,
    ready: stage.ready,
    cameras: () => stage.cameras.map((c) => c.name),
    setCamera: (name) => { const ok = stage.setCamera(name) !== null; if (ok) camName = name; return ok; },
    setPose: (p) => { stage.setPose(p.slice(0, 3), p.slice(3, 6), p[6] ?? stage.camera.fov); camName = "pose"; },
    resize: (width, height) => { canvas.style.width = `${width}px`; canvas.style.height = `${height}px`; stage.resize(width, height); },
    render: (t) => { if (t !== undefined) time = t; stage.render(time); return stage.info(); },
    png: (t) => { api.render(t); return canvas.toDataURL("image/png"); },
  };
  window.__wyrdmark = api;
  void stage.ready.then(() => { api.render(); document.documentElement.dataset.wyrdmarkReady = "1"; });
  if (fixedClock) { api.render(); return; }

  // free-fly
  const keys = new Set<string>(), euler = new THREE.Euler(0, 0, 0, "YXZ"), move = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3();
  let dragging = false, last = performance.now();
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    const index = e.code.startsWith("Digit") ? (Number(e.code.slice(5)) + 9) % 10 : -1, cam = stage.cameras[index];
    if (cam) api.setCamera(cam.name);
    if (e.code === "KeyC") { const p = stage.camera.position, d = stage.camera.getWorldDirection(forward); console.log(`pose=${[p.x, p.y, p.z, p.x + d.x * 10, p.y + d.y * 10, p.z + d.z * 10].map((v) => v.toFixed(2)).join(",")},${stage.camera.fov}`); }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    euler.setFromQuaternion(stage.camera.quaternion); euler.y -= e.movementX * 0.0026; euler.x = Math.max(-1.5, Math.min(1.5, euler.x - e.movementY * 0.0026)); euler.z = 0;
    stage.camera.quaternion.setFromEuler(euler); camName = "free";
  });
  window.addEventListener("resize", () => { if (!fixedSize) stage.resize(window.innerWidth, window.innerHeight); });
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    move.set((keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0), (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0), (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0));
    if (move.lengthSq() > 0) {
      stage.camera.getWorldDirection(forward); right.crossVectors(forward, stage.camera.up).normalize();
      const speed = (keys.has("ShiftLeft") ? 24 : 6) * dt;
      stage.camera.position.addScaledVector(right, move.x * speed).addScaledVector(forward, -move.z * speed); stage.camera.position.y += move.y * speed;
      camName = "free";
    }
    if (camName === "free") stage.updateFamily();
    stage.render(time);
    const i = stage.info(), p = stage.camera.position;
    label.textContent = `wyrdmark  cam ${camName}  (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})  ${i.triangles.toLocaleString()} tris  ${i.calls} draws  bake: ${i.bake}`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
