/**
 * The First Lesson's guide on the board itself, in the match's 3D scene: a light aura
 * round the piece to take (a gold ring on its square and a soft column of light rising round it, ref. a taught card
 * lifted and glowing), and a 3D gold arrow hovering over the square to go to, pointing down at it, its ring fainter.
 *
 * - Reduced motion: the arrow holds still and the aura does not pulse.
 *
 * Plain meshes, built once; marks change visibility and position only. Nothing is drawn per frame on a canvas.
 */
import * as THREE from "three";
import { BOARD_TOP, TILE, squareToWorld } from "../../../../web/src/scene/board";

export interface GuideMark { square: string; kind: "hint" | "select" }

const GOLD = new THREE.Color("#e0a948");
const GOLD_LIGHT = new THREE.Color("#ffd98f");

function columnTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 4; canvas.height = 64;
  const g = canvas.getContext("2d")!;
  const gradient = g.createLinearGradient(0, 64, 0, 0);
  gradient.addColorStop(0, "rgba(255,217,143,0.9)");
  gradient.addColorStop(0.35, "rgba(224,169,72,0.35)");
  gradient.addColorStop(1, "rgba(224,169,72,0)");
  g.fillStyle = gradient; g.fillRect(0, 0, 4, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The ornate arrow as a solid: a shaft with a lozenge collar and a broad barbed head, pointing along -Y. */
function arrowGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Drawn pointing +Y in the XY plane (tip at the origin's top), then turned to point down.
  s.moveTo(0, 0);
  s.lineTo(0.42, -0.5); s.lineTo(0.16, -0.42); s.lineTo(0.13, -0.95); s.lineTo(0.22, -1.05); s.lineTo(0.13, -1.15); s.lineTo(0.1, -1.5);
  s.lineTo(-0.1, -1.5); s.lineTo(-0.13, -1.15); s.lineTo(-0.22, -1.05); s.lineTo(-0.13, -0.95); s.lineTo(-0.16, -0.42); s.lineTo(-0.42, -0.5);
  s.closePath();
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 2 });
  geometry.translate(0, 0, -0.05);
  geometry.rotateZ(Math.PI); // tip down
  return geometry;
}

export class BoardGuide {
  readonly root = new THREE.Group();
  private readonly aura = new THREE.Group();
  private readonly auraRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly column: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private readonly pointer = new THREE.Group();
  private readonly arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly hintRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly texture = columnTexture();
  private clock = 0;
  private key = "";

  constructor(scene: THREE.Scene) {
    this.root.name = "Lesson guide [lessons-ui]";
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;
    this.auraRing = new THREE.Mesh(new THREE.RingGeometry(TILE * 0.34, TILE * 0.49, 48), new THREE.MeshBasicMaterial({ color: GOLD_LIGHT, opacity: 0.85, side: THREE.DoubleSide, ...additive }));
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = BOARD_TOP + 0.025;
    this.column = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.44, TILE * 0.46, 1.9, 32, 1, true), new THREE.MeshBasicMaterial({ color: GOLD, map: this.texture, opacity: 0.75, side: THREE.DoubleSide, ...additive }));
    this.column.position.y = BOARD_TOP + 0.95;
    this.aura.add(this.auraRing, this.column);
    this.arrow = new THREE.Mesh(arrowGeometry(), new THREE.MeshStandardMaterial({ color: "#d9a144", emissive: "#a5671a", emissiveIntensity: 0.9, metalness: 0.75, roughness: 0.32 }));
    this.arrow.scale.setScalar(0.62);
    this.hintRing = new THREE.Mesh(new THREE.RingGeometry(TILE * 0.38, TILE * 0.47, 48), new THREE.MeshBasicMaterial({ color: GOLD, opacity: 0.45, side: THREE.DoubleSide, ...additive }));
    this.hintRing.rotation.x = -Math.PI / 2;
    this.hintRing.position.y = BOARD_TOP + 0.022;
    this.pointer.add(this.arrow, this.hintRing);
    this.root.add(this.aura, this.pointer);
    this.aura.visible = this.pointer.visible = false;
    scene.add(this.root);
  }

  /** Lights `marks` (the step's squares; none once it has passed). */
  setMarks(marks: readonly GuideMark[]): void {
    const key = marks.map(mark => `${mark.kind}:${mark.square}`).join(",");
    if (key === this.key) return;
    this.key = key;
    const select = marks.find(mark => mark.kind === "select"), hint = marks.find(mark => mark.kind === "hint");
    this.aura.visible = !!select;
    if (select) this.aura.position.copy(squareToWorld(select.square as never, 0));
    this.pointer.visible = !!hint;
    if (hint) this.pointer.position.copy(squareToWorld(hint.square as never, 0));
    this.clock = 0;
  }

  update(delta: number, marks: readonly GuideMark[]): void {
    this.setMarks(marks);
    const still = reducedMotion();
    this.clock += still ? 0 : delta;
    const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(this.clock * 3.2);
    this.auraRing.material.opacity = 0.6 + 0.3 * pulse;
    this.column.scale.set(1, 0.92 + 0.08 * pulse, 1);
    // Low over the square (its tip a hand above the board), so on a screen it reads over that square, not beyond it.
    this.arrow.position.y = BOARD_TOP + 0.34 + (still ? 0 : 0.1 * (1 + Math.sin(this.clock * 2.4)));
    this.arrow.rotation.y = still ? 0.6 : this.clock * 0.7;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); (mesh.material as THREE.Material | undefined)?.dispose?.(); });
    this.texture.dispose();
  }
}

function reducedMotion(): boolean {
  try { return document.documentElement.classList.contains("reduce-motion") || !!document.querySelector(".reduce-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}
