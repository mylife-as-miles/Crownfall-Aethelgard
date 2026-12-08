// Adapted from "Astra — The Great Library" by the Crownfall creator (github.com/swarogan/astra-library-3d), used with the creator's permission, 21 November 2026.
// (The candle loop, flame, halo falloff and dust sprite come from candles.ts and the dust shader below.)
// The library's look on Quest: unlit shaders lit per vertex by clustered candle uniforms (no real-time
// lights), the archive's own baked Quest textures where they fit, the desktop library's oak and runner where
// they have been mirrored, and canvases drawn at run time for the lettering, the rose window, the rug and the
// spine titles. One set of light uniforms is shared by every material, so a lamp lit or a flame's flicker is one
// write per frame. Self-contained (toneMapped false, its own curve), so the host's exposure never changes it.
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, LinearMipmapLinearFilter, Matrix4, RepeatWrapping, ShaderMaterial,
  SRGBColorSpace, Texture, Vector4,
} from '@iwsdk/core';
import { ENCYCLOPEDIA_COPY, SHELF_TITLES } from '../../../../shared/chronicles/encyclopedia/interface';
import { SHELF_CLOTH } from '../../../../shared/chronicles/encyclopedia/books';
import type { EncyclopediaShelf } from '../../../../shared/chronicles/encyclopedia/types';
import { TEXT_ATLAS_SIZE, TITLE_RECT, plaqueRect, type AtlasRect } from './atlas.js';
import { plateRect } from './furniture.js';
import { SECTIONS, SPINE_ATLAS } from './room.js';
import { CANDLE_COLOR, FLAME_FRAGMENT, FLAME_VERTEX, GROUP_SIZE, HALO_FALLOFF, candleChunk } from './candles.js';
import { ROOM } from './plan.js';

export const NIGHT = new Color(0x0b0806);

/** Candle slots and groups every shader is compiled for (unused slots are dark, unused groups far away). */
export const CANDLE_GROUPS = 12;
export const CANDLE_SLOTS = CANDLE_GROUPS * GROUP_SIZE;

/** The uniforms every library material shares. */
export interface LibraryUniforms {
  uCandles: { value: Vector4[] };
  uCandleGroups: { value: Vector4[] };
  uCandleColor: { value: Color };
  uSpill: { value: Vector4 };
  uSpillColor: { value: Color };
  uWallZ: { value: number };
  uReveal: { value: number };
  uNight: { value: Color };
  uExposure: { value: number };
  uLit: { value: number };
  uLantern: { value: number };
  uDesk: { value: number };
  uTime: { value: number };
  uMotion: { value: number };
}

export function createUniforms(): LibraryUniforms {
  return {
    uCandles: { value: Array.from({ length: CANDLE_SLOTS }, () => new Vector4(0, -100, 0, 0)) },
    uCandleGroups: { value: Array.from({ length: CANDLE_GROUPS }, () => new Vector4(0, -100, 0, 0)) },
    uCandleColor: { value: new Color(CANDLE_COLOR) },
    uSpill: { value: new Vector4() }, uSpillColor: { value: new Color(1.0, 0.46, 0.12) },
    uWallZ: { value: ROOM.doorWall }, uReveal: { value: 1 }, uNight: { value: NIGHT.clone() }, uExposure: { value: 1.0 },
    uLit: { value: 0 }, uLantern: { value: 1 }, uDesk: { value: 1 }, uTime: { value: 0 }, uMotion: { value: 1 },
  };
}

const LIGHTING = candleChunk(CANDLE_SLOTS, CANDLE_GROUPS);
const CURVE = /* glsl */ `
  vec3 libraryCurve(vec3 c) { c *= uExposure; return c / (1. + c * .55) * 1.18; }
`;

const surfaceVertex = /* glsl */ `
  ${LIGHTING}
  uniform mat4 uToRoom;
  attribute vec3 color;
  varying vec3 vColor;
  varying vec3 vLight;
  varying vec2 vUv;
  void main() {
    vec4 room = uToRoom * vec4(position, 1.);
    vec3 n = normalize(mat3(uToRoom) * normal);
    vLight = roomLight(room.xyz, n);
    vColor = color;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const surfaceFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTile;
  uniform vec3 uTint;
  uniform float uReveal;
  uniform vec3 uNight;
  uniform float uExposure;
  uniform float uGlow;
  varying vec3 vColor;
  varying vec3 vLight;
  varying vec2 vUv;
  ${CURVE}
  void main() {
    vec4 tex = texture2D(uMap, vUv / uTile);
    #ifdef ALPHA_CUT
      if (tex.a < .5) discard;
    #endif
    vec3 albedo = tex.rgb * uTint;
    vec3 c = albedo * (vColor * uReveal + vLight) + albedo * uGlow * uReveal;
    c = libraryCurve(c) + uNight * (1. - uReveal);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }
`;

export interface SurfaceOptions { map: Texture; tile: number; tint?: Color; alphaCut?: boolean; glow?: number; side?: typeof DoubleSide }

/** A lit surface (stone, oak, bronze, lettering): its texture tiled in metres, the shared lamps, the portal's reveal. */
export function surfaceMaterial(uniforms: LibraryUniforms, options: SurfaceOptions): ShaderMaterial {
  const material = new ShaderMaterial({
    uniforms: {
      ...uniforms, uMap: { value: options.map }, uTile: { value: options.tile }, uTint: { value: options.tint ?? new Color(1, 1, 1) },
      uGlow: { value: options.glow ?? 0 }, uToRoom: { value: new Matrix4() },
    },
    vertexShader: surfaceVertex, fragmentShader: surfaceFragment, toneMapped: false,
    defines: options.alphaCut ? { ALPHA_CUT: '' } : {},
    side: options.side,
  });
  return material;
}

/** Flames, glowing panes and wax: their lamp (UV x - 2) lit or not, their own flicker (UV y the seed). */
export function flameMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      uniform float uLit;
      uniform float uLantern;
      uniform float uDesk;
      uniform float uTime;
      uniform float uMotion;
      varying vec3 vColor;
      void main() {
        float lamp = uv.x - 2.;
        float on = lamp < -1.5 ? uDesk : lamp < -.5 ? uLantern : clamp(uLit - lamp, 0., 1.);
        float t = uTime * uMotion, s = uv.y;
        float flick = .88 + .07 * sin(t * 11.3 + s * 5.1) + .035 * sin(t * 23.9 + s * 2.3) + .02 * sin(t * 47.1 + s * 7.7);
        vColor = color * on * flick;
        vec3 p = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor / (1. + vColor * .12), 1.);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  });
}

/** The candle flames (Astra's flame shader): each sways from its root, blue at the base, a hot core toward the eye. */
export function candleFlameMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { ...uniforms }, vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, toneMapped: false });
}

/** Soft halos facing the eyes (Astra's falloff), additive, never written to depth. */
export function haloMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms },
    vertexShader: /* glsl */ `
      attribute vec2 corner;
      attribute vec4 halo;
      attribute vec2 lamp;
      uniform float uLit;
      uniform float uLantern;
      uniform float uDesk;
      uniform float uTime;
      uniform float uMotion;
      varying vec3 vColor;
      varying vec2 vCorner;
      void main() {
        float index = lamp.x;
        float on = index < -1.5 ? uDesk : index < -.5 ? uLantern : clamp(uLit - index, 0., 1.);
        float t = uTime * uMotion, s = lamp.y;
        float flick = .94 + .045 * sin(t * 7.1 + s * 6.2831) + .025 * sin(t * 13.7 + s * 6.2831);
        vColor = halo.rgb * on * flick;
        vCorner = corner;
        vec4 view = modelViewMatrix * vec4(position, 1.);
        view.xy += corner * halo.w * .5;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec2 vCorner;
      ${HALO_FALLOFF}
      void main() {
        float a = haloAlpha(vCorner);
        if (a < .0005) discard;
        gl_FragColor = vec4(vColor * a * 3.2, 1.);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  });
}

/** Light shafts and dust in the doorway, additive; `uShaft` and `uDust` come up as the doors open. */
export function shaftMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uShaft: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uShaft;
      varying vec2 vUv;
      void main() {
        float along = pow(1. - vUv.y, 1.6);
        float edge = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x);
        float streak = .65 + .35 * sin(vUv.x * 23. + 1.3) * sin(vUv.x * 9.1 + .4);
        float a = along * edge * streak * uShaft * .16;
        gl_FragColor = vec4(vec3(1., .62, .3) * a, 1.);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide,
  });
}

export function dustMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uDust: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 corner;
      attribute vec2 seed;
      uniform float uTime;
      uniform float uMotion;
      uniform float uDust;
      varying float vA;
      varying vec2 vCorner;
      void main() {
        float t = uTime * uMotion;
        vec3 p = position;
        // Dust drifts across and settles; never along z, so nothing comes toward the visitor.
        p.x += sin(t * .23 + seed.x * 6.28) * .07 + sin(t * .51 + seed.y * 3.1) * .025;
        p.y += sin(t * .17 + seed.y * 6.28) * .09 - .03 * sin(t * .07 + seed.x * 2.);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        float size = .006 + .006 * seed.y;
        view.xy += corner * size;
        vA = uDust * (.35 + .65 * fract(seed.x * 7.13)) * (.6 + .4 * sin(t * 1.3 + seed.x * 40.));
        vCorner = corner;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying vec2 vCorner;
      void main() {
        float r = length(vCorner);
        float a = (r < .3 ? mix(.85, .5, r / .3) : mix(.5, 0., (r - .3) / .7)) * step(r, 1.) * vA * .44;
        gl_FragColor = vec4(vec3(.976, .894, .706) * a * 1.6, 1.);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  });
}

// ---------------------------------------------------------------- books

/**
 * The light a cloth is seen by. The room's only light is candlelight (#ffb45f: in linear light its blue is a ninth of
 * its red), which turned the shared cloths' violets and teals to plum-browns and olives and their reds to orange
 * (measured in the harness: a mean hue error of 48 degrees, Korvenia's violets 112). The desktop hall lights the case
 * the visitor faces mostly with a pale key (hall-lights.ts, #ffd2a0, at a brighter exposure), under which a cloth
 * reads as itself, a little warmed. The books here take that key's colour for `share` of the candlelight that falls
 * on them, at the candlelight's brightness times `gain` (calibrated on the desktop's crimson, captures 29 and 30:
 * OKLab L 0.41, hue 31 degrees), so the same hex reads as the same cloth on both platforms. Linear light.
 */
export const CLOTH_KEY = Object.freeze({ color: '#ffd2a0', share: 0.9, gain: 1.3 });
const KEY_TINT = (() => {
  const c = new Color(CLOTH_KEY.color);
  const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return [c.r / luminance, c.g / luminance, c.b / luminance].map((v) => v.toFixed(4)).join(', ');
})();
const CLOTH_LIGHT = /* glsl */ `
  vec3 clothLight(vec3 light) {
    float luminance = dot(light, vec3(.2126, .7152, .0722));
    return mix(light, luminance * vec3(${KEY_TINT}), ${CLOTH_KEY.share.toFixed(3)}) * ${CLOTH_KEY.gain.toFixed(3)};
  }
`;
/** The shared look's lettering: cream on a dark cloth, dark brown on a light one; the paper label; the foil (linear). */
const SPINE_INKS = /* glsl */ `
  const vec3 INK_CREAM = vec3(.896, .815, .644);
  const vec3 INK_DARK = vec3(.023, .015, .010);
  const vec3 LABEL_PAPER = vec3(.863, .768, .578);
  vec3 foilInk(float light) { return light > .5 ? vec3(.195, .102, .012) : vec3(.791, .552, .159); }
  // A band of the spine's v from a to b, box-filtered over the pixel, so a thin rule fades with distance instead of
  // stepping.
  float band(float v, float a, float b) { float w = max(fwidth(v), 1e-4); return clamp((min(b, v + w * .5) - max(a, v - w * .5)) / w, 0., 1.); }
`;

const bookVertex = /* glsl */ `
  ${LIGHTING}
  attribute vec4 book;
  attribute float face;
  uniform mat4 uToRoom;
  varying vec3 vCloth;
  varying vec3 vLight;
  varying vec2 vUv;
  varying float vFace;
  varying vec4 vBook;
  varying float vHover;
  varying float vMark;
  varying vec2 vSize;
  uniform float uHover;
  uniform float uMark;
  uniform float uMarkGlow;
  void main() {
    vec4 local = instanceMatrix * vec4(position, 1.);
    vec4 room = uToRoom * local;
    vec3 n = normalize(mat3(uToRoom) * mat3(instanceMatrix) * normal);
    vLight = roomLight(room.xyz, n);
    vCloth = instanceColor;
    vUv = uv;
    vFace = face;
    vBook = book;
    vSize = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
    // Only an article is pointed at or shown (the other volumes, rank -1, share the material and the instance numbers).
    float article = book.y >= 0. ? 1. : 0.;
    vHover = abs(float(gl_InstanceID) - uHover) < .5 ? article : 0.;
    vMark = abs(float(gl_InstanceID) - uMark) < .5 ? article * uMarkGlow : 0.;
    gl_Position = projectionMatrix * modelViewMatrix * local;
  }
`;
const bookFragment = /* glsl */ `
  uniform sampler2D uSpines;
  uniform float uFaced;
  uniform float uReveal;
  uniform vec3 uNight;
  uniform float uExposure;
  uniform vec3 uAmbient;
  varying vec3 vCloth;
  varying vec3 vLight;
  varying vec2 vUv;
  varying float vFace;
  varying vec4 vBook;
  varying float vHover;
  varying float vMark;
  varying vec2 vSize;
  ${CURVE}
  ${CLOTH_LIGHT}
  ${SPINE_INKS}
  void main() {
    // vCloth is the cloth's linear colour (room.ts clothLinear, written as the instance colour): no decoding here.
    vec3 albedo = vCloth;
    float shade = 1.;
    float light = vBook.w;
    vec3 ink = light > .5 ? INK_DARK : INK_CREAM;
    if (vFace < .5) {
      // The spine, as the desktop's bookcase draws it: rounded (lit from the left), its style's fine rules in its
      // ink, a paper label, or a small foil lozenge at the foot; then its title, if its section is faced.
      shade = mix(1.12, .68, smoothstep(.3, 1., vUv.x));
      float style = vBook.x;
      vec3 titleInk = ink;
      if (style < .5) {
        float rules = band(vUv.y, .862, .871) + band(vUv.y, .893, .902) + band(vUv.y, .163, .172) + band(vUv.y, .194, .203);
        albedo = mix(albedo, ink, clamp(rules, 0., 1.) * .55);
      } else if (style < 1.5) {
        float paper = band(vUv.y, .17, .925) * band(vUv.x, .1, .9);
        albedo = mix(albedo, LABEL_PAPER, paper);
        titleInk = INK_DARK;
      } else if (style > 2.5) {
        // The foil lozenge: 8 mm across, near the foot.
        vec2 p = vec2((vUv.x - .5) * vSize.x, (vUv.y - .2) * vSize.y);
        float d = abs(p.x) + abs(p.y) * .8;
        float aa = max(fwidth(d), 1e-5);
        albedo = mix(albedo, foilInk(light), 1. - smoothstep(.004 - aa, .004 + aa, d));
      }
      if (vBook.y >= 0. && abs(vBook.z - uFaced) < .5) {
        float cell = vBook.y;
        float col = mod(cell, SPINE_COLUMNS), row = floor(cell / SPINE_COLUMNS);
        vec2 st = vec2((col + vUv.x) / SPINE_COLUMNS, 1. - (row + 1. - vUv.y) / SPINE_ROWS);
        float title = texture2D(uSpines, st).a;
        // Far away the lettering is smaller than a texel a pixel: let it settle to a faint line, not a block.
        float texels = fwidth(st.y * SPINE_HEIGHT);
        title *= 1. - .65 * smoothstep(2.2, 4.5, texels);
        albedo = mix(albedo, titleInk, title);
      }
    } else if (vFace < 1.5) {
      // The top: the page block's edge inside the boards.
      float edge = step(.88, abs(vUv.x * 2. - 1.)) + step(.9, vUv.y);
      albedo = mix(vec3(.62, .55, .42), vCloth, clamp(edge, 0., 1.));
      shade = .7;
    } else shade = .55;
    vec3 c = albedo * shade * clothLight(uAmbient * uReveal + vLight);
    c += vHover * (albedo * .3 + vec3(.08, .06, .03));
    // A book shown from the reader: a warm (about 2700 K) light over it, strongest at the spine's edges, a rim.
    if (vMark > 0.) {
      float edge = vFace < .5 ? 1. - smoothstep(0., .18, min(vUv.x, 1. - vUv.x)) : .4;
      c += vMark * (albedo * .6 + vec3(.42, .23, .08) * (.5 + 1.2 * edge));
    }
    c = libraryCurve(c) + uNight * (1. - uReveal);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }
`;

export interface SpineAtlasShape { columns: number; rows: number; height: number }

/**
 * The books' material: shelved in the room (their instance matrices in the room's frame) or standing in the tray
 * (in the desk's frame, `uToRoom` taking them to the room's for the light). `atlas` is the titles' canvas layout.
 */
export function bookMaterial(uniforms: LibraryUniforms, spines: Texture, atlas: SpineAtlasShape = SPINE_ATLAS_SHAPE): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uSpines: { value: spines }, uFaced: { value: -1 }, uHover: { value: -1 }, uMark: { value: -1 }, uMarkGlow: { value: 0 }, uAmbient: { value: new Color(0.05, 0.036, 0.024) }, uToRoom: { value: new Matrix4() } },
    defines: { SPINE_COLUMNS: atlas.columns.toFixed(1), SPINE_ROWS: atlas.rows.toFixed(1), SPINE_HEIGHT: atlas.height.toFixed(1) },
    vertexShader: bookVertex, fragmentShader: bookFragment, toneMapped: false,
  });
}
export const SPINE_ATLAS_SHAPE: SpineAtlasShape = { columns: SPINE_ATLAS.columns, rows: SPINE_ATLAS.rows, height: SPINE_ATLAS.size };
/** The tray's own titles: one row of cells, one a book. */
export const TRAY_ATLAS = Object.freeze({ width: 512, height: 256, columns: 16, rows: 1 });
export const TRAY_ATLAS_SHAPE: SpineAtlasShape = { columns: TRAY_ATLAS.columns, rows: TRAY_ATLAS.rows, height: TRAY_ATLAS.height };

/** The book taken down: its front cover and sheets turn about the spine, the sheets bending as they go. */
export function heroBookMaterial(uniforms: LibraryUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uOpen: { value: 0 }, uFlat: { value: 0 }, uSize: { value: new Vector4(0.05, 0.3, 0.22, 0) }, uCloth: { value: new Color(0.3, 0.05, 0.05) }, uToRoom: { value: new Matrix4() }, uAmbient: { value: new Color(0.06, 0.045, 0.03) } },
    vertexShader: /* glsl */ `
      ${LIGHTING}
      attribute vec3 color;
      uniform mat4 uToRoom;
      uniform float uOpen;
      // Read where it is held (reading-book.ts), the turned sheets lie flat under the left page.
      uniform float uFlat;
      uniform vec4 uSize;
      varying vec3 vLight;
      varying vec3 vColor;
      varying float vPart;
      varying vec2 vPage;
      void main() {
        vec3 p = position, n = normal;
        float part = uv.x;
        if (part >= 1.) {
          float k = part - 2.;
          float turn = part < 1.5 ? uOpen : clamp(uOpen * 1.25 - k * .04, 0., 1.);
          float phi = turn * 3.14159 * (part < 1.5 ? 1. : .985 - k * .012);
          phi -= sin(3.14159 * uv.y) * sin(phi) * (part < 1.5 ? 0. : .45);
          if (part >= 1.5) phi = mix(phi, 3.14159, uFlat);
          float hx = part < 1.5 ? .38 : p.x;
          vec2 d = vec2(p.x - hx, p.z);
          float c = cos(phi), s = sin(phi);
          p.x = hx + d.x * c - d.y * s;
          p.z = d.x * s + d.y * c;
          n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
        }
        vec3 scaled = p * uSize.xyz;
        vec4 room = uToRoom * vec4(scaled, 1.);
        vLight = roomLight(room.xyz, normalize(mat3(uToRoom) * normalize(n / uSize.xyz)));
        vColor = color;
        vPart = part;
        vPage = vec2(uv.y, position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(scaled, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCloth;
      uniform vec3 uAmbient;
      uniform float uExposure;
      varying vec3 vLight;
      varying vec3 vColor;
      varying float vPart;
      varying vec2 vPage;
      ${CURVE}
      ${CLOTH_LIGHT}
      void main() {
        bool paper = (vPart > .25 && vPart < .75) || vPart >= 2.;
        vec3 albedo = paper ? vec3(.86, .78, .62) : uCloth;
        if (paper && vPart >= 2.) {
          float line = step(.5, fract(vPage.y * 42.)) * step(.12, vPage.x) * step(vPage.x, .9) * step(.1, vPage.y) * step(vPage.y, .9);
          albedo *= 1. - line * .18;
        }
        vec3 c = albedo * (paper ? uAmbient + vLight * 1.1 : clothLight(uAmbient + vLight * 1.1));
        gl_FragColor = vec4(libraryCurve(c), 1.);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false, side: DoubleSide,
  });
}

// ---------------------------------------------------------------- canvases

const canvas = (width: number, height: number): HTMLCanvasElement => {
  const element = document.createElement('canvas');
  element.width = width; element.height = height;
  return element;
};
const texture = (element: HTMLCanvasElement, repeat = false): CanvasTexture => {
  const t = new CanvasTexture(element);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
};
const seededRandom = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** The library's serif, or the browser's own serif until it has loaded. */
export const SERIF = '"Library Serif", "Geist Serif", Georgia, "Times New Roman", serif';
export async function loadSerif(url: string): Promise<void> {
  try {
    if (typeof FontFace === 'undefined') return;
    const face = new FontFace('Library Serif', `url(${url})`);
    await face.load();
    (document.fonts as unknown as { add(face: FontFace): void }).add(face);
  } catch { /* the fallback serif draws the same words */ }
}

/** Dark oak with straight grain and ray flecks, for when the desktop library's oak has not been mirrored. */
export function oakTexture(): CanvasTexture {
  const c = canvas(256, 256), g = c.getContext('2d')!, random = seededRandom(7);
  g.fillStyle = '#5a3a22'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = random() * 256, w = 0.6 + random() * 2.4, a = 0.05 + random() * 0.14;
    g.fillStyle = random() < 0.5 ? `rgba(30,16,8,${a})` : `rgba(140,96,58,${a})`;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= 256; y += 16) g.lineTo(x + Math.sin(y * 0.03 + i) * 2.5, y);
    g.lineTo(x + w, 256); g.lineTo(x + w, 0); g.fill();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(170,130,85,${0.05 + random() * 0.08})`; g.fillRect(random() * 256, random() * 256, 3 + random() * 8, 1); }
  return texture(c, true);
}

/** A round rug: a deep red field, a gilt border, the four powers' cloths in its medallion ring. */
export function rugTexture(): CanvasTexture {
  const c = canvas(512, 512), g = c.getContext('2d')!;
  g.clearRect(0, 0, 512, 512);
  const ring = (r: number, fill: string) => { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
  ring(254, '#2a0d0c'); ring(246, '#b08a45'); ring(240, '#5e1616'); ring(214, '#9c7a3e'); ring(210, '#6d1d1b');
  g.save(); g.translate(256, 256);
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    g.fillStyle = i % 2 ? '#4c1213' : '#80302a';
    g.beginPath(); g.moveTo(0, -200); g.lineTo(14, -170); g.lineTo(0, -140); g.lineTo(-14, -170); g.closePath(); g.fill();
  }
  const powers: EncyclopediaShelf[] = ['aethelgard', 'korvenia', 'solforiz', 'kwind-09'];
  powers.forEach((shelf, i) => {
    g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4);
    g.fillStyle = SHELF_CLOTH[shelf][0]; g.beginPath(); g.arc(0, -98, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#b08a45'; g.lineWidth = 3; g.stroke(); g.restore();
  });
  g.restore();
  ring(62, '#b08a45'); ring(56, '#3a1010'); ring(30, '#9c7a3e');
  // Wear: a little lighter where the visitor stands.
  const wear = g.createRadialGradient(256, 256, 10, 256, 256, 200);
  wear.addColorStop(0, 'rgba(255,220,180,0.08)'); wear.addColorStop(1, 'rgba(255,220,180,0)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = wear; g.fillRect(0, 0, 512, 512);
  return texture(c);
}

/** The rose window's glass: twelve petals round a gilt heart, leaded, in the powers' colours and deep blue. */
export function roseTexture(): CanvasTexture {
  const c = canvas(512, 512), g = c.getContext('2d')!;
  g.fillStyle = '#05070c'; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  const glass = ['#7a1d22', '#1f3d7a', '#b57a22', '#245a5c', '#4b2d6b', '#2f5a2a'];
  for (let i = 0; i < 12; i++) {
    g.save(); g.rotate((i / 12) * Math.PI * 2);
    g.fillStyle = glass[i % glass.length];
    g.beginPath(); g.ellipse(0, -150, 40, 92, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#152a5c'; g.beginPath(); g.arc(0, -232, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#120c08'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -150, 40, 92, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(0, -60); g.lineTo(0, -240); g.stroke();
    g.beginPath(); g.moveTo(-36, -150); g.lineTo(36, -150); g.stroke();
    g.restore();
  }
  g.fillStyle = '#d8a640'; g.beginPath(); g.arc(0, 0, 58, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#120c08'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#7a1d22'; g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 250, 0, Math.PI * 2); g.stroke();
  return texture(c);
}

/**
 * The desk's wording. List, Return to the Atlas and Exit VR are the reader's; the tray's are this module's own (a
 * Quest control the desktop has no counterpart for): the plate that brings the faced shelf to the desk and its other
 * wording once the books are there, the page turners' names, and the tray's caption ({section}, {first}, {last},
 * {count}).
 */
export interface ControlLabels { list: string; atlas: string; exit: string; tray: string; trayBack: string; trayPrevious: string; trayNext: string; trayCaption: string }
export const DEFAULT_LABELS: ControlLabels = {
  list: 'List', atlas: ENCYCLOPEDIA_COPY.toAtlas, exit: 'Exit VR',
  tray: 'Bring this shelf to the desk', trayBack: 'Put the books back', trayPrevious: 'Previous books', trayNext: 'Next books',
  trayCaption: '{section} · {first}–{last} of {count}',
};

/** The lettering: the library's name in gilt capitals, the six section plaques, and the desk's labels. */
export function drawTextAtlas(element: HTMLCanvasElement, labels: ControlLabels): void {
  const g = element.getContext('2d')!, s = TEXT_ATLAS_SIZE;
  element.width = s; element.height = s;
  g.clearRect(0, 0, s, s);
  const fit = (text: string, rect: AtlasRect, size: number, weight = '600', spacing = 0) => {
    let px = size;
    g.font = `${weight} ${px}px ${SERIF}`;
    const width = () => g.measureText(text).width + spacing * text.length;
    while (width() > rect.w * 0.9 && px > 10) { px -= 2; g.font = `${weight} ${px}px ${SERIF}`; }
    return px;
  };
  const spaced = (text: string, x: number, y: number, spacing: number) => {
    let total = 0;
    for (const ch of text) total += g.measureText(ch).width + spacing;
    let cursor = x - (total - spacing) / 2;
    for (const ch of text) { g.fillText(ch, cursor, y); cursor += g.measureText(ch).width + spacing; }
  };
  // The name over the doors: gilt capitals with a dark cut below, raised from the frieze.
  const title = ENCYCLOPEDIA_COPY.title.toUpperCase(), t = TITLE_RECT;
  const px = fit(title, t, 92, '600', 14);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(25,16,8,0.95)'; spaced(title, t.x + t.w / 2 + 3, t.y + t.h / 2 + 5, 14);
  const gold = g.createLinearGradient(0, t.y + t.h / 2 - px / 2, 0, t.y + t.h / 2 + px / 2);
  gold.addColorStop(0, '#fff0b8'); gold.addColorStop(0.45, '#d7a748'); gold.addColorStop(1, '#8a5a1c');
  g.fillStyle = gold; spaced(title, t.x + t.w / 2, t.y + t.h / 2, 14);
  void px;
  // Plaques: engraved brass.
  SECTIONS.forEach((section, index) => {
    const r = plaqueRect(index);
    const brass = g.createLinearGradient(0, r.y, 0, r.y + r.h);
    brass.addColorStop(0, '#d9b467'); brass.addColorStop(0.5, '#a97c35'); brass.addColorStop(1, '#6f4c1d');
    g.fillStyle = brass; g.fillRect(r.x, r.y, r.w, r.h);
    g.strokeStyle = 'rgba(40,25,8,0.8)'; g.lineWidth = 6; g.strokeRect(r.x + 10, r.y + 10, r.w - 20, r.h - 20);
    const name = SHELF_TITLES[section].toUpperCase();
    fit(name, { ...r, w: r.w - 60 }, 72, '600', 4);
    g.fillStyle = 'rgba(255,236,190,0.5)'; spaced(name, r.x + r.w / 2 + 1, r.y + r.h / 2 + 3, 4);
    g.fillStyle = '#2a1a08'; spaced(name, r.x + r.w / 2, r.y + r.h / 2 + 1, 4);
  });
  // The desk's labels: dark ink on brass, large enough to read at arm's length, each in its plate's own shape; a
  // wording too long for one line at a readable size takes two.
  const plates: [string, AtlasRect][] = [
    [labels.list, plateRect('list')], [labels.tray, plateRect('tray')], [labels.atlas, plateRect('atlas')], [labels.exit, plateRect('exit')],
    [labels.trayBack, plateRect('tray', true)],
  ];
  for (const [text, r] of plates) {
    g.fillStyle = '#b88d45'; g.fillRect(r.x, r.y, r.w, r.h);
    g.strokeStyle = '#3a240a'; g.lineWidth = 5; g.strokeRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
    g.fillStyle = '#1e1306';
    const one = fit(text, { ...r, w: r.w - 40 }, 60, '600', 1);
    const words = text.split(' ');
    if (one >= 40 || words.length < 2) { g.font = `600 ${one}px ${SERIF}`; spaced(text, r.x + r.w / 2, r.y + r.h / 2 + 2, 1); continue; }
    // Two lines, split where the longer line is shortest.
    let best = 1, bestWidth = Infinity;
    g.font = `600 40px ${SERIF}`;
    for (let k = 1; k < words.length; k++) {
      const width = Math.max(g.measureText(words.slice(0, k).join(' ')).width, g.measureText(words.slice(k).join(' ')).width);
      if (width < bestWidth) { bestWidth = width; best = k; }
    }
    const lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    const px = Math.min(fit(lines[0], { ...r, w: r.w - 40 }, 46, '600', 1), fit(lines[1], { ...r, w: r.w - 40 }, 46, '600', 1));
    g.font = `600 ${px}px ${SERIF}`;
    spaced(lines[0], r.x + r.w / 2, r.y + r.h / 2 - px * 0.52 + 2, 1);
    spaced(lines[1], r.x + r.w / 2, r.y + r.h / 2 + px * 0.52 + 2, 1);
  }
}

/**
 * Spine titles: cell `index` of `titles`, read top to bottom as spines are, in the desktop bookcase's manner (a
 * regular serif about two fifths of the spine's width, never bold). White on clear: the shader inks it in the
 * cloth's own lettering colour. `shape` is the canvas's layout (the room's atlas, or the tray's).
 */
export function drawSpines(element: HTMLCanvasElement, titles: readonly string[], shape: { width: number; height: number; cellWidth: number; cellHeight: number; columns: number; rows: number } =
  { width: SPINE_ATLAS.size, height: SPINE_ATLAS.size, cellWidth: SPINE_ATLAS.cellWidth, cellHeight: SPINE_ATLAS.cellHeight, columns: SPINE_ATLAS.columns, rows: SPINE_ATLAS.rows }): void {
  const { width, height, cellWidth, cellHeight, columns, rows } = shape;
  element.width = width; element.height = height;
  const g = element.getContext('2d')!;
  g.clearRect(0, 0, width, height);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle'; g.textAlign = 'center';
  titles.slice(0, columns * rows).forEach((title, cell) => {
    if (!title) return;
    const x = (cell % columns) * cellWidth, y = Math.floor(cell / columns) * cellHeight;
    const text = title.replace(/\s+—\s+.*/u, '');
    // The title runs between the label's ends (v 0.2 to 0.9 of the spine), like the desktop's.
    const room = cellHeight * 0.66;
    let px = Math.round(cellWidth * 0.42);
    g.font = `500 ${px}px ${SERIF}`;
    while (g.measureText(text).width > room && px > cellWidth * 0.3) { px -= 1; g.font = `500 ${px}px ${SERIF}`; }
    g.save(); g.translate(x + cellWidth / 2, y + cellHeight * 0.455); g.rotate(Math.PI / 2);
    let shown = text;
    while (g.measureText(shown).width > room && shown.length > 4) shown = `${shown.slice(0, -2)}…`;
    g.fillText(shown, 0, 0);
    g.restore();
  });
}

/** The tray's caption on its lip: small brass-coloured capitals on the dark rail. */
export function drawTrayCaption(element: HTMLCanvasElement, text: string): void {
  element.width = 1024; element.height = 64;
  const g = element.getContext('2d')!;
  g.fillStyle = '#2a1a0c'; g.fillRect(0, 0, 1024, 64);
  g.strokeStyle = 'rgba(205,160,80,0.55)'; g.lineWidth = 3; g.strokeRect(3, 3, 1018, 58);
  let px = 40;
  g.font = `500 ${px}px ${SERIF}`;
  while (g.measureText(text).width > 960 && px > 18) { px -= 2; g.font = `500 ${px}px ${SERIF}`; }
  g.fillStyle = '#e2c487'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 34);
}

/** A world-space label for the book pointed at: its title, its reliability label, and the proposal marker. */
export function drawBookLabel(element: HTMLCanvasElement, title: string, label: string, marker: string | null): void {
  element.width = 768; element.height = 224;
  const g = element.getContext('2d')!;
  g.clearRect(0, 0, 768, 224);
  g.fillStyle = 'rgba(16,11,7,0.9)';
  g.beginPath(); g.roundRect(4, 4, 760, 216, 22); g.fill();
  g.strokeStyle = 'rgba(205,160,80,0.85)'; g.lineWidth = 3; g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let px = 50;
  g.font = `600 ${px}px ${SERIF}`;
  while (g.measureText(title).width > 700 && px > 26) { px -= 2; g.font = `600 ${px}px ${SERIF}`; }
  let shown = title;
  while (g.measureText(shown).width > 700 && shown.length > 6) shown = `${shown.slice(0, -2)}…`;
  g.fillStyle = '#f1e4c6'; g.fillText(shown, 32, 92);
  g.font = `500 34px ${SERIF}`;
  g.fillStyle = '#d6b06a'; g.fillText(label, 32, 160);
  if (marker) {
    const x = 40 + g.measureText(label).width + 28;
    g.font = `500 30px ${SERIF}`;
    const w = g.measureText(marker).width + 28;
    g.fillStyle = 'rgba(160,70,40,0.9)'; g.beginPath(); g.roundRect(x, 126, w, 46, 10); g.fill();
    g.fillStyle = '#fbe9d0'; g.fillText(marker, x + 14, 160);
  }
}

export { canvas as createCanvas, texture as canvasTexture };
