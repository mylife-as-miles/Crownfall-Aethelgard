/**
 * A desktop screen in place of the menu panel: the desktop app's own Play route (its kingdom reveal, match setup and
 * loading screen), embedded in this page (embedded-original-play.ts), drawn by the browser into a picture
 * (shared/play/dom-panel-image.ts) and shown where the menu panel stands. A ray, pinch or finger press on it presses the
 * real desktop control under it, so every choice keeps the desktop's own handler. Nothing is redrawn by hand.
 */
import {
  CanvasTexture, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, PokeInteractable, Quaternion, RayInteractable,
  SRGBColorSpace, Vector2, Vector3, VideoTexture, type Entity, type World,
} from '@iwsdk/core';
import { createDomPanelImage, type DomPanelImage } from '../../../shared/play/dom-panel-image';

export interface DesktopScreenPanel {
  readonly showingFilm: boolean;
  /** Shows or hides the screen (a hidden screen takes no presses). */
  setShown(shown: boolean): void;
  /** Puts the screen where `menu` stands, as wide as `width` (metres, in the menu's own scale). */
  place(menu: Object3D, width: number): void;
  dispose(): void;
}

interface PanelPointerEvent { uv?: Vector2; point?: Vector3 }

/** Shows `element` (as the page lays it out) on a panel in the room, pressable by ray, pinch or finger. */
export function createDesktopScreenPanel(world: World, element: HTMLElement, onFilmChanged: () => void): DesktopScreenPanel {
  const material = new MeshBasicMaterial({ toneMapped: false });
  let shown = true, widthInWorld = 1;
  const makeSource = (source: HTMLElement, opaque: boolean) => {
    const image: DomPanelImage = createDomPanelImage(source, {
      opaque, drawn() {
        if (pixelWidth !== image.canvas.width || pixelHeight !== image.canvas.height) {
          pixelWidth = image.canvas.width; pixelHeight = image.canvas.height;
          texture.dispose();
        }
        mesh.scale.y = widthInWorld * image.aspect;
        fitPicture();
        texture.needsUpdate = true;
      },
    });
    let pixelWidth = image.canvas.width, pixelHeight = image.canvas.height;
    image.setActive(shown);
    const texture = new CanvasTexture(image.canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    material.map = texture;
    material.transparent = !opaque;
    material.needsUpdate = true;
    return { image, texture };
  };
  let { image, texture } = makeSource(element, true);
  const geometry = new PlaneGeometry(1, 1);
  const mesh = new Mesh(geometry, material);
  mesh.scale.y = image.aspect;
  mesh.name = 'Desktop Play screen';
  const entity: Entity = world.createTransformEntity(mesh);
  entity.addComponent(RayInteractable).addComponent(PokeInteractable);

  const black = new Mesh(geometry, new MeshBasicMaterial({ color: 0x000000, toneMapped: false }));
  const picture = new Mesh(geometry, new MeshBasicMaterial({ toneMapped: false }));
  black.position.z = -.004;
  picture.position.z = -.002;
  black.visible = picture.visible = false;
  mesh.add(black, picture);
  let video: HTMLVideoElement | null = null;
  let videoTexture: VideoTexture | null = null;
  const fitPicture = () => {
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const aspect = video.videoHeight / video.videoWidth;
    picture.scale.set(Math.min(1, image.aspect / aspect), Math.min(1, aspect / image.aspect), 1);
  };
  const syncFilm = () => {
    const film = element.querySelector<HTMLElement>(".credits-film[data-opening-film], .credits-film[data-credits-film]");
    const next = film?.querySelector("video") ?? null;
    if (next === video) return;
    video?.removeEventListener("loadedmetadata", fitPicture);
    videoTexture?.dispose();
    video = next;
    videoTexture = video ? new VideoTexture(video) : null;
    if (videoTexture) videoTexture.colorSpace = SRGBColorSpace;
    picture.material.map = videoTexture;
    picture.material.needsUpdate = true;
    black.visible = picture.visible = !!video;
    image.dispose();
    texture.dispose();
    ({ image, texture } = makeSource(film ?? element, !video));
    video?.addEventListener("loadedmetadata", fitPicture);
    fitPicture();
    onFilmChanged();
  };
  const observer = new MutationObserver(syncFilm);
  observer.observe(element, { subtree: true, childList: true });
  syncFilm();

  const local = new Vector3();
  const localUv = new Vector2();
  const uvAt = (event: PanelPointerEvent): Vector2 | null => {
    let uv = event.uv;
    if (!uv && event.point) {
      mesh.updateWorldMatrix(true, false);
      mesh.worldToLocal(local.copy(event.point));
      uv = localUv.set(local.x + 0.5, local.y + 0.5);
    }
    return uv ?? null;
  };
  let drag: { target: HTMLElement; y: number; top: number } | null = null;
  let scrolled = false;
  const onDown = (event: PanelPointerEvent) => {
    scrolled = false;
    const uv = uvAt(event), target = uv && image.scrollTarget(uv);
    drag = uv && target ? { target, y: uv.y, top: target.scrollTop } : null;
  };
  const onMove = (event: PanelPointerEvent) => {
    if (!drag) return;
    const uv = uvAt(event);
    if (!uv) return;
    const shift = (uv.y - drag.y) * image.canvas.height / 1.5;
    if (!scrolled && Math.abs(shift) < 8) return;
    scrolled = true;
    drag.target.scrollTop = drag.top + shift;
  };
  const onUp = () => { drag = null; };
  const onClick = (event: PanelPointerEvent) => {
    const uv = uvAt(event);
    if (!scrolled && uv) image.press(uv);
    scrolled = false;
  };
  mesh.addEventListener('pointerdown' as never, onDown as never);
  mesh.addEventListener('pointermove' as never, onMove as never);
  mesh.addEventListener('pointerup' as never, onUp as never);
  mesh.addEventListener('pointercancel' as never, onUp as never);
  mesh.addEventListener('click' as never, onClick as never);

  const position = new Vector3(), quaternion = new Quaternion(), scale = new Vector3();
  return {
    get showingFilm() { return video !== null; },
    setShown(next: boolean): void {
      if (shown === next) return;
      shown = next; mesh.visible = next;
      drag = null; scrolled = false;
      image.setActive(next);
      if (next) entity.addComponent(RayInteractable).addComponent(PokeInteractable);
      else entity.removeComponent(RayInteractable).removeComponent(PokeInteractable);
    },
    place(menu: Object3D, width: number): void {
      menu.updateWorldMatrix(true, false);
      menu.matrixWorld.decompose(position, quaternion, scale);
      mesh.position.copy(position);
      mesh.quaternion.copy(quaternion);
      widthInWorld = width * scale.x;
      mesh.scale.set(widthInWorld, widthInWorld * image.aspect, widthInWorld);
    },
    dispose(): void {
      mesh.removeEventListener('pointerdown' as never, onDown as never);
      mesh.removeEventListener('pointermove' as never, onMove as never);
      mesh.removeEventListener('pointerup' as never, onUp as never);
      mesh.removeEventListener('pointercancel' as never, onUp as never);
      mesh.removeEventListener('click' as never, onClick as never);
      observer.disconnect();
      video?.removeEventListener("loadedmetadata", fitPicture);
      videoTexture?.dispose();
      image.dispose();
      entity.dispose();
      geometry.dispose(); material.dispose(); texture.dispose();
      black.material.dispose(); picture.material.dispose();
    },
  };
}
