import * as THREE from "three";

/**
 * The light of a real room on the miniature board (Mixed Reality): a neutral studio environment for reflections and
 * fill in place of the arena's eclipse panorama, a soft sky-and-floor fill, one warm key from above (the room's
 * ceiling light) that casts the figures' and the board's shadows onto the real table through a ShadowMaterial catcher,
 * and a soft contact shadow under the board's base. The key's direction is held in the room: when the board is turned
 * on the table the light stays where it is.
 *
 * Everything here sits in the match's world under the board and is shown only while the Mixed Reality frame is drawn
 * (`setShown`), so VR and the desktop never see it.
 */
export const MR_LOOK = {
  /** ACES exposure of the headset frame in Mixed Reality. */
  exposure: 1.1,
  /** The studio environment's strength (reflections and fill). */
  environment: 0.55,
  hemisphere: { sky: 0xfff3e2, ground: 0x5a4632, intensity: 1.0 },
  key: { color: 0xfff0dc, intensity: 2.4 },
  /** The key's direction in the room (toward the light): above, a little to the left and in front of the player. */
  keyFrom: { x: -0.35, y: 1, z: 0.25 },
  /** How dark the figures' shadows fall on the real table, and the contact shadow under the base. */
  shadow: 0.45,
  contact: 0.72,
} as const;

/**
 * A plain room for reflections and fill (in the spirit of three's RoomEnvironment, unlit and smaller): warm grey walls,
 * a darker floor, a soft ceiling light and a cooler window to one side. Built once into a PMREM.
 */
function studioRoom(): THREE.Scene {
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const add = (color: number, intensity: number, position: [number, number, number], scale: [number, number, number], side: THREE.Side = THREE.FrontSide) => {
    const material = new THREE.MeshBasicMaterial({ color, side });
    material.color.multiplyScalar(intensity);
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(...position); mesh.scale.set(...scale);
    scene.add(mesh);
  };
  add(0x8a8178, 0.55, [0, 2, 0], [12, 6, 12], THREE.BackSide);   // walls and ceiling
  add(0x4a4038, 0.6, [0, -0.95, 0], [11.8, 0.1, 11.8]);           // the floor
  add(0xfff1dc, 7, [0, 4.9, 0], [3.2, 0.1, 2.2]);                 // the ceiling light
  add(0xdfe8f2, 2.6, [-5.9, 2.2, 0.6], [0.1, 2.2, 3.4]);          // a window
  add(0xffe6c8, 1.4, [4.2, 1.6, -5.9], [2.4, 1.6, 0.1]);          // a lamp-lit wall
  return scene;
}

const CONTACT_FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec2 p = abs(vUv * 2.0 - 1.0);
  // A rounded square fading out past the board's edge: dark right under the base, soft beyond it.
  float d = length(max(p - vec2(0.72), 0.0)) + min(max(p.x, p.y) - 0.72, 0.0);
  float a = (1.0 - smoothstep(-0.02, 0.3, d)) * uOpacity;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;

export class TableLight {
  readonly root = new THREE.Group();
  private readonly hemisphere: THREE.HemisphereLight;
  private readonly key: THREE.DirectionalLight;
  private readonly catcher: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private readonly contact: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private environment: THREE.Texture | null = null;
  private readonly from = new THREE.Vector3();

  /** `footprint`: the board's width across in world units; `base`: the world height of its underside (the table). */
  constructor(private readonly footprint: number, base: number, shadowSize: number) {
    this.root.name = "Mixed Reality table light";
    this.hemisphere = new THREE.HemisphereLight(MR_LOOK.hemisphere.sky, MR_LOOK.hemisphere.ground, MR_LOOK.hemisphere.intensity);
    this.key = new THREE.DirectionalLight(MR_LOOK.key.color, MR_LOOK.key.intensity);
    this.key.name = "Mixed Reality room key";
    this.key.castShadow = true;
    const reach = footprint * 0.62;
    const camera = this.key.shadow.camera;
    camera.left = -reach; camera.right = reach; camera.top = reach; camera.bottom = -reach;
    camera.near = 1; camera.far = footprint * 6;
    this.key.shadow.mapSize.set(shadowSize, shadowSize);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 3;
    this.key.target.position.set(0, base, 0);
    // The catcher: the real table, seen only where a shadow falls on it.
    this.catcher = new THREE.Mesh(new THREE.PlaneGeometry(footprint * 2, footprint * 2), new THREE.ShadowMaterial({ opacity: MR_LOOK.shadow, depthWrite: false }));
    this.catcher.name = "Mixed Reality shadow catcher (the real table)";
    this.catcher.rotation.x = -Math.PI / 2;
    this.catcher.position.y = base + 0.004;
    this.catcher.receiveShadow = true;
    this.catcher.renderOrder = -5;
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(footprint * 1.25, footprint * 1.25), new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: MR_LOOK.contact } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: CONTACT_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
    }));
    this.contact.name = "Mixed Reality contact shadow";
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.position.y = base + 0.002;
    this.contact.renderOrder = -6;
    this.root.add(this.hemisphere, this.key, this.key.target, this.catcher, this.contact);
    this.root.visible = false;
  }

  /** Builds the studio environment once (a few small renders; called as Mixed Reality starts, not per frame). */
  prepare(renderer: THREE.WebGLRenderer): void {
    if (this.environment) return;
    const generator = new THREE.PMREMGenerator(renderer);
    const room = studioRoom();
    try { this.environment = generator.fromScene(room, 0.04).texture; }
    finally {
      generator.dispose();
      room.traverse(object => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
      });
    }
  }

  get environmentMap(): THREE.Texture | null { return this.environment; }

  setShown(shown: boolean): void { this.root.visible = shown; }

  /** Holds the key's direction in the room: `rigYaw` is the headset rig's turn (room to world). */
  follow(rigYaw: number): void {
    const from = this.from.set(MR_LOOK.keyFrom.x, MR_LOOK.keyFrom.y, MR_LOOK.keyFrom.z).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, rigYaw);
    this.key.position.copy(this.key.target.position).addScaledVector(from, this.footprint * 3);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.key.shadow.map?.dispose();
    this.key.dispose(); this.hemisphere.dispose();
    this.catcher.geometry.dispose(); this.catcher.material.dispose();
    this.contact.geometry.dispose(); this.contact.material.dispose();
    this.environment?.dispose(); this.environment = null;
  }
}
