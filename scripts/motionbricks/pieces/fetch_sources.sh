#!/bin/sh
# The figures' own rigs, stances and walks into $PIECE_SOURCES (default PRIVATE/pieces/sources): Aethelgard's from the
# Rork host, the other three kingdoms' linked from main game/public/models. Pinned by SHA-256 in each board-moves sidecar.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WT=$(cd "$HERE/../../.." && pwd)
OUT=${PIECE_SOURCES:-$WT/PRIVATE/pieces/sources}; mkdir -p "$OUT"; cd "$OUT"
B=https://r2-pub.rork.com/generated-3d-models/g9111r67kl6tq85g540sd
get() { [ -s "$2" ] || curl -sfL -o "$2" "$B/$1"; }
for row in "k 704a772c-4a50-4619-b5ad-6e2bbf9703b8 anim-idle anim-casual-walk-inplace" "q 13928f19-23a3-46ba-9879-aacca58f2886 anim-idle anim-casual-walk-inplace" \
           "b 6c99342a-e9a5-4959-a59b-c207e15a5c72 anim-combat-stance anim-spear-walk-inplace" "n 43f08150-5463-4112-9949-2e1a9a9a6bd2 anim-combat-stance anim-confident-strut-inplace" \
           "r 211b0ba5-2c7f-44ff-8143-b625bca41df1 anim-combat-stance anim-casual-walk-inplace" "p 36d8c7d4-2f42-4672-8908-e9298fce9b69 anim-combat-stance anim-spear-walk-inplace"; do
  set -- $row; get "$2-rigged.glb" "w$1-rigged.glb"; get "$2-$3.glb" "w$1-idle.glb"; get "$2-$4.glb" "w$1-walk.glb"
done
M="$WT/main game/public/models"
for a in "b solforiz" "e korvenia" "k kwind09"; do set -- $a
  for k in p n r b q k; do for c in rigged idle walk; do ln -sf "$M/$2/$k-$c.glb" "$1$k-$c.glb"; done; done
done
