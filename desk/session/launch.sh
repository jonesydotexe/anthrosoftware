#!/bin/sh
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
if [ "${DESK_PROFILE:-standard}" = minimal ] || ! command -v gtk-launch >/dev/null 2>&1; then
    command -v dmenu_path >/dev/null 2>&1
    command -v dmenu >/dev/null 2>&1
    menu=dmenu
    if command -v desk-dmenu >/dev/null 2>&1; then menu=desk-dmenu; fi
    selection=$(dmenu_path | "$menu" -i -p desk -nb "${DESK_BG:-#101010}" -nf "${DESK_FG:-#dedede}" -sb "${DESK_FG:-#dedede}" -sf "${DESK_BG:-#101010}") || exit 0
    case "$selection" in ''|*/*) exit 1 ;; esac
    executable=$(command -v "$selection") || exit 1
    case "$executable" in /*) [ -f "$executable" ] && [ -x "$executable" ] || exit 1 ;; *) exit 1 ;; esac
    exec "$executable"
fi
for cmd in python3 dmenu; do
    command -v "$cmd" >/dev/null 2>&1 || { printf 'Missing dependency: %s\n' "$cmd" >&2; exit 1; }
done
exec python3 "$here/launcher.py" "$@"
