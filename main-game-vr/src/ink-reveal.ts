import { Mesh, Object3D, PlaneGeometry, ShaderMaterial, TextureLoader } from '@iwsdk/core';
import { INK_REVEAL, inkSpread } from '../../shared/menu/ink-transition';

/** A stationary panel reveal: no camera motion and no interactive/raycast surface. */
export class QuestInkReveal {
  private time = 1;
  private texture = new TextureLoader().load(`${import.meta.env.BASE_URL}${INK_REVEAL.mask}`);
  private material = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { ink: { value: this.texture }, spread: { value: 0 } },
    vertexShader: 'varying vec2 uvInk; void main(){ uvInk=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D ink; uniform float spread; varying vec2 uvInk;
      void main(){ vec2 p=(uvInk-.5)/max(.0001,spread)+.5;
      float inside=step(0.,p.x)*step(0.,p.y)*step(p.x,1.)*step(p.y,1.);
      float reveal=inside*texture2D(ink,clamp(p,0.,1.)).a;
      gl_FragColor=vec4(0.018,0.014,0.01,1.-reveal); }`,
  });
  private geometry = new PlaneGeometry(1.28, .72);
  private mesh = new Mesh(this.geometry, this.material);
  constructor(parent: Object3D) {
    this.mesh.name = 'Story ink reveal'; this.mesh.position.z = .04;
    this.mesh.renderOrder = 30000; this.mesh.frustumCulled = false; this.mesh.visible = false;
    parent.add(this.mesh);
  }
  start() { this.time = 0; this.material.uniforms.spread.value = 0; this.mesh.visible = true; }
  cancel() { this.mesh.visible = false; this.time = 1; }
  update(delta: number) {
    if (!this.mesh.visible) return;
    this.time = Math.min(1, this.time + delta * 1000 / INK_REVEAL.durationMs);
    // A monotonic ease-out keeps the reveal comfortable in a stationary panel.
    this.material.uniforms.spread.value = inkSpread(this.time);
    if (this.time === 1) this.cancel();
  }
  dispose() { this.mesh.removeFromParent(); this.geometry.dispose(); this.material.dispose(); this.texture.dispose(); }
}
