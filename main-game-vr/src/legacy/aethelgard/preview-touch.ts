// Pure near-interaction placement. The reading panel keeps global Menu Distance
// and height; the small modal tray stays in arm's reach, like Legacy's dock.
import { EALDHOLT_TOUCH } from './preview-contract';

export function placeEaldholtTouchTray(comfort: { textScale: number; panelHeight: number; posture: 'seated' | 'standing' }) {
  const y = -.365 + Math.max(-.08, Math.min(.08, comfort.panelHeight)) * .1 - (comfort.posture === 'standing' ? .005 : 0);
  const z = -.435;
  return { position: [0, y, z] as const, pitch: Math.atan2(y, -z), scale: EALDHOLT_TOUCH.scale * Math.max(1, Math.min(1.5, comfort.textScale / 100)) };
}
