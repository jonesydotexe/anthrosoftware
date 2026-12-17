#!/bin/sh
# Disposable Debian container only. No host display, volumes or network.
set -eu
[ "$(id -u)" != 0 ] || exit 1
export XDG_RUNTIME_DIR="$(mktemp -d)"
export XDG_SESSION_TYPE=x11 XDG_CURRENT_DESKTOP=XFCE
xfce4-session &
session=$!
trap 'kill "$session" 2>/dev/null || :' EXIT
i=0
until wmctrl -m | grep -qi '^Name: xfwm4' && pgrep -x xfce4-panel >/dev/null && pgrep -x xfdesktop >/dev/null; do
    kill -0 "$session"
    i=$((i+1))
    [ "$i" -lt 40 ] || { wmctrl -m; ps -eo comm; exit 1; }
    sleep 1
done
echo 'Desktop ready'
log="$XDG_RUNTIME_DIR/events"
stdbuf -oL xev -name CommonWorks-XFCE -event keyboard > "$log" &
app=$!
win=$(timeout 10 xdotool search --sync --onlyvisible --name '^CommonWorks-XFCE$' | head -n 1)
[ -n "$win" ]
timeout 5 xdotool windowactivate --sync "$win"
xdotool key a
sleep 1
grep -q 'keysym 0x61, a)' "$log" || { cat "$log"; exit 1; }
kill "$app"
kill -0 "$session"
echo 'PASS XFCE session, window manager, panel, desktop and keyboard interaction'

if [ "${CW_BENCH:-}" = 1 ]; then
    touch /tmp/cw-ready
    for n in $(seq 1 120); do
        kill -0 "$session"
        pgrep -x xfce4-panel >/dev/null
        pgrep -x xfdesktop >/dev/null
        sleep 1
    done
fi
