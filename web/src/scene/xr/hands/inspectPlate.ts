import * as THREE from "three";
import { XR_HUD_LAYER } from "../../xrHud";

/**
 * The plate over a figure held up for inspection (a pinch held still on it): its name and how many legal moves it
 * has, in the HUD's type, on the HUD layer so the arena's grade leaves it crisp. One draw while shown.
 */
export class InspectPlate {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private text = "";
  private alpha = 0;
  private readonly look = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 512; this.canvas.height = 160;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.0375), new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 }));
    this.mesh.layers.set(XR_HUD_LAYER);
    this.mesh.renderOrder = 19;
    this.mesh.visible = false;
    this.mesh.name = "Inspect plate (vr-hands)";
  }

  /** Shown (`on`) at `at` (rig space) facing `head`, with a name and a line under it. */
  update(on: boolean, at: THREE.Vector3, head: THREE.Vector3, name: string, detail: string, dt: number, still: boolean): void {
    this.alpha = still ? (on ? 1 : 0) : Math.max(0, Math.min(1, this.alpha + (on ? dt / 0.15 : -dt / 0.12)));
    this.mesh.visible = this.alpha > 0.002;
    if (!this.mesh.visible) return;
    this.mesh.material.opacity = this.alpha;
    this.mesh.position.copy(at);
    this.look.lookAt(head, at, this.up);
    this.mesh.quaternion.setFromRotationMatrix(this.look);
    const text = `${name}|${detail}`;
    if (text !== this.text) { this.text = text; this.draw(name, detail); }
  }

  private draw(name: string, detail: string): void {
    const context = this.canvas.getContext("2d")!;
    const { width, height } = this.canvas;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "rgba(16, 13, 8, 0.88)";
    context.beginPath();
    if (typeof context.roundRect === "function") context.roundRect(3, 3, width - 6, height - 6, 18); else context.rect(3, 3, width - 6, height - 6);
    context.fill();
    context.strokeStyle = "rgba(191, 121, 26, 0.8)"; context.lineWidth = 4; context.stroke();
    context.textAlign = "center"; context.textBaseline = "middle";
    context.fillStyle = "#efe9dc";
    context.font = '600 64px "Barlow Condensed", "Arial Narrow", sans-serif';
    (context as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0.06em";
    context.fillText(name.toUpperCase(), width / 2, height * 0.38);
    context.fillStyle = "#ffc46a";
    context.font = '500 38px "Barlow Condensed", "Arial Narrow", sans-serif';
    context.fillText(detail.toUpperCase(), width / 2, height * 0.74);
    this.texture.needsUpdate = true;
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.texture.dispose(); }
}
