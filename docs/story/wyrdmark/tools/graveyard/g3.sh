#!/bin/bash
# G3: bake and render the kept state and each variant (run in the background; log in g3.log)
S=/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad; G=$S/wyrdmark-graveyard; W=$S/wyrdmark-graveyard-wt
A=$S/wyrdmark-env/assets-public/assets/story/wyrdmark/graveyard/bake; O=$G/shots/g3
cd $W
for v in kept mass ground2; do
  if [ "$v" = kept ]; then GYV=""; else GYV="$v"; fi
  GY="$GYV" node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out $A/gi_$v.bin --rays 49 --procs 3 2>&1 | grep "bake-sky"
  cp $A/gi_$v.bin $A/gi.bin
  EX=""; if [ -n "$GYV" ]; then EX="--extra gy=$GYV"; fi
  (cd $G/tools && node shot.mjs --base http://127.0.0.1:5341 --out $O --zones graveyard $EX --tag $v ext_hero ext_road_low ext_c1 ext_c2 2>&1 | tail -4 | cut -c1-110)
done
cp $A/gi_kept.bin $A/gi.bin
echo G3_DONE
