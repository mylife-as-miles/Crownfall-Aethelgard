/**
 * The Quest shell and desktop match take turns rendering one live XR session.
 * A renderer unloads through its registered end handlers. Keep those handlers
 * separate from listeners that track the session itself, including the emulator.
 */
const rendererCleanup = Symbol.for("crownfall.xr.rendererCleanup");
type LeasedSession = XRSession & { [rendererCleanup]?: { release(): void; connectInputs(): void } };
type RendererEvent = "end" | "inputsourceschange";

/** Call before attaching a renderer so its end handlers can later run without broadcasting a session end. */
export function trackXRRenderer(session: LeasedSession, canvas?: HTMLCanvasElement): void {
  if (session[rendererCleanup]) throw new Error("The previous renderer still owns the XR session.");
  const canvasParent = canvas?.parentNode;
  const canvasNext = canvas?.nextSibling;
  const canvasZIndex = canvas?.style.zIndex;
  const add = session.addEventListener;
  const remove = session.removeEventListener;
  const addDescriptor = Object.getOwnPropertyDescriptor(session, "addEventListener");
  const removeDescriptor = Object.getOwnPropertyDescriptor(session, "removeEventListener");
  const handlers: { type: RendererEvent; listener: EventListenerOrEventListenerObject; capture: boolean; signal?: AbortSignal }[] = [];
  const captureOf = (options?: boolean | EventListenerOptions) => typeof options === "boolean" ? options : !!options?.capture;
  session.addEventListener = function (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
    if (!listener) return;
    add.call(session, type, listener, options);
    if (type !== "end" && type !== "inputsourceschange") return;
    const capture = captureOf(options);
    const signal = typeof options === "object" ? options.signal : undefined;
    if (signal?.aborted || handlers.some(entry => entry.type === type && entry.listener === listener && entry.capture === capture)) return;
    handlers.push({ type, listener, capture, signal });
  };
  session.removeEventListener = function (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
    if (!listener) return;
    remove.call(session, type, listener, options);
    if (type !== "end" && type !== "inputsourceschange") return;
    const capture = captureOf(options);
    const index = handlers.findIndex(entry => entry.type === type && entry.listener === listener && entry.capture === capture);
    if (index >= 0) handlers.splice(index, 1);
  };
  const deliver = (event: Event) => {
    Object.defineProperty(event, "target", { value: session });
    Object.defineProperty(event, "currentTarget", { value: session });
    for (const { type, listener, signal } of handlers.slice()) {
      if (event.type !== type || signal?.aborted) continue;
      if (typeof listener === "function") listener.call(session, event);
      else listener.handleEvent(event);
    }
  };
  const release = () => {
    delete session[rendererCleanup];
    if (addDescriptor) Object.defineProperty(session, "addEventListener", addDescriptor);
    else Reflect.deleteProperty(session, "addEventListener");
    if (removeDescriptor) Object.defineProperty(session, "removeEventListener", removeDescriptor);
    else Reflect.deleteProperty(session, "removeEventListener");

    for (const { type, listener, capture } of handlers) remove.call(session, type, listener, capture);
    try { deliver(new Event("end")); }
    finally {
      // The IWSDK emulator moves each active canvas into a presentation container. Return the outgoing canvas
      // before the incoming renderer adds its own, so the two cannot share the emulator's flex layout.
      if (canvas && canvasParent && canvasParent !== canvas.parentNode) {
        canvasParent.insertBefore(canvas, canvasNext?.parentNode === canvasParent ? canvasNext : null);
        canvas.style.zIndex = canvasZIndex ?? "";
      }
    }
  };
  const connectInputs = () => {
    const added = Array.from(session.inputSources);
    if (added.length === 0) return;
    const event = new Event("inputsourceschange");
    Object.defineProperties(event, { added: { value: added }, removed: { value: [] }, session: { value: session } });
    deliver(event);
  };
  session[rendererCleanup] = { release, connectInputs };
}

/** Detach only the active renderer. The session and its observers stay live. */
export function releaseXRSession(session: LeasedSession): void {
  const cleanup = session[rendererCleanup];
  if (!cleanup) throw new Error("The active XR renderer has no session lease.");
  cleanup.release();
}

/** Let an adopted renderer attach hands and controllers that joined before it started listening. */
export function connectExistingXRInputs(session: LeasedSession): void {
  session[rendererCleanup]?.connectInputs();
}
