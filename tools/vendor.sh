#!/usr/bin/env bash
# Copies this release of the modules into an app and records what was copied.
#
#   tools/vendor.sh <app>/site/js/c8 [module ...]
#
# Named modules are added; every module already in the target is refreshed too, so
# the whole copy is always one release. With no names and no copy yet, every module
# is copied, except the browser tests, which go in a folder of their own:
#
#   tools/vendor.sh <app>/tests/c8 browsers Writes:
#   <target>/<module>/*      the module files (JS, CSS, fonts), never edited in the app
#   <target>/version.js      the release they came from
#   <target>/SHA256SUMS      a checksum per copied file, for tools/check-copy.sh
# <target>/config.js belongs to the app and is never touched; the first time a module
# with JS is copied, a starting copy is written that the app must fill in. (CSS-only
# modules such as theme don't read it.)
#
# Exit codes: 0 copied, 1 failed, 2 called wrong.
set -euo pipefail

usage() { echo "usage: vendor.sh <target dir> [module ...]" >&2; exit 2; }
[ $# -ge 1 ] || usage
target=$1; shift
root=$(cd "$(dirname "$0")/.." && pwd)
src="$root/modules"

if [ -f "$target/SHA256SUMS" ] || [ $# -gt 0 ]; then
  mapfile -t mods < <({ [ -f "$target/SHA256SUMS" ] && grep -o ' [^ /]*/' "$target/SHA256SUMS" | tr -d ' /'; printf '%s\n' "$@"; } | sed '/^$/d' | sort -u)
else
  # Every browser module; the browser tests (browsers) are copied only when named, into
  # their own folder (tests/c8), so they never ship with the site.
  mapfile -t mods < <(cd "$src" && find . -mindepth 1 -maxdepth 1 -type d ! -name browsers -printf '%f\n' | sort)
fi

for m in "${mods[@]}"; do
  [ -d "$src/$m" ] || { echo "vendor: no module named '$m' (have: $(cd "$src" && ls -d */ | tr -d / | tr '\n' ' '))" >&2; exit 1; }
done

mkdir -p "$target"
for m in "${mods[@]}"; do
  rm -rf "${target:?}/$m"
  mkdir -p "$target/$m"
  find "$src/$m" -maxdepth 1 -type f -exec cp {} "$target/$m/" \;
done
cp "$src/version.js" "$target/version.js"

needs_config=$(cd "$target" && find "${mods[@]}" -name '*.js' -print -quit)
if [ -n "$needs_config" ] && [ ! -f "$target/config.js" ]; then
  cp "$src/config.js" "$target/config.js"
  echo "vendor: wrote a starting $target/config.js: set storagePrefix, defaultLang, themeColor and serviceWorker for this app" >&2
fi

(cd "$target" && find "${mods[@]}" version.js -type f | sort | xargs sha256sum > SHA256SUMS)
ver=$(sed -nE "s/^export const C8_MODULES_VERSION = '([^']+)';/\1/p" "$src/version.js")
echo "vendor: copied ${mods[*]} at concatn8-modules $ver into $target" >&2
