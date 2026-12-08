#!/bin/bash
# Records batches of clips one after another (each batch one browser, under the capture lock, 10 minutes at most),
# encoding each batch's clips (and deleting their frames) before the next. Usage: queue.sh "a b c" "d e" ...
S=/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad
M=$S/lessons-ui/media
cd $M
for batch in "$@"; do
  free=$(df --output=avail -m / | tail -1)
  if [ "$free" -lt 250 ]; then echo "STOP: only ${free} MB free" >> $M/queue.log; exit 1; fi
  echo "$(date +%T) batch: $batch" >> $M/queue.log
  flock $S/capture.lock timeout 600 node tools/clips.mjs $batch >> $M/queue.log 2>&1
  for c in $batch; do [ -f frames/$c/meta.json ] && node tools/encode.mjs $c >> $M/queue.log 2>&1; rm -rf frames/$c; done
done
echo "$(date +%T) queue done" >> $M/queue.log
