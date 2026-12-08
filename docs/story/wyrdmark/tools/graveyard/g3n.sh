#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# G3 night batch. Start the game's Vite server first (npm --prefix "main game" run dev).
# Re-bakes each geometry variant, captures at a fixed clock, and restores the original
# gi.bin even on errors. All paths resolve from this script, not a previous worktree.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
A="$ROOT/main game/public/assets/story/wyrdmark/graveyard/bake"
O="${WYRDMARK_OUTPUT_DIR:-$ROOT/docs/story/wyrdmark/shots/g3n}"
BASE="${WYRDMARK_BASE_URL:-http://127.0.0.1:5173}"
mkdir -p "$O"
cd "$ROOT"

if [[ ! -f "$A/gi.bin" ]]; then
  echo "Missing $A/gi.bin; restore the existing night bake before this batch" >&2
  exit 1
fi
ORIGINAL="$(mktemp)"
cp "$A/gi.bin" "$ORIGINAL"
restore_bake() {
  cp "$ORIGINAL" "$A/gi.bin"
  rm -f "$ORIGINAL"
}
trap restore_bake EXIT

bake() {
  local variant="$1" label="$2"
  GY="$variant" node --import ./shared/story/wyrdmark/tools/three-resolve.mjs \
    --import ./main-game-vr/node_modules/tsx/dist/loader.mjs \
    shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts \
    --out "$A/gi_${label}.bin" --rays 49 --procs 3
  cp "$A/gi_${label}.bin" "$A/gi.bin"
}
shot() {
  local tag="$1" variant="$2" t="$3"
  shift 3
  local args=(--base "$BASE" --out "$O" --zones graveyard --t "$t" --tag "$tag")
  if [[ -n "$variant" ]]; then args+=(--extra "gy=$variant"); fi
  node docs/story/wyrdmark/tools/shot.mjs "${args[@]}" "$@"
}

bake "" night
shot night "" 0 ext_hero ext_road_low ext_c1 ext_c2
echo STAGE_NIGHT
for t in 0 4 8; do shot "fog$t" fog "$t" ext_hero ext_road_low; done
echo STAGE_FOG
bake day day
shot day day 0 ext_hero ext_c1 ext_road_low
echo STAGE_DAY
bake mass mass
shot mass mass 0 ext_hero ext_road_low
echo STAGE_MASS
bake ground2 ground2
shot ground2 ground2 0 ext_hero ext_c2 ext_road_low
echo G3N_DONE
