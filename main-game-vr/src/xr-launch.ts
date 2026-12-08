import type { XROptions } from "@iwsdk/core";
import { connectExistingXRInputs, trackXRRenderer } from "../../shared/play/xr-session-lease";

/**
 * Starting and ending the headset session (Q-01). IWSDK's `launchXR()` and `exitXR()` return nothing and log a
 * refused or failed session themselves, so the menu reads the session state once the request has settled instead
 * of waiting for a throw that never comes.
 */
export interface XrSessionHost {
  /** [vr-mr] `options` override the world's XR defaults for this request (Mixed Reality: play/mixed-reality.ts). */
  launchXR(options?: Partial<XROptions>): void;
  readonly renderer?: { domElement: HTMLCanvasElement };
  readonly sessionRequestPending: boolean;
  readonly xrSession: { end(): Promise<void> } | undefined;
}

export type XrLaunchOutcome = 'started' | 'refused' | 'waiting';

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Asks for a session and resolves once the browser has answered: `started` with a session, `refused` without one
 * (permission denied, hand tracking unavailable, a throw), or `waiting` while the headset's own prompt is still
 * open after `patienceMs` (a player may take a while to answer it; that is not a failure).
 */
export async function launchXrSession(host: XrSessionHost, options: { patienceMs?: number; poll?: (ms: number) => Promise<void>; xr?: Partial<XROptions> } = {}): Promise<XrLaunchOutcome> {
  const { patienceMs = 120_000, poll = pause, xr: launch } = options;
  const xr = typeof navigator === "undefined" ? undefined : navigator.xr;
  const request = xr?.requestSession;
  const leaseRequest: XRSystem["requestSession"] = (mode, init) => request!.call(xr, mode, init).then(session => {
    trackXRRenderer(session, host.renderer?.domElement);
    return session;
  });
  if (xr && request) xr.requestSession = leaseRequest;
  try {
    try { if (launch) host.launchXR(launch); else host.launchXR(); }
    catch (error) { console.error('[XR] The session could not be requested.', error); return 'refused'; }
    for (let waited = 0; host.sessionRequestPending && waited < patienceMs; waited += 50) await poll(50);
    if (host.xrSession) return 'started';
    return host.sessionRequestPending ? 'waiting' : 'refused';
  } finally {
    if (xr && request && xr.requestSession === leaseRequest) xr.requestSession = request;
  }
}

/** Ends the session and waits for it to be over; resolves at once when there is none. */
export async function endXrSession(host: XrSessionHost): Promise<void> {
  await host.xrSession?.end();
}

/**
 * Takes back a live session another renderer in this page let go of (shared/play/xr-session-lease.ts). IWSDK adopts
 * whatever its launchXR() request returns, so the request answers with this session for that one call.
 */
export async function adoptXrSession(host: XrSessionHost, session: XRSession): Promise<XrLaunchOutcome> {
  const xr = navigator.xr;
  if (!xr) return 'refused';
  const request = xr.requestSession;
  xr.requestSession = () => Promise.resolve(session);
  try {
    const outcome = await launchXrSession(host);
    if (outcome === 'started') connectExistingXRInputs(session);
    return outcome;
  }
  finally { xr.requestSession = request; }
}
