#!/bin/sh
set -eu
tmp=$(mktemp -d)
fetch_package(){
  name=$1
  slug=${1##*/}
  mkdir -p "$tmp/$slug"
  curl -fsSL --retry 2 "https://registry.npmjs.org/$name/-/$slug-$2.tgz" -o "$tmp/$slug.tgz"
  tar -xzf "$tmp/$slug.tgz" -C "$tmp/$slug"
  pkg="$tmp/$slug/package"
  cp "$pkg"/LICENSE* "vendor/$slug-LICENSE.txt"
}
fetch_package fflate 0.8.2
cp "$pkg/umd/index.js" vendor/fflate.js
fetch_package lamejs 1.2.1
cp "$pkg/lame.min.js" vendor/
cat "$pkg/src/main/java/COPYING" >> vendor/lamejs-LICENSE.txt
fetch_package @fontsource/press-start-2p 5.2.5
cp "$pkg"/files/*-{cyrillic,latin}-400-normal.woff2 assets/
fetch_package @fontsource-variable/nunito-sans 5.2.5
cp "$pkg"/files/*-{cyrillic,latin}-wght-normal.woff2 assets/
fetch_package lucide 0.468.0
cp "$pkg/dist/umd/lucide.min.js" vendor/
fetch_package mammoth 1.10.0
cp "$pkg/mammoth.browser.min.js" vendor/
fetch_package pdfjs-dist 4.10.38
cp "$pkg"/build/pdf{,.worker}.min.mjs vendor/
cp -R "$pkg"/standard_fonts vendor/
