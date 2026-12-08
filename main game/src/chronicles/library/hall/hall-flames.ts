// Adapted from "Astra — The Great Library" by the Crownfall creator (github.com/swarogan/astra-library-3d), used with the creator's permission, 21 November 2026.
//
// Candle flames and their halos, every flame in one draw and every halo in another. A flame is a small lathed
// teardrop whose tip sways with two sines and whose height breathes; it is coloured from a blue root through a
// deep orange skin to an HDR core where it faces the eye (above 1, untouched by tone mapping, so the bloom finds
// it). A halo is a disc turned to the eye, its light falling off as a Gaussian. Each flame has its own phase and
// a level (0 out, 1 lit) the hall sets every frame.
import * as THREE from "three";

const FLAME_PROFILE: readonly [number, number][] = [
  [0, 0], [0.006, 0.005], [0.016, 0.018], [0.024, 0.045], [0.026, 0.072], [0.022, 0.103], [0.016, 0.135], [0.009, 0.169], [0.003, 0.201], [0, 0.22],
];

const FLAME_VERTEX = /* glsl */`
uniform float time;
attribute vec2 aFlame; // x: phase, y: level
varying float height;
varying vec3 viewNormal;
varying float level;
void main() {
  vec3 p = position;
  float t = time + aFlame.x;
  float h = p.y / 0.22;
  p.x += (sin(t * 7.1 - h * 5.0) * 0.017 + sin(t * 13.3 - h * 8.0) * 0.006) * h * h;
  p.z += sin(t * 9.7 + h * 4.0) * 0.008 * h * h;
  p.y *= 0.94 + 0.045 * sin(t * 11.0) + 0.025 * sin(t * 19.3);
  height = h;
  level = aFlame.y;
  vec4 world = instanceMatrix * vec4(p * level, 1.0);
  viewNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * world;
}`;

const FLAME_FRAGMENT = /* glsl */`
varying float height;
varying vec3 viewNormal;
varying float level;
void main() {
  if (level < 0.02) discard;
  float core = pow(max(normalize(viewNormal).z, 0.0), 1.5) * (1.0 - smoothstep(0.45, 0.95, height));
  vec3 color = mix(vec3(1.3, 0.21, 0.008), vec3(2.2, 1.3, 0.3), core);
  color = mix(vec3(0.12, 0.2, 0.7), color, smoothstep(0.015, 0.14, height));
  gl_FragColor = vec4(color * level, 1.0);
}`;

const HALO_VERTEX = /* glsl */`
attribute vec2 aFlame;
varying vec2 haloUV;
varying float level;
void main() {
  haloUV = uv;
  level = aFlame.y;
  // Turned to the eye: the disc's corners laid out in view space around its centre.
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float scale = length(instanceMatrix[0].xyz);
  centre.xy += position.xy * scale;
  gl_Position = projectionMatrix * centre;
}`;

const HALO_FRAGMENT = /* glsl */`
uniform float strength;
varying vec2 haloUV;
varying float level;
void main() {
  float r = length(haloUV * 2.0 - 1.0);
  float edge = 1.0 - smoothstep(0.45, 1.0, r);
  float alpha = strength * exp(-r * r * 6.0) * edge * edge * level;
  if (alpha < 0.0005) discard;
  gl_FragColor = vec4(1.0, 0.43, 0.11, alpha);
}`;

export interface Flames {
  readonly flames: THREE.InstancedMesh;
  readonly halos: THREE.InstancedMesh;
  /** A flame's level, 0 out to 1 lit. */
  setLevel(index: number, level: number): void;
  update(time: number): void;
  dispose(): void;
}

/** Flames standing at the given points (the wick's top), each with a halo of `haloSize` metres across. */
export function createFlames(points: readonly THREE.Vector3[], haloSize = 0.29, haloStrength = 0.16): Flames {
  const n = Math.max(1, points.length);
  const flameGeometry = new THREE.LatheGeometry(FLAME_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 16);
  const data = new Float32Array(n * 2);
  const attribute = new THREE.InstancedBufferAttribute(data, 2);
  attribute.setUsage(THREE.DynamicDrawUsage);
  flameGeometry.setAttribute("aFlame", attribute);
  const flameMaterial = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, side: THREE.DoubleSide, toneMapped: false });
  const flames = new THREE.InstancedMesh(flameGeometry, flameMaterial, n);
  const haloGeometry = new THREE.CircleGeometry(0.5, 32);
  haloGeometry.setAttribute("aFlame", attribute);
  const haloMaterial = new THREE.ShaderMaterial({
    uniforms: { strength: { value: haloStrength } }, vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const halos = new THREE.InstancedMesh(haloGeometry, haloMaterial, n);
  const m = new THREE.Matrix4();
  points.forEach((point, index) => {
    flames.setMatrixAt(index, m.makeTranslation(point.x, point.y - 0.01, point.z));
    halos.setMatrixAt(index, m.compose(new THREE.Vector3(point.x, point.y + 0.07, point.z), new THREE.Quaternion(), new THREE.Vector3(haloSize, haloSize, haloSize)));
    data[index * 2] = (index * 2.39996) % (Math.PI * 2);
  });
  for (const mesh of [flames, halos]) { mesh.frustumCulled = false; mesh.count = points.length; }
  halos.renderOrder = 12;
  return {
    flames, halos,
    setLevel(index, level) { data[index * 2 + 1] = level; },
    update(time) { flameMaterial.uniforms.time.value = time; attribute.needsUpdate = true; },
    dispose() {
      flameGeometry.dispose(); haloGeometry.dispose(); flameMaterial.dispose(); haloMaterial.dispose();
      flames.dispose(); halos.dispose();
    },
  };
}
