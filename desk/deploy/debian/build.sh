#!/bin/sh
# Build an independent dwm 6.5 from Debian's signed source package indexes.
set -eu
base=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
theme=${1:-dark}
case "$theme" in dark|light) ;; *) printf '%s\n' 'usage: build.sh [dark|light] [output-directory]' >&2; exit 2 ;; esac
out=${2:-"${XDG_DATA_HOME:-$HOME/.local/share}/desk-build/$theme"}
case "$out" in /*) ;; *) out=$PWD/$out ;; esac
if [ -e "$out" ]; then printf 'Output exists; use another directory: %s\n' "$out" >&2; exit 1; fi
for cmd in apt-get dpkg-source cc make pkg-config python3; do
    command -v "$cmd" >/dev/null || { printf 'Missing build dependency: %s\n' "$cmd" >&2; exit 1; }
done
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
(
    cd "$tmp"
    if ! apt-get source dwm=6.5-1; then
        printf '%s\n' 'Enable Debian trixie source package indexes (deb-src), update apt, then retry.' >&2
        exit 1
    fi
)
mkdir -p -- "$(dirname -- "$out")"
python3 "$base/config/dwm/build.py" "$tmp/dwm-6.5" "$out" --theme "$theme"
printf 'Preview: sh %s/session/nested.sh --wm %s/dwm --panel --terminal\n' "$base" "$out"
