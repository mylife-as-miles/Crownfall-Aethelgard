// SPDX-License-Identifier: MIT
// Funerary pieces both zones use: chest tombs and recumbent effigies. Code-modelled stand-ins until scanned
// statuary is brought in.

import { bevelBlock, lathe, merge, moved, smoothNormals, v3 } from "./geo";
import type { Geo } from "./geo";
import { MOULD, archMoulding } from "./gothic";

/** Recumbent shrouded effigy lying along X, head to +X, on y = 0. */
export function effigy(length: number): Geo {
  const l = length, g = lathe([[0.001, 0], [0.11, 0.02 * l], [0.14, 0.1 * l], [0.16, 0.3 * l], [0.2, 0.5 * l], [0.25, 0.68 * l], [0.24, 0.78 * l], [0.1, 0.83 * l], [0.12, 0.87 * l], [0.14, 0.92 * l], [0.1, 0.98 * l], [0.001, l]], 12);
  g.rotateZ(-Math.PI / 2); g.scale(1, 0.62, 1.05); g.translate(-l / 2, 0.12, 0);
  const hands = moved(lathe([[0.001, 0], [0.09, 0.03], [0.1, 0.1], [0.001, 0.16]], 8), l * 0.14, 0.2, 0), pillow = bevelBlock(l * 0.3, l * 0.52, 0, 0.1, -0.28, 0.28, 0.03);
  return merge([smoothNormals(g), hands, pillow]);
}

/** Chest tomb with arcaded sides, a moulded lid and (optionally) an effigy. Lies along X, centred, on y = 0. */
export function tombChest(length: number, width: number, height: number, withEffigy: boolean): Geo {
  const l = length / 2, w = width / 2, parts: Geo[] = [
    bevelBlock(-l - 0.22, l + 0.22, 0, 0.16, -w - 0.22, w + 0.22, 0.02), bevelBlock(-l - 0.1, l + 0.1, 0.16, 0.3, -w - 0.1, w + 0.1, 0.03),
    bevelBlock(-l, l, 0.3, height - 0.16, -w, w, 0.02), bevelBlock(-l - 0.12, l + 0.12, height - 0.16, height - 0.06, -w - 0.12, w + 0.12, 0.03), bevelBlock(-l - 0.06, l + 0.06, height - 0.06, height, -w - 0.06, w + 0.06, 0.02),
  ];
  const n = Math.max(2, Math.round(length / 0.62));
  for (const side of [-1, 1]) for (let i = 0; i < n; i += 1) parts.push(archMoulding(MOULD.barThin, v3(-l + ((i + 0.5) * length) / n, height * 0.56, side * w), (length / n) * 0.72, 1, v3(0, 0, side), 4, height * 0.32));
  if (withEffigy) parts.push(moved(effigy(Math.min(2.0, length * 0.82)), 0, height, 0));
  return merge(parts);
}
