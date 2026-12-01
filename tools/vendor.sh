#!/usr/bin/env bash
# Copies this release of the modules into an app and records what was copied.
#
#   tools/vendor.sh <app>/site/js/c8 [module ...]
#
# With no module names, every module already in the target is refreshed (or every
# module, the first time). Writes:
#   <target>/<module>/*.js   the module files, never edited in the app
#   <target>/version.js      the release they came from
#   <target>/SHA256SUMS      a checksum per copied file, for tools/check-copy.sh
# <target>/config.js belongs to the app and is never touched; the first time, a
# starting copy is written that the app must fill in.
#
# Exit codes: 0 copied, 1 failed, 2 called wrong.
set -euo pipefail

usage() { echo "usage: vendor.sh <target dir> [module ...]" >&2; exit 2; }
[ $# -ge 1 ] || usage
target=$1; shift
root=$(cd "$(dirname "$0")/.." && pwd)
src="$root/modules"

if [ $# -gt 0 ]; then
  mods=("$@")
elif [ -f "$target/SHA256SUMS" ]; then
  mapfile -t mods < <(grep -o ' [^ /]*/' "$target/SHA256SUMS" | tr -d ' /' | sort -u)
else
  mapfile -t mods < <(cd "$src" && find . -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort)
fi

for m in "${mods[@]}"; do
  [ -d "$src/$m" ] || { echo "vendor: no module named '$m' (have: $(cd "$src" && ls -d */ | tr -d / | tr '\n' ' '))" >&2; exit 1; }
done

mkdir -p "$target"
for m in "${mods[@]}"; do
  rm -rf "${target:?}/$m"
  mkdir -p "$target/$m"
  cp "$src/$m"/*.js "$target/$m/"
done
cp "$src/version.js" "$target/version.js"

if [ ! -f "$target/config.js" ]; then
  cp "$src/config.js" "$target/config.js"
  echo "vendor: wrote a starting $target/config.js: set storagePrefix, defaultLang, themeColor and serviceWorker for this app" >&2
fi

(cd "$target" && find "${mods[@]}" version.js -type f -name '*.js' | sort | xargs sha256sum > SHA256SUMS)
ver=$(sed -nE "s/^export const C8_MODULES_VERSION = '([^']+)';/\1/p" "$src/version.js")
echo "vendor: copied ${mods[*]} at concatn8-modules $ver into $target" >&2
