/**
 * The desktop's own HTML in a headset during a match: the match HUD, its dialogs, the promotion picker, the pause menu,
 * the result and the subtitles, drawn by the browser into a picture (shared/play/dom-panel-image.ts) and shown on a
 * panel in VR. A ray or pinch on the panel clicks the real element under it, so every button keeps its React handler.
 */
import * as THREE from "three";
import { createDomPanelImage } from "../../../shared/play/dom-panel-image";
import { XR_HUD_LAYER, type XrPanel } from "../../../web/src/scene/xrHud";

export interface DomVrPanelOptions {
  /** Width of the panel in the viewer's own metres. */
  width: number;
  position: THREE.Vector3Tuple;
  /** Euler angles, "YXZ" order. */
  rotation: THREE.Vector3Tuple;
  /** Let the original opening handle a press outside a control. */
  allowSurfacePress?: boolean;
  /** Include only these parts of the stage in the HUD texture. */
  content?: string;
}

/** Shows `element` (as the desktop lays it out on the page) on a panel in the headset, and clicks through to it. */
export function createDomVrPanel(element: HTMLElement, options: DomVrPanelOptions): XrPanel & { dispose(): void } {
  let texture: THREE.CanvasTexture | null = null;
  const image = createDomPanelImage(element, {
    controlsOnly: !options.allowSurfacePress,
    content: options.content,
    drawn() {
      if (!texture) return;
      if (pixelWidth !== image.canvas.width || pixelHeight !== image.canvas.height) {
        pixelWidth = image.canvas.width; pixelHeight = image.canvas.height;
        texture.dispose();
      }
      mesh.scale.y = image.aspect;
      texture.needsUpdate = true;
    },
  });
  let pixelWidth = image.canvas.width, pixelHeight = image.canvas.height;
  texture = new THREE.CanvasTexture(image.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(options.width, options.width), material);
  mesh.scale.y = image.aspect;
  mesh.name = "Desktop HUD in VR";
  mesh.layers.set(XR_HUD_LAYER);
  mesh.renderOrder = 10;
  const object = new THREE.Group();
  object.add(mesh);
  object.position.set(...options.position);
  object.rotation.set(...options.rotation, "YXZ");

  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(XR_HUD_LAYER);
  /** Where a ray lands on the panel, or null. */
  const uvAt = (ray: THREE.Ray): THREE.Vector2 | null => {
    raycaster.ray.copy(ray);
    object.updateWorldMatrix(true, true);
    return raycaster.intersectObject(mesh, false)[0]?.uv ?? null;
  };

  return {
    object,
    contains(ray: THREE.Ray): boolean { const uv = uvAt(ray); return !!uv && image.reaches(uv); },
    select(ray: THREE.Ray): boolean { const uv = uvAt(ray); return !!uv && image.press(uv); },
    dispose(): void { image.dispose(); object.removeFromParent(); mesh.geometry.dispose(); material.dispose(); texture?.dispose(); },
  };
}
