import * as THREE from 'three';
import { RELIEF_ASPECT, RELIEF_DETAILS, RELIEF_LANDFORMS } from '../../../../shared/chronicles/archive/relief';
import { atlasHeightAt } from '../../../../shared/chronicles/archive/landscape';
import type { Quality } from '../../settings-types';

export interface AtlasDetails {
  group: THREE.Group;
  update(time: number, still: boolean): void;
  resize(height: number, fov: number): void;
  dispose(): void;
}
const vertex = /* glsl */ `
  varying vec2 vUv; varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const noise = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
  }
`;
/** Grounded water ribbons and real crater pools, not floating glow decals. */
export function createAtlasDetails(quality: Quality, _light: THREE.Vector3): AtlasDetails {
  const group = new THREE.Group(); group.name = 'Atlas waterways and atmosphere';
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  const time = { value: 0 };
  const waterMaterial = new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: `
      uniform float uTime; varying vec2 vUv; varying vec3 vWorld; ${noise}
      void main() {
        float ripples = noise(vWorld.xz * 890. + vec2(uTime * .32, -uTime * .16));
        vec3 color = mix(vec3(.021, .105, .142), vec3(.06, .23, .26), ripples * .4);
        float glint = pow(max(0., sin(vWorld.x * 1871. + vWorld.z * 1381. + uTime)), 24.);
        color += vec3(.1, .12, .11) * glint * .13;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `, uniforms: { uTime: time },
  }); materials.push(waterMaterial);
  const waterGeometry = new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(waterGeometry, waterMaterial); sea.position.y = .00035;
  group.add(sea); geometries.push(waterGeometry);
  const lavaMaterial = new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: `
      uniform float uTime; varying vec2 vUv; varying vec3 vWorld; ${noise}
      void main() {
        float crust = noise(vWorld.xz * 1400. + uTime * .018) * .7 + noise(vWorld.xz * 2700.) * .3;
        vec3 color = mix(vec3(.34, .037, .005), vec3(1.4, .44, .035), smoothstep(.25, .76, crust));
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `, uniforms: { uTime: time },
  }); materials.push(lavaMaterial);

  const ribbon = (points: readonly (readonly [number, number])[], width: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x - .5, 0, (y - .5) * RELIEF_ASPECT)));
    const steps = Math.max(16, points.length * 8), positions: number[] = [], uv: number[] = [], indices: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      curve.getPoint(i / steps, a); curve.getTangent(i / steps, b);
      const length = Math.hypot(b.x, b.z), nx = -b.z / length, nz = b.x / length;
      for (const side of [-1, 1]) {
        const x = a.x + nx * width * side, z = a.z + nz * width * side;
        positions.push(x, atlasHeightAt(x + .5, z / RELIEF_ASPECT + .5) + .0007, z);
        uv.push(side > 0 ? 1 : 0, i / steps);
      }
      if (i < steps) { const n = i * 2; indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices);
    geometry.computeVertexNormals(); geometries.push(geometry); return geometry;
  };
  for (const form of RELIEF_LANDFORMS) {
    if (form.kind === 'channel' && form.fill) {
      const mesh = new THREE.Mesh(ribbon(form.path, form.width * (form.fill === 'water' ? .38 : .35)), form.fill === 'water' ? waterMaterial : lavaMaterial);
      mesh.name = form.id; group.add(mesh);
    }
    if ((form.kind === 'basin' || form.kind === 'cone') && form.fill === 'lava') {
      const radius = form.kind === 'cone' ? form.crater * .62 : form.radius * .72;
      const [cx, cy] = form.at, height = atlasHeightAt(cx, cy) + .00065;
      const positions = [cx - .5, height, (cy - .5) * RELIEF_ASPECT], uv = [.5, .5], indices: number[] = [];
      for (let i = 0; i <= 24; i++) {
        const angle = i / 24 * Math.PI * 2, r = radius * (.88 + .12 * Math.sin(angle * 5. + cx * 45.));
        positions.push(cx - .5 + Math.cos(angle) * r, height, (cy - .5) * RELIEF_ASPECT + Math.sin(angle) * r);
        uv.push(.5 + Math.cos(angle) * .5, .5 + Math.sin(angle) * .5);
        if (i < 24) indices.push(0, i + 2, i + 1);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices);
      const pool = new THREE.Mesh(geometry, lavaMaterial); pool.name = form.id + ' lava'; group.add(pool); geometries.push(geometry);
    }
  }
  const roadMaterial = new THREE.MeshStandardMaterial({ color: '#998c69', roughness: 1, side: THREE.DoubleSide }); materials.push(roadMaterial);
  for (const route of [
    [[.23,.32],[.28,.38],[.31,.46],[.36,.53],[.385,.59],[.31,.66],[.23,.71]],
    [[.77,.31],[.72,.37],[.65,.45],[.6,.54],[.63,.6],[.7,.65],[.75,.69]],
  ] as const) {
    const road = new THREE.Mesh(ribbon(route, .00065), roadMaterial); road.name = 'Existing landmark approach'; group.add(road);
  }

  const fogGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const fogMaterial = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }
    `,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv; ${noise}
      void main() {
        float edge = 1. - smoothstep(.12, .5, length(vUv - .5));
        float cloud = noise(vUv * 4. + vec2(uTime * .007, uTime * .003));
        gl_FragColor = vec4(.47, .56, .59, edge * cloud * .19);
        #include <colorspace_fragment>
      }
    `, uniforms: { uTime: time }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }); geometries.push(fogGeometry); materials.push(fogMaterial);
  const fog = new THREE.InstancedMesh(fogGeometry, fogMaterial, quality === 'low' ? 3 : RELIEF_DETAILS.mist.length);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < fog.count; i++) {
    const bank = RELIEF_DETAILS.mist[i];
    matrix.makeScale(bank.reach[0] * 2.7, 1, bank.reach[1] * 2.6)
      .setPosition(bank.at[0] - .5, atlasHeightAt(...bank.at) + bank.lift[0] * .6, (bank.at[1] - .5) * RELIEF_ASPECT);
    fog.setMatrixAt(i, matrix);
  }
  fog.frustumCulled = false; group.add(fog);
  return {
    group,
    update(seconds, still) { time.value = still ? 0 : seconds; },
    resize() { /* All details use world coordinates. */ },
    dispose() { fog.dispose(); for (const item of geometries) item.dispose(); for (const item of materials) item.dispose(); },
  };
}
