#!/bin/bash
# อบแสงทุก mood ของฉาก:  ./bake_all.sh kitchen "day night" "lmA:1024:40 lmS:1536:32 lmF:1024:32"
PY=${PY:-python3}; cd "$(dirname "$0")"
for m in $2; do
  for j in $3; do IFS=: read -r o r s <<< "$j"; nice -n 5 $PY bake.py $1 $m --lm $o $r $s 2>&1 | grep -E '^(bake|lm|Trace|.*Error)'; done
  nice -n 5 $PY bake.py $1 $m --probe 2>&1 | grep -E '^(probe|Trace|.*Error)'
done
echo ALLDONE
