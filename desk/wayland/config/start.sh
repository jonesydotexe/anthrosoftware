#!/bin/sh
set -eu
# Explicit alternate session, never modifies default Hyprland/X11 configs.
DESK_WAYLAND_CONFIG=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
export DESK_WAYLAND_CONFIG
if [ -n "${WAYLAND_DISPLAY:-}" ] || [ -n "${DISPLAY:-}" ] || [ -n "${HYPRLAND_INSTANCE_SIGNATURE:-}" ]; then
    echo "Start from a logged-in spare TTY, not an existing graphical session." >&2
    exit 1
fi
for cmd in start-hyprland quickshell foot fuzzel xdg-open; do
    command -v "$cmd" >/dev/null || { echo "Missing: $cmd" >&2; exit 1; }
done
exec start-hyprland -- --config "$DESK_WAYLAND_CONFIG/hyprland.lua"
