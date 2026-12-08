/**
 * The desktop's own HTML as a picture for a headset panel, and presses on that picture passed back to its real buttons.
 * Quest Browser cannot show a page's HTML inside an immersive VR session (DOM Overlay is only offered to phone AR), so
 * a part of the page is drawn by the browser itself into an image (an SVG foreignObject carrying the live markup and
 * the page's own stylesheets, fonts and pictures inlined). Nothing is redrawn by hand: the panel shows the desktop
 * design as the browser renders it, redrawn when the markup changes, at most a few times a second.
 *
 * Each app puts the canvas on its own panel: the desktop match (main game/src/play/dom-vr-panel.ts) and the Quest menu
 * (main-game-vr/src/play/desktop-screen-panel.ts). No three.js here, so both renderers can use it.
 */

const XHTML = "http://www.w3.org/1999/xhtml";
/** Pixels per CSS pixel in the panel's image: sharp enough to read in a headset without a huge texture. */
const SCALE = 1.5;
/** At most this many redraws a second. */
const MAX_RATE = 8;

const dataUrls = new Map<string, Promise<string>>();
/** A resource as a data URL (fonts, pictures), fetched once. */
function inline(url: string): Promise<string> {
  let cached = dataUrls.get(url);
  if (!cached) {
    cached = fetch(url).then(response => response.blob()).then(blob => new Promise<string>((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob);
    })).catch(() => url);
    dataUrls.set(url, cached);
  }
  return cached;
}

const URL_PATTERN = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

/** What the element itself draws with: the font families of its text and the pictures its elements (and their ::before
 * and ::after) show. Only these are carried into the image; the rest of the app's art would make every drawing enormous. */
function usedResources(elements: Iterable<Element>): { families: Set<string>; images: Set<string> } {
  const families = new Set<string>(), images = new Set<string>();
  const take = (style: CSSStyleDeclaration) => {
    for (const family of style.fontFamily.split(",")) families.add(family.trim().replace(/^["']|["']$/g, "").toLowerCase());
    for (const value of [style.backgroundImage, style.maskImage, style.getPropertyValue("-webkit-mask-image"), style.listStyleImage, style.borderImageSource])
      for (const match of (value || "").matchAll(URL_PATTERN)) images.add(new URL(match[2], document.baseURI).href);
  };
  for (const node of elements) {
    take(getComputedStyle(node)); take(getComputedStyle(node, "::before")); take(getComputedStyle(node, "::after"));
  }
  return { families, images };
}

/** A rule's url(...)s: inlined when the element uses the resource, emptied otherwise (so nothing external is left). */
async function inlineUrls(css: string, base: string, keep: (url: string) => boolean): Promise<string> {
  let out = css;
  for (const match of [...css.matchAll(URL_PATTERN)]) {
    const raw = match[2];
    if (raw.startsWith("data:") || raw.startsWith("#")) continue;
    const url = new URL(raw, base).href;
    out = out.split(match[0]).join(keep(url) ? `url("${await inline(url)}")` : "none");
  }
  return out;
}

/**
 * The page's stylesheets as one text, with :root, html and body re-aimed at the panel's root (inside the image there is
 * no html element). Only the fonts and pictures in use are inlined (usedResources). Read again when the page's
 * stylesheets or the pictures in use change (a screen loaded later brings its own).
 */
let pageCss: { key: string; css: Promise<string> } | null = null;
function stylesheet(elements: Iterable<Element>): Promise<string> {
  const used = usedResources(elements);
  const key = `${document.styleSheets.length}|${[...used.families].sort().join(",")}|${[...used.images].sort().join(",")}`;
  if (pageCss?.key === key) return pageCss.css;
  const css = (async () => {
    const parts: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; } catch { continue; }
      const base = sheet.href ?? document.baseURI;
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSFontFaceRule) {
          const family = rule.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "").toLowerCase();
          if (used.families.has(family)) parts.push(await inlineUrls(rule.cssText, base, () => true));
          continue;
        }
        parts.push(await inlineUrls(rule.cssText, base, url => used.images.has(url)));
      }
    }
    return parts.join("\n").replace(/:root\b/g, ".dom-vr-root").replace(/(^|[\s,{}])(html|body)(?=[\s,.:{[>#])/g, "$1.dom-vr-$2");
  })();
  pageCss = { key, css };
  return css;
}

/** The element's ancestors rebuilt around the copy (same tags, classes and data attributes), so selectors still match. */
function withAncestors(element: HTMLElement, copy: Element): Element {
  let inner: Element = copy;
  for (let node = element.parentElement; node && node !== document.documentElement; node = node.parentElement) {
    const tag = node === document.body ? "div" : node.tagName.toLowerCase();
    const wrapper = document.createElementNS(XHTML, tag);
    for (const attribute of Array.from(node.attributes)) {
      if (/^(class|id|dir|lang|role|style|data-.*)$/.test(attribute.name)) wrapper.setAttribute(attribute.name, attribute.value);
    }
    if (node === document.body) wrapper.classList.add("dom-vr-body");
    // The page behind the element stays out of the picture: only the element's own boxes show.
    wrapper.setAttribute("style", (wrapper.getAttribute("style") ?? "") + ";position:absolute;inset:0;margin:0;background:transparent !important;box-shadow:none !important;");
    wrapper.appendChild(inner); inner = wrapper;
  }
  return inner;
}

/** Copy the painted subtrees and keep the boxes/containers their CSS layout depends on. */
function project(element: HTMLElement, content: readonly HTMLElement[]) {
  const included = new Set<Element>(content);
  const ancestors = new Set<Element>();
  for (const source of content) {
    for (let node = source.parentElement; node && node !== element; node = node.parentElement) ancestors.add(node);
  }
  const painted = new Map<Element, Element>();
  const clone = (source: Element): Element => {
    if (included.has(source)) {
      const copy = source.cloneNode(true) as Element;
      painted.set(source, copy);
      const originals = source.querySelectorAll("*"), copies = copy.querySelectorAll("*");
      originals.forEach((node, index) => painted.set(node, copies[index]));
      return copy;
    }
    const copy = source.cloneNode(false) as HTMLElement;
    // A preserved container still lays out the desktop HUD, but the 3D canvas and its backdrop are drawn separately.
    copy.style.setProperty("background", "transparent", "important");
    for (const child of source.children) if (included.has(child) || ancestors.has(child)) copy.appendChild(clone(child));
    return copy;
  };
  return { copy: clone(element) as HTMLElement, painted };
}

/** Sample the actual desktop motion into this render. An image document cannot keep a live CSS timeline. */
function sampleMotion(content: readonly HTMLElement[], painted: Map<Element, Element>) {
  const rules: string[] = [];
  let moving = false;
  for (const root of content) {
    for (const animation of root.getAnimations({ subtree: true })) {
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect) || !(effect.target instanceof Element)) continue;
      const copy = painted.get(effect.target);
      if (!copy) continue;
      moving ||= animation.playState === "running";
      const pseudo = effect.pseudoElement ?? "";
      const computed = getComputedStyle(effect.target, pseudo || null);
      const properties = new Set(effect.getKeyframes().flatMap(keyframe => Object.keys(keyframe)));
      // Only copy animated properties, leaving the layout and responsive rules in the desktop stylesheet.
      const style = document.createElement("span").style;
      for (const key of properties) {
        if (key === "offset" || key === "computedOffset" || key === "easing" || key === "composite") continue;
        const property = key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
        const value = computed.getPropertyValue(property);
        if (value) style.setProperty(property, value, "important");
      }
      if (!style.length) continue;
      const id = copy.getAttribute("data-dom-vr-motion") ?? String(rules.length);
      copy.setAttribute("data-dom-vr-motion", id);
      rules.push(`[data-dom-vr-motion="${id}"]${pseudo}{${style.cssText}}`);
    }
  }
  return { css: rules.join("\n"), moving };
}

async function rasterize(element: HTMLElement, content: readonly HTMLElement[], bounds: DOMRect, canvas: HTMLCanvasElement, options: DomPanelImageOptions, isCurrent: () => boolean): Promise<boolean> {
  const { width, height, left, top } = bounds;
  const { copy, painted } = project(element, content);
  const motion = sampleMotion(content, painted);
  const css = stylesheet(painted.keys());
  // Pictures travel inside the image.
  const resources: Promise<void>[] = [];
  let dialog: HTMLDialogElement | null = null, dialogCopy: HTMLElement | null = null;
  for (const [source, node] of painted) {
    if (source instanceof HTMLCanvasElement && source.hasAttribute("data-dom-vr-canvas")) {
      const picture = document.createElement("img");
      picture.className = source.className;
      picture.style.cssText = source.style.cssText;
      picture.src = source.toDataURL("image/webp", .9);
      node.replaceWith(picture);
      motion.moving ||= !source.closest("[data-stage-resting]");
    }
    if (source instanceof HTMLImageElement && (source.currentSrc || source.src)) {
      node.removeAttribute("srcset");
      resources.push(inline(source.currentSrc || source.src).then(url => { node.setAttribute("src", url); }));
    }
    if (source instanceof HTMLInputElement) {
      node.setAttribute("value", source.value);
      node.toggleAttribute("checked", source.checked);
    }
    if (source instanceof HTMLSelectElement) {
      Array.from(node.querySelectorAll("option")).forEach((option, index) => option.toggleAttribute("selected", source.options[index].selected));
    }
    if (source.scrollTop || source.scrollLeft) {
      for (const child of node.children) if (child instanceof HTMLElement || child instanceof SVGElement) {
        child.style.translate = `${-source.scrollLeft}px ${-source.scrollTop}px`;
      }
    }
    if (source instanceof HTMLDialogElement && source.matches(":modal")) {
      dialog = source;
      dialogCopy = node as HTMLElement;
    }
    const style = node.getAttribute("style");
    if (style?.includes("url(")) resources.push(inlineUrls(style, document.baseURI, () => true).then(value => { node.setAttribute("style", value); }));
  }
  // A canvas inside would come out blank: drop it rather than show a hole.
  for (const c of Array.from(copy.querySelectorAll("canvas"))) c.remove();
  // The headset draws the original HTML video separately, behind its desktop controls.
  if (element.matches(".credits-film")) for (const video of copy.querySelectorAll("video")) video.remove();
  const root = document.createElementNS(XHTML, "div");
  root.setAttribute("class", `dom-vr-root dom-vr-html ${document.documentElement.className}`);
  const viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
  root.setAttribute("style", `position:relative;width:${viewportWidth}px;height:${viewportHeight}px;overflow:hidden;${options.opaque ? "" : "background:transparent!important;"}`);
  const stage = document.createElementNS(XHTML, "div");
  stage.setAttribute("style", `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;isolation:isolate;`);
  if (!options.opaque) copy.style.setProperty("background", "transparent", "important");
  copy.style.setProperty("width", `${width}px`, "important");
  copy.style.setProperty("height", `${height}px`, "important");
  stage.appendChild(withAncestors(element, copy));
  root.appendChild(stage);
  if (dialog && dialogCopy) {
    // Native dialogs occupy the browser's top layer. Recreate that stacking order and the measured box in the image.
    const rect = dialog.getBoundingClientRect();
    const modal = document.createElementNS(XHTML, "div");
    modal.setAttribute("style", `position:absolute;inset:0;z-index:2147483647;background:${getComputedStyle(dialog, "::backdrop").backgroundColor};`);
    dialogCopy.style.cssText += `;position:absolute!important;inset:auto!important;left:${rect.left - left}px!important;top:${rect.top - top}px!important;margin:0!important;width:${rect.width}px!important;max-width:none!important;`;
    modal.appendChild(withAncestors(dialog, dialogCopy));
    stage.appendChild(modal);
  }
  await Promise.all(resources);
  if (!isCurrent()) return false;
  const style = document.createElementNS(XHTML, "style");
  style.textContent = await css + "\n*,*::before,*::after{animation:none!important;transition:none!important;}\n" + motion.css;
  const markup = new XMLSerializer().serializeToString(root);
  const styleText = new XMLSerializer().serializeToString(style);
  // The image's own size is the page's (vw and vh inside it then match the page); drawImage scales the vector drawing
  // up to the canvas, so it stays sharp.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${viewportWidth}" height="${viewportHeight}" viewBox="0 0 ${viewportWidth} ${viewportHeight}"><foreignObject x="0" y="0" width="${viewportWidth}" height="${viewportHeight}"><div xmlns="${XHTML}">${styleText}${markup}</div></foreignObject></svg>`;
  // An inline data image: a blob URL taints the canvas in Chromium, and so would any external reference left inside, so
  // every url() is inlined above and any other http(s) reference is dropped here.
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace(/(href|src)="https?:[^"]*"/g, '$1=""'));
  await image.decode();
  if (!isCurrent()) return false;
  const pixelWidth = Math.max(1, Math.round(width * SCALE)), pixelHeight = Math.max(1, Math.round(height * SCALE));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d")!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, left, top, width, height, 0, 0, canvas.width, canvas.height);
  return motion.moving;
}

export interface DomPanelImage {
  /** The picture, redrawn as the element changes. */
  readonly canvas: HTMLCanvasElement;
  /** Height over width of the element (and of the picture). */
  readonly aspect: number;
  /** Whether a press at `uv` (0..1 across, 0..1 up from the bottom) would reach one of the element's controls. */
  reaches(uv: { x: number; y: number }): boolean;
  /** Presses the element's control at `uv` (or what lies there) with the events a pointer gives; false when nothing does. */
  press(uv: { x: number; y: number }): boolean;
  scrollTarget(uv: { x: number; y: number }): HTMLElement | null;
  setActive(active: boolean): void;
  dispose(): void;
}

export interface DomPanelImageOptions {
  /** Called after each redraw (a texture then needs updating). */
  drawn(): void;
  /**
   * True draws the element as it is, its own background included (a whole screen); false (the default) leaves the page
   * behind it out, its ancestors transparent (a HUD over the 3D scene).
   */
  opaque?: boolean;
  /** Limit hit testing to enabled controls. */
  controlsOnly?: boolean;
  /** Project these descendants with their original layout, leaving the rest of the stage out. */
  content?: string;
}

/** The controls a press can reach. */
const CONTROLS = "button, a[href], [role='button'], [role='radio'], [role='option'], [role='tab'], input, select, label";

/** Draws `element` (as the page lays it out) into a canvas and passes presses on the picture to its real controls. */
export function createDomPanelImage(element: HTMLElement, options: DomPanelImageOptions): DomPanelImage {
  const content = () => options.content ? Array.from(element.querySelectorAll<HTMLElement>(options.content)) : [element];
  let bounds = element.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bounds.width * SCALE));
  canvas.height = Math.max(1, Math.round(bounds.height * SCALE));

  // One draw and one queued wake at most. Hidden panels have no paint or texture upload work.
  let drawing = false, pending = true, active = true, disposed = false, revision = 0;
  let last = -Infinity, paintTime = 0, timer = 0;
  const invalidate = () => {
    pending = true;
    if (!active || disposed || drawing || timer) return;
    // On a slow device let the game render between expensive image decodes.
    const interval = Math.max(1000 / MAX_RATE, Math.min(333, paintTime * 2));
    timer = window.setTimeout(() => { timer = 0; void draw(); }, Math.max(0, interval - (performance.now() - last)));
  };
  const draw = async () => {
    if (disposed || !active || drawing || !pending) return;
    const next = element.getBoundingClientRect();
    if (next.width < 1 || next.height < 1) return;
    drawing = true; pending = false; last = performance.now();
    const version = revision;
    const current = () => !disposed && active && version === revision;
    try {
      const animating = await rasterize(element, content(), next, canvas, options, current);
      if (current()) {
        bounds = next;
        options.drawn();
        pending ||= animating;
      }
    }
    catch (error) { console.warn("[vr] the page could not be drawn for the headset", error); }
    finally {
      paintTime = performance.now() - last;
      drawing = false;
      if (pending) invalidate();
    }
  };
  const observer = new MutationObserver(invalidate);
  observer.observe(element, { subtree: true, childList: true, attributes: true, characterData: true });
  const resize = new ResizeObserver(invalidate);
  resize.observe(element);
  for (const event of ["scroll", "input", "focusin", "focusout", "animationstart", "transitionrun"]) element.addEventListener(event, invalidate, true);
  window.addEventListener("resize", invalidate);
  invalidate();

  /** Map the visible texture back to its current desktop position, even with a letterboxed stage. */
  const pagePoint = (uv: { x: number; y: number }) => {
    const box = element.getBoundingClientRect();
    return { x: box.left + uv.x * box.width, y: box.top + (1 - uv.y) * box.height };
  };
  const hit = (point: { x: number; y: number }): { control: HTMLElement | null; modal: boolean } => {
    const modal = element.querySelector<HTMLElement>("dialog:modal");
    const sources = modal ? [modal] : content();
    const includes = (node: Element) => sources.some(source => source.contains(node));
    let surface: HTMLElement | null = null;
    // The actual stacked boxes matter for scroll clips, dialogs, and popovers above other buttons.
    for (const node of document.elementsFromPoint(point.x, point.y)) {
      if (!includes(node) || node.closest("[inert], :disabled, [aria-disabled='true']")) continue;
      const control = node.closest<HTMLElement>(CONTROLS);
      if (control && includes(control)) return { control, modal: !!modal };
      if (!surface && node instanceof HTMLElement) surface = node;
    }
    return { control: options.controlsOnly ? null : surface, modal: !!modal };
  };

  return {
    canvas,
    get aspect() { return bounds.width < 1 || bounds.height < 1 ? 9 / 16 : bounds.height / bounds.width; },
    reaches(uv): boolean {
      if (!active) return false;
      const { control, modal } = hit(pagePoint(uv));
      return !!control || modal;
    },
    scrollTarget(uv) {
      if (!active) return null;
      const { x, y } = pagePoint(uv);
      const modal = element.querySelector("dialog:modal");
      for (const node of document.elementsFromPoint(x, y)) {
        if (!element.contains(node) || modal && !modal.contains(node)) continue;
        if (node.closest("input, select")) return null;
        for (let parent: Element | null = node; parent && element.contains(parent); parent = parent.parentElement) {
          if (parent instanceof HTMLElement && parent.scrollHeight > parent.clientHeight + 1
            && /^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)) return parent;
        }
      }
      return null;
    },
    press(uv): boolean {
      if (!active) return false;
      const point = pagePoint(uv);
      const { control, modal } = hit(point);
      if (!control) return modal;
      // The real element's own events, in the order a pointer gives them.
      const init = { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, view: window };
      control.dispatchEvent(new PointerEvent("pointerdown", init)); control.dispatchEvent(new MouseEvent("mousedown", init));
      if (control instanceof HTMLInputElement && control.type === "range") {
        const box = control.getBoundingClientRect();
        const min = Number(control.min || 0), max = Number(control.max || 100);
        const fraction = Math.min(1, Math.max(0, (point.x - box.left) / box.width));
        const value = min + (max - min) * (getComputedStyle(control).direction === "rtl" ? 1 - fraction : fraction);
        // Use the native setter, including native step rounding. React listens to the real input event.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(control, String(value));
        control.dispatchEvent(new Event("input", { bubbles: true }));
      }
      control.dispatchEvent(new PointerEvent("pointerup", init)); control.dispatchEvent(new MouseEvent("mouseup", init));
      control.click();
      return true;
    },
    setActive(value): void {
      if (active === value || disposed) return;
      active = value;
      revision++;
      if (active) invalidate();
      else if (timer) { window.clearTimeout(timer); timer = 0; }
    },
    dispose(): void {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      observer.disconnect();
      resize.disconnect();
      for (const event of ["scroll", "input", "focusin", "focusout", "animationstart", "transitionrun"]) element.removeEventListener(event, invalidate, true);
      window.removeEventListener("resize", invalidate);
    },
  };
}
