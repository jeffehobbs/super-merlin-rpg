#!/bin/sh
# Stamp every local CSS/JS reference in index.html with ?v=<timestamp> so
# GitHub Pages / browser caches fetch fresh files after a deploy.
# Run before committing a release: dev/bump-version.sh
set -e
cd "$(dirname "$0")/.."
v=$(date +%Y%m%d%H%M)
sed -E -i '' "s#(href|src)=\"((src/)?[A-Za-z0-9_./-]+\.(css|js))(\?v=[0-9]+)?\"#\1=\"\2?v=$v\"#g" index.html
echo "index.html assets now at v=$v"
grep -oE '(href|src)="[^"]+\?v=[0-9]+"' index.html
