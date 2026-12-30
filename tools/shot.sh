#!/bin/sh
# 用法: tools/shot.sh <输出名> '<hash>'
ROOT=$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --user-data-dir="$TEMP/eshot/x$RANDOM$RANDOM" --no-first-run --no-default-browser-check --window-size=1266,585 --virtual-time-budget=${BUDGET:-2500} \
  --screenshot="$ROOT/out/$1.png" "file:///$ROOT/web/index.html#$2" 2>/dev/null
echo "out/$1.png"
