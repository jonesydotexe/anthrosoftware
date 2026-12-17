#!/bin/sh
set -eu
: "${DISPLAY:?An X11 display is required}"
for cmd in dwm dmenu xterm; do
    command -v "$cmd" >/dev/null 2>&1 || { printf 'Missing dependency: %s\n' "$cmd" >&2; exit 1; }
done
exec dwm
