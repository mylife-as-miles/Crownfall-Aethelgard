#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Graveyard compatibility wrapper. Keep capture logic in ../shot.mjs so
// cathedral and graveyard captures use the same deterministic renderer settings.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sharedShot = join(dirname(fileURLToPath(import.meta.url)), '..', 'shot.mjs');
const result = spawnSync(process.execPath, [sharedShot, ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
