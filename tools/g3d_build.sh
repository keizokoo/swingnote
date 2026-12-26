#!/bin/sh
# 3D 골퍼 묶음 만들기: src/g3d/*.js + three.js → g3d/g3d.js (앱에서 필요할 때만 불러옴)
# 쓰는 법: 임시 폴더에서 `npm i esbuild three@0.170.0` 한 뒤  sh tools/g3d_build.sh <임시 폴더>
set -e
D=$(cd "$(dirname "$0")/.." && pwd)
NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" "$D/src/g3d/main.js" --bundle --minify --format=iife --global-name=G3D --target=es2020 --outfile="$D/g3d/g3d.js"
