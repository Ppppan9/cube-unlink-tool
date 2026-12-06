#!/bin/bash
# 生成 docs/compare/*.png（带手）+ measurements.json（不带手测量，避免手的肤色污染立方体掩码）
set -e
cd "$(dirname "$0")/.."
T="1 5 8 10.5 12 16 20 25 30 35 40"
F=/workspace/t337-unlink-frames
outs=""; outsN=""; for t in $T; do outs="$outs,/tmp/cmpH_$t.png"; outsN="$outsN,/tmp/cmpN_$t.png"; done
node test/shot.mjs ${outs#,} $(echo $T | tr ' ' ',') L28 '{}' > /tmp/cmpH.log 2>&1
node test/shot.mjs ${outsN#,} $(echo $T | tr ' ' ',') L28 '{"handShow":false}' > /tmp/cmpN.log 2>&1
mkdir -p docs/compare
echo "{" > docs/compare/measurements.json; first=1
for t in $T; do
  u=$(echo $t | tr . _); ref=$F/t$u.png; [ -f $ref ] || ref=$F/t${u}_0.png
  python3 tools/compare.py /tmp/cmpH_$t.png $ref docs/compare/t$u.png "t=$t s" > /dev/null
  m=$(python3 tools/compare.py /tmp/cmpN_$t.png $ref /tmp/cmpN_cmp_$u.png "t=$t" )
  [ $first = 1 ] || echo "," >> docs/compare/measurements.json; first=0
  echo "\"t$t\": $m" >> docs/compare/measurements.json
  echo "t$t $(echo $m | python3 -c "import json,sys; d=json.load(sys.stdin); print('diff',d['mean_abs_diff'],'tool',d['tool'].get('cube_bbox'),'ref',d['ref'].get('cube_bbox'))")"
done
echo "}" >> docs/compare/measurements.json
python3 -c "import json; json.load(open('docs/compare/measurements.json'))"
