import * as THREE from "three";
import { XR_HUD_LAYER } from "../../xrHud";
import { scaleRatio } from "./handMath";
import { HAND_ORDER } from "./renderOrder";

/**
 * The feel of holding the world (SceneEngine.navigateXR's one-hand drag and two-hand scale and twist): a faint grid of
 * light round the board while it is held, as a tray lifted in the hands, and, while two hands resize it, the scale
 * read out between them ("1 : 9" is the god's-eye tabletop, "1 : 1" life-size). Two draws while held (grid, readout).
 */

const gridVertex = /* glsl */ `
  varying vec2 vBoard;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vBoard = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const gridFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uAlpha;
  uniform float uTile;
  uniform float uEdge;
  varying vec2 vBoard;
  void main() {
    vec2 cell = vBoard / (uTile * 2.0);
    vec2 width = fwidth(cell) * 1.2;
    vec2 line = smoothstep(width, vec2(0.0), abs(fract(cell - 0.5) - 0.5));
    float grid = max(line.x, line.y);
    float r = length(vBoard);
    // Round the board, not over it; fading out across the arena.
    float outside = smoothstep(uEdge, uEdge + uTile, max(abs(vBoard.x), abs(vBoard.y)));
    float fade = (1.0 - smoothstep(uEdge * 1.4, uEdge * 3.6, r)) * outside;
    float alpha = grid * fade * uAlpha;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColour, alpha);
  }
`;

export class WorldGrabFeel {
  readonly grid: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly readout: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private alpha = 0;
  private readoutAlpha = 0;
  private shownScale = -1;
  private readonly look = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(tile: number, boardTop: number) {
    const material = new THREE.ShaderMaterial({
      name: "Crownfall held-world grid",
      uniforms: { uColour: { value: new THREE.Color(0xd6ae69) }, uAlpha: { value: 0 }, uTile: { value: tile }, uEdge: { value: tile * 4.15 } },
      vertexShader: gridVertex, fragmentShader: gridFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.grid = new THREE.Mesh(new THREE.PlaneGeometry(tile * 32, tile * 32).rotateX(-Math.PI / 2), material);
    this.grid.position.y = boardTop + 0.01;
    this.grid.visible = false;
    this.grid.renderOrder = HAND_ORDER.grid;
    this.grid.name = "Held-world grid (vr-hands)";
    this.canvas = document.createElement("canvas");
    this.canvas.width = 256; this.canvas.height = 96;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.readout = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.03), new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 }));
    this.readout.layers.set(XR_HUD_LAYER);
    this.readout.renderOrder = 19;
    this.readout.visible = false;
    this.readout.name = "Scale readout (vr-hands)";
  }

  /**
   * `held` while any hand holds the world; `resizing` with both, the readout then between `a` and `b` (rig space) facing
   * `head`, showing `scale` (the viewer's size: the world reads as 1 : scale).
   */
  update(held: boolean, resizing: boolean, a: THREE.Vector3, b: THREE.Vector3, head: THREE.Vector3, scale: number, dt: number, still: boolean): void {
    const step = (current: number, target: number, rise: number, fall: number) => still ? target : Math.max(0, Math.min(1, current + (target > current ? dt / rise : -dt / fall)));
    this.alpha = step(this.alpha, held ? 1 : 0, 0.15, 0.4);
    this.grid.material.uniforms.uAlpha.value = this.alpha * 0.32;
    this.grid.visible = this.alpha > 0.002;
    this.readoutAlpha = step(this.readoutAlpha, resizing ? 1 : 0, 0.12, 0.3);
    this.readout.visible = this.readoutAlpha > 0.002;
    if (!this.readout.visible) return;
    this.readout.material.opacity = this.readoutAlpha;
    this.readout.position.addVectors(a, b).multiplyScalar(0.5);
    this.readout.position.y += 0.045;
    this.look.lookAt(head, this.readout.position, this.up);
    this.readout.quaternion.setFromRotationMatrix(this.look);
    const shown = Math.round(scale * 10) / 10;
    if (shown !== this.shownScale) { this.shownScale = shown; this.draw(shown); }
  }

  private draw(scale: number): void {
    const context = this.canvas.getContext("2d")!;
    const { width, height } = this.canvas;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "rgba(16, 13, 8, 0.86)";
    context.beginPath();
    if (typeof context.roundRect === "function") context.roundRect(2, 2, width - 4, height - 4, 14); else context.rect(2, 2, width - 4, height - 4);
    context.fill();
    context.strokeStyle = "rgba(191, 121, 26, 0.75)"; context.lineWidth = 3; context.stroke();
    context.fillStyle = "#efe9dc";
    context.font = '600 52px "Barlow Condensed", "Arial Narrow", sans-serif';
    context.textAlign = "center"; context.textBaseline = "middle";
    context.fillText(scaleRatio(scale), width / 2, height / 2 + 2);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.grid.removeFromParent(); this.grid.geometry.dispose(); this.grid.material.dispose();
    this.readout.removeFromParent(); this.readout.geometry.dispose(); this.readout.material.dispose(); this.texture.dispose();
  }
}
