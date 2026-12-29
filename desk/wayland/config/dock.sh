#!/bin/sh
set -eu
dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
[ -n "${HYPRLAND_INSTANCE_SIGNATURE:-}" ] || { echo "Hyprland session required" >&2; exit 1; }
exec quickshell -p "$dir/shell.qml"
