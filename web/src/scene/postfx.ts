import * as THREE from "three";
import {
  BlendFunction, BloomEffect, DepthOfFieldEffect, EdgeDetectionMode, Effect, EffectAttribute, EffectComposer, EffectPass,
  LUT3DEffect, NormalPass, RenderPass, SMAAEffect, SMAAPreset, SSAOEffect, ToneMappingEffect, ToneMappingMode,
} from "postprocessing";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

import type { ArenaLook, GodRayLook } from "./arena";
import { ARENA_LOOKS, DEFAULT_ARENA } from "./arena";
import type { GradeLut } from "./arenaGrade";
import { QUALITY_SETTINGS, type QualityPreset } from "./quality";
import { createGlare, setGlare } from "./bloom";
import { pillarSource, placePillar, ShaftsEffect, type ShaftLight } from "./godRays";
import { arenaLutTexture, NEUTRAL_GRADE, setArenaLut } from "./lutTexture";
import { neutralGrade, type MomentGrade } from "./moments/momentPlan";
import { MOMENT_EFFECT_GLSL, MOMENT_OVERLAY, momentUniforms, overlayFor, writeMomentUniforms, type MomentUniforms } from "./moments/momentShader";

/**
 * Warm/cool medieval grade: lifted blacks, split-toned highlights and shadows, gentle grain and a vignette. It works
 * on the scene's own (linear) light, after the bloom and before the antialiasing and the tone mapping, as it always
 * has: the maths below is the former GradeShader's, line for line.
 */
const GRADE_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uLift;
  uniform float uStrength;

  float gradeHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 color = inputColor.rgb;
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));

    // Split tone: torchlight into highlights, moonlit steel into shadows.
    vec3 warm = vec3(1.06, 0.99, 0.88);
    vec3 cool = vec3(0.86, 0.93, 1.10);
    vec3 graded = color * mix(cool, warm, smoothstep(0.15, 0.75, luma));

    // Filmic contrast with lifted blacks.
    graded = mix(vec3(uLift), graded, 1.04);
    graded = clamp((graded - 0.5) * 1.06 + 0.5, 0.0, 1.4);

    // Vignette.
    vec2 centred = uv - 0.5;
    float vignette = 1.0 - dot(centred, centred) * uVignette;
    graded *= clamp(vignette, 0.0, 1.0);

    // Film grain.
    float grain = (gradeHash(uv * 512.0 + fract(uTime) * 97.0) - 0.5) * uGrain;
    graded += grain;

    outputColor = vec4(mix(color, graded, uStrength), inputColor.a);
  }
`;

type GradeUniforms = Record<"uTime" | "uVignette" | "uGrain" | "uLift" | "uStrength", THREE.Uniform<number>>;

class GradeEffect extends Effect {
  constructor(uniforms: GradeUniforms) {
    super("CrownfallGrade", GRADE_GLSL, { blendFunction: BlendFunction.SRC, uniforms: new Map<string, THREE.Uniform>(Object.entries(uniforms)) });
  }
}

/** The moments' grade on the frame as shown (moments/momentShader.ts MOMENT_EFFECT_GLSL): the former pass after the output conversion. */
class MomentEffect extends Effect {
  constructor(uniforms: MomentUniforms) {
    super("CrownfallMoment", MOMENT_EFFECT_GLSL, {
      blendFunction: BlendFunction.SRC,
      // It reads the frame again round each pixel (the ripple and the fringe), so it has a pass to itself.
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>(Object.entries(uniforms) as [string, THREE.Uniform][]),
    });
  }
}

/** The renderer's tone mapping as the chain's tone mapping effect does it (OutputPass did it from the same chunks). */
const TONE_MAPPING: Partial<Record<THREE.ToneMapping, ToneMappingMode>> = {
  [THREE.LinearToneMapping]: ToneMappingMode.LINEAR,
  [THREE.ReinhardToneMapping]: ToneMappingMode.REINHARD,
  [THREE.CineonToneMapping]: ToneMappingMode.CINEON,
  [THREE.ACESFilmicToneMapping]: ToneMappingMode.ACES_FILMIC,
  [THREE.AgXToneMapping]: ToneMappingMode.AGX,
  [THREE.NeutralToneMapping]: ToneMappingMode.NEUTRAL,
};

/** SMAA's lookup images, decoded once and handed to every SMAA the chain builds, so a rebuilt chain smooths from its first frame. */
let smaaImages: [HTMLImageElement, HTMLImageElement] | null = null;
function smaaEffect(): SMAAEffect {
  const options = { preset: SMAAPreset.MEDIUM, edgeDetectionMode: EdgeDetectionMode.COLOR };
  if (smaaImages) {
    // The positional form (search image, area image, preset, edge detection) takes images already decoded.
    const Ctor = SMAAEffect as unknown as new (...args: unknown[]) => SMAAEffect;
    return new Ctor(smaaImages[0], smaaImages[1], options.preset, options.edgeDetectionMode);
  }
  const effect = new SMAAEffect(options);
  // SMAAEffect announces its decoded images with a "load" event its typings do not list.
  (effect as unknown as THREE.EventDispatcher<{ load: object }>).addEventListener("load", () => {
    const material = effect.weightsMaterial as unknown as { searchTexture: THREE.Texture; areaTexture: THREE.Texture };
    smaaImages ??= [material.searchTexture.image as HTMLImageElement, material.areaTexture.image as HTMLImageElement];
  });
  return effect;
}

/**
 * Depth of field as BokehPass had it (focus at the given distance, aperture 0.0016, max blur 0.008: a blur of about
 * 3 pixels at 960 wide, full 5 m off the focus). DepthOfFieldEffect's own blur ramps over `range` and spreads its
 * bokeh by `bokehScale` half-resolution texels; these two read closest to BokehPass on the same frames.
 */
const DOF = { range: 3, bokehScale: 0.75 } as const;

/**
 * Cinematic pipeline on pmndrs/postprocessing. Passes are rebuilt whenever the graphics preset changes so each preset
 * really does cost less — Low bypasses the composer entirely. The effects are merged into as few full-screen passes as
 * their order allows (docs in README.md, "Post-processing"):
 *
 * 1. the scene;
 * 2. ambient occlusion (when a preset asks), the glare, the light shafts (High and up: the high windows' and a sun
 *    pillar's, godRays.ts) and the grade, on the scene's light; while depth of field shows (Extra High's cinematic
 *    shots) this is the glare and the shafts alone, then depth of field and the grade;
 * 3. SMAA, then the renderer's tone mapping and exposure, then the arena's film grade (a 3D LUT, Medium and up,
 *    arenaGrade.ts) on the frame as shown, and the conversion for the screen;
 * 4. the moments' grade on the frame as shown, only while a moment shows, so it reads on top of the arena's.
 */
export class PostFX {
  private composer: EffectComposer | null = null;
  /** Every glare the chain holds (two while it keeps a depth-of-field route), all set alike. */
  private glares: BloomEffect[] = [];
  private dof: DepthOfFieldEffect | null = null;
  /** The plain route through the glare and the grade, and with depth of field the cinematic one beside it. */
  private lookPass: EffectPass | null = null;
  private cinemaPasses: EffectPass[] = [];
  private outputPass: EffectPass | null = null;
  private toneMapping: ToneMappingEffect | null = null;
  /** The light shafts in each route (godRays.ts), all set alike: the arena's (its source) and a sun pillar's. */
  private shafts: ShaftsEffect[] = [];
  private readonly pillarShafts = new Set<ShaftsEffect>();
  /** The arena's light source for its shafts (the hall's high windows), owned by whoever made it; null for none. */
  private raySource: THREE.Mesh | null = null;
  /** A burning sun pillar's column, as its source (owned here) and as the spell reports it this frame. */
  private readonly pillar = pillarSource();
  private pillarLight: ShaftLight | null = null;
  private godRays: GodRayLook = ARENA_LOOKS[DEFAULT_ARENA].godRays;
  /** The arena's film grade: its LUT is kept across rebuilds and rewritten in place when the arena changes. */
  private filmGrade: GradeLut = ARENA_LOOKS[DEFAULT_ARENA].filmGrade;
  private lutTexture: THREE.Data3DTexture | null = null;
  private lutEffect: LUT3DEffect | null = null;
  private readonly gradeUniforms: GradeUniforms = {
    uTime: new THREE.Uniform(0), uVignette: new THREE.Uniform(1.05), uGrain: new THREE.Uniform(0.045),
    uLift: new THREE.Uniform(0.02), uStrength: new THREE.Uniform(1),
  };
  private graded = false;
  private preset: QualityPreset;
  private grade: ArenaLook["grade"] = ARENA_LOOKS[DEFAULT_ARENA].grade;
  private bloom: ArenaLook["bloom"] = ARENA_LOOKS[DEFAULT_ARENA].bloom;
  private cinematic = false;
  private focus = 11;
  /** Showcase clarity: grain, vignette and bloom pulled back so sculpts read. */
  private clarity = false;
  /** Stable authored title profile; never toggled by pointer activity. */
  private menuPresentation = false;
  private elapsed = 0;
  private readonly size = new THREE.Vector2();
  /** Set when a pass misbehaves on this GPU — from then on we render straight. */
  private direct = false;
  /** Reversible version of the above, driven by the safe-rendering setting. */
  private bypassed = false;
  /**
   * The match's cinematic moments (moments/, docs/play/MOMENTS.md): a pass after the output conversion, enabled only
   * while a moment shows. Without a composer (Low, safe rendering) a quad multiplied over the frame is all of it.
   */
  private momentPass: EffectPass | null = null;
  private readonly momentUniforms: MomentUniforms = momentUniforms();
  private momentShown = false;
  private momentOverlay: FullScreenQuad | null = null;
  private moment: MomentGrade = neutralGrade();

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
  ) {
    this.preset = "high";
  }

  get enabled(): boolean {
    return this.composer !== null;
  }

  setPreset(preset: QualityPreset): void {
    this.preset = preset;
    this.build();
  }

  private build(): void {
    this.dispose();
    const settings = QUALITY_SETTINGS[this.preset];
    if (this.direct || this.bypassed || !settings.postFx) return;

    // Half-float targets, as three's composer had: the scene's light is kept unclipped until the tone mapping.
    const composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    composer.addPass(new RenderPass(this.scene, this.camera));

    // The occlusion multiplies onto the scene's light (pmndrs SSAO, from one normal buffer drawn for it).
    let normals: NormalPass | null = null;
    const occlusion = (): Effect[] => {
      if (!settings.ssao) return [];
      if (!normals) { normals = new NormalPass(this.scene, this.camera); composer.addPass(normals); }
      // No preset enables it today. Set to read like the former SSAOPass (kernel radius 0.35, distances 0.0015 to
      // 0.12) on the same frames: a faint occlusion in the creases, no luminance influence, no halo off the figures.
      return [new SSAOEffect(this.camera, normals.texture, {
        blendFunction: BlendFunction.MULTIPLY, samples: 16, rings: 7, radius: 0.015, intensity: 0.25, bias: 0.02, fade: 0.01,
        luminanceInfluence: 0, worldDistanceThreshold: 4, worldDistanceFalloff: 6, worldProximityThreshold: 0.4,
        worldProximityFalloff: 0.15, resolutionScale: 1, depthAwareUpsampling: true,
      })];
    };
    const glare = (): Effect[] => {
      if (!settings.bloom) return [];
      const effect = createGlare(this.bloom);
      this.glares.push(effect);
      return [effect];
    };
    // The shafts add light like the glare, before the grade: the arena's from its source when it has one, and a sun
    // pillar's, idle (no work, a black texture) until one burns.
    const shafts = (): Effect[] => {
      if (!settings.godRays) return [];
      const made: ShaftsEffect[] = [];
      if (this.raySource) made.push(new ShaftsEffect(this.camera, this.raySource, this.godRays, settings.godRays));
      const pillar = new ShaftsEffect(this.camera, this.pillar, this.godRays, settings.godRays);
      this.pillarShafts.add(pillar);
      made.push(pillar);
      this.shafts.push(...made);
      return made;
    };
    const grade = (): Effect[] => (settings.grade ? [new GradeEffect(this.gradeUniforms)] : []);
    this.graded = settings.grade;

    const look = [...occlusion(), ...glare(), ...shafts(), ...grade()];
    if (look.length) {
      this.lookPass = new EffectPass(this.camera, ...look);
      composer.addPass(this.lookPass);
    }
    if (settings.dof) {
      // Depth of field blurs the frame the glare has already been added to, and the grade comes after it: its own
      // route through the chain, enabled only for the cinematic shots, in place of the plain one.
      this.dof = new DepthOfFieldEffect(this.camera, { focusDistance: this.focus, focusRange: DOF.range, bokehScale: DOF.bokehScale });
      const lit = [...occlusion(), ...glare(), ...shafts()];
      if (lit.length) this.cinemaPasses.push(new EffectPass(this.camera, ...lit));
      this.cinemaPasses.push(new EffectPass(this.camera, this.dof, ...grade()));
      for (const pass of this.cinemaPasses) { pass.enabled = false; composer.addPass(pass); }
    }

    // The renderer's tone mapping and exposure, then the conversion for the screen: what OutputPass did, kept after the
    // grade and the antialiasing so neither writes display-referred values into a linear pass.
    const output: Effect[] = [];
    if (settings.smaa) output.push(smaaEffect());
    this.toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    output.push(this.toneMapping);
    this.syncToneMapping();
    // The arena's film grade, on the tone-mapped frame (LUT3DEffect reads it sRGB-encoded, as a .cube is made).
    if (settings.lut) {
      this.lutTexture ??= arenaLutTexture(this.filmGrade);
      // NORMAL, not the default SRC: SRC ignores the blend opacity, which the title screen sets to 0 (pushGrade).
      this.lutEffect = new LUT3DEffect(this.lutTexture, { blendFunction: BlendFunction.NORMAL });
      output.push(this.lutEffect);
    }
    this.outputPass = new EffectPass(this.camera, ...output);
    composer.addPass(this.outputPass);

    // ...except the moments' grade, which works on the frame as shown, and only while one shows.
    this.momentPass = new EffectPass(this.camera, new MomentEffect(this.momentUniforms));
    composer.addPass(this.momentPass);
    this.momentShown = false;
    this.momentPass.enabled = false;
    this.momentPass.renderToScreen = true;
    this.outputPass.renderToScreen = true;

    this.composer = composer;
    this.fitComposer();
    this.pushBloom();
    this.pushGrade();
    this.pushShafts();
    this.pushMoment();
    this.setCinematic(this.cinematic, this.focus);
  }

  /** The tone mapping follows the renderer's (ACES in the hall, AgX in a baked arena), as OutputPass read it each frame. */
  private syncToneMapping(): void {
    const effect = this.toneMapping;
    if (!effect) return;
    const mode = TONE_MAPPING[this.renderer.toneMapping];
    // NoToneMapping: OutputPass applied none (nor the exposure), so the effect passes the frame through.
    const skip = mode === undefined;
    if (!skip && effect.mode !== mode) effect.mode = mode;
    const blend = skip ? BlendFunction.DST : BlendFunction.SRC;
    if (effect.blendMode.blendFunction !== blend) effect.blendMode.blendFunction = blend;
  }

  /** This frame's moment grade (moments/MomentDirector.ts compose). */
  setMoment(grade: MomentGrade): void {
    this.moment = grade;
    this.pushMoment();
  }

  private pushMoment(): void {
    const shown = writeMomentUniforms(this.momentUniforms, this.moment);
    if (!this.momentPass || !this.outputPass || shown === this.momentShown) return;
    this.momentShown = shown;
    this.momentPass.enabled = shown;
    this.outputPass.renderToScreen = !shown;
  }

  /**
   * Arena themes carry their own grade: the dusk siege keeps the heavy vignette
   * and grain, daylight maps pull both right back so the sculpts stay crisp.
   */
  setGrade(grade: ArenaLook["grade"]): void {
    this.grade = grade;
    this.pushGrade();
  }

  /** The arena's film grade (ArenaLook.filmGrade; a baked arena's, or NEUTRAL_GRADE for none). */
  setFilmGrade(grade: GradeLut | null): void {
    this.filmGrade = grade ?? NEUTRAL_GRADE;
    if (this.lutTexture) setArenaLut(this.lutTexture, this.filmGrade);
  }

  /** The arena's light shafts (ArenaLook.godRays). */
  setGodRays(look: GodRayLook): void {
    this.godRays = look;
    this.pushShafts();
  }

  /**
   * The light the arena's shafts stream from (the hall's high windows, godRays.ts shaftSource), or null when the world
   * has none (a baked arena). The chain is rebuilt when a preset draws shafts.
   */
  setRaySource(source: THREE.Mesh | null): void {
    if (this.raySource === source) return;
    this.raySource = source;
    if (this.composer && QUALITY_SETTINGS[this.preset].godRays) this.build();
  }

  /** A burning sun pillar this frame (SpellStage.shaft), or null. */
  setShaft(light: ShaftLight | null): void {
    if (!this.pillarLight && !light) return;
    this.pillarLight = light;
    this.pushShafts();
  }

  private pushShafts(): void {
    if (!this.shafts.length) return;
    // The title screen keeps its own authored light; Showcase's clarity pulls the shafts back with the glare.
    const shown = !this.menuPresentation, gain = this.clarity ? 0.6 : 1, pillar = this.pillarLight;
    if (pillar && shown) placePillar(this.pillar, pillar);
    for (const effect of this.shafts) {
      if (this.pillarShafts.has(effect)) {
        effect.active = shown && !!pillar && pillar.intensity > 0.01;
        if (pillar) effect.setLook(this.godRays, gain * this.godRays.pillar * pillar.intensity, pillar.colour);
      } else {
        effect.active = shown;
        effect.setLook(this.godRays, gain);
      }
    }
  }

  /**
   * Daylight maps need a much higher bloom threshold: their tiles already sit
   * near white after tone mapping, so a dusk-tuned threshold makes the whole
   * board glow and washes the sculpts out.
   */
  setBloom(bloom: ArenaLook["bloom"]): void {
    this.bloom = bloom;
    this.pushBloom();
  }

  /**
   * Presentation mode for computer-vs-computer duels, where the viewer is only
   * ever watching: the film grain, the vignette and the bloom halo are pulled
   * right back so the twelve sculpts stay sharp instead of sitting behind a
   * layer of haze. Depth of field is never used here.
   */
  setClarity(active: boolean): void {
    if (this.clarity === active) return;
    this.clarity = active;
    this.pushGrade();
    this.pushBloom();
    this.pushShafts();
  }

  setMenuPresentation(active: boolean): void {
    if (this.menuPresentation === active) return;
    this.menuPresentation = active;
    if (active) this.setCinematic(false);
    this.pushGrade();
    this.pushBloom();
    this.pushShafts();
  }

  private pushBloom(): void {
    if (!this.glares.length) return;
    const bloom = this.bloom;
    const look = this.menuPresentation ? { strength: 0.18, radius: 0.42, threshold: 0.93 }
      : this.clarity ? { strength: bloom.strength * 0.62, radius: bloom.radius * 0.8, threshold: Math.min(0.98, bloom.threshold + 0.04) }
        : bloom;
    for (const glare of this.glares) setGlare(glare, look);
  }

  private pushGrade(): void {
    // The title screen's authored profile has no arena film grade.
    if (this.lutEffect) this.lutEffect.blendMode.opacity.value = this.menuPresentation ? 0 : 1;
    if (!this.graded) return;
    const uniforms = this.gradeUniforms;
    if (this.menuPresentation) {
      uniforms.uVignette.value = 0.28;
      uniforms.uGrain.value = 0.008;
      uniforms.uLift.value = 0.018;
      uniforms.uStrength.value = 0.48;
      return;
    }
    const grade = this.grade;
    const soften = this.clarity;
    uniforms.uVignette.value = soften ? grade.vignette * 0.5 : grade.vignette;
    uniforms.uGrain.value = soften ? grade.grain * 0.3 : grade.grain;
    uniforms.uLift.value = grade.lift;
    uniforms.uStrength.value = soften ? grade.strength * 0.82 : grade.strength;
  }

  /** Enables depth of field for the intro, promotion picker and checkmate dolly. */
  setCinematic(active: boolean, focus = 11): void {
    this.cinematic = active;
    this.focus = focus;
    if (!this.dof) return;
    this.dof.cocMaterial.focusDistance = focus;
    for (const pass of this.cinemaPasses) pass.enabled = active;
    if (this.lookPass) this.lookPass.enabled = !active;
  }

  get isCinematic(): boolean {
    return this.cinematic;
  }

  setSize(_width: number, _height: number): void {
    this.fitComposer();
  }

  /**
   * The renderer has just been given its size and pixel ratio (SceneEngine.handleResize): the composer takes that very
   * size, so it never resizes the canvas itself, and sizes its targets from the drawing buffer (the pixel ratio).
   */
  private fitComposer(): void {
    if (!this.composer) return;
    this.renderer.getSize(this.size);
    this.composer.setSize(this.size.x, this.size.y, false);
  }

  /**
   * Safe rendering: skip the composer entirely but stay able to come back, so
   * the player can try the cinematic pipeline again without a reload.
   */
  setBypassed(active: boolean): void {
    if (this.bypassed === active) return;
    this.bypassed = active;
    this.build();
  }

  get isBypassed(): boolean {
    return this.bypassed || this.direct;
  }

  /**
   * Permanently drops back to a plain forward render. Used when the composer
   * throws or produces an empty frame on the player's GPU.
   */
  forceDirect(reason: string): void {
    if (this.direct) return;
    this.direct = true;
    console.warn(`[postfx] disabling post-processing: ${reason}`);
    this.dispose();
  }

  render(delta: number): void {
    this.elapsed += delta;
    this.gradeUniforms.uTime.value = this.elapsed;
    if (this.composer) {
      try {
        this.syncToneMapping();
        this.composer.render(delta);
        return;
      } catch (error) {
        this.forceDirect(`composer error (${String(error)})`);
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.renderMomentOverlay();
  }

  /**
   * The Low preset's moment (and safe rendering's): nothing reads the frame back here, so one quad is multiplied over
   * it, darkening and closing the vignette while a moment shows (MOMENT_OVERLAY). Nothing is drawn otherwise.
   */
  private renderMomentOverlay(): void {
    const { dark, vignette } = overlayFor(this.moment);
    if (dark <= 0 && vignette <= 0) return;
    if (!this.momentOverlay) {
      this.momentOverlay = new FullScreenQuad(new THREE.ShaderMaterial({
        uniforms: { uDark: { value: 0 }, uVignette: { value: 0 } },
        vertexShader: MOMENT_OVERLAY.vertexShader, fragmentShader: MOMENT_OVERLAY.fragmentShader,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
        depthTest: false, depthWrite: false, transparent: true,
      }));
    }
    const material = this.momentOverlay.material as THREE.ShaderMaterial;
    material.uniforms.uDark.value = dark;
    material.uniforms.uVignette.value = vignette;
    const clear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    try { this.momentOverlay.render(this.renderer); } finally { this.renderer.autoClear = clear; }
  }

  dispose(): void {
    // The composer frees its own targets and every pass, and each pass its effects (their targets and materials).
    this.composer?.dispose();
    this.composer = null;
    this.glares = [];
    this.shafts = [];
    this.pillarShafts.clear();
    this.lutEffect = null;
    this.dof = null;
    this.lookPass = null;
    this.cinemaPasses = [];
    this.outputPass = null;
    this.toneMapping = null;
    this.momentPass = null;
    this.momentShown = false;
    this.graded = false;
  }

  /** Everything kept across rebuilds (the moments' overlay, the arena's LUT, the pillar's source), for good (the engine is going). */
  disposeMoments(): void {
    this.lutTexture?.dispose();
    this.lutTexture = null;
    this.pillar.geometry.dispose();
    (this.pillar.material as THREE.Material).dispose();
    (this.momentOverlay?.material as THREE.Material | undefined)?.dispose();
    this.momentOverlay?.dispose();
    this.momentOverlay = null;
  }
}
