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
xmessage -title CommonWorks-XFCE -buttons OK:0 -default OK 'Desktop smoke test' &
app=$!
timeout 10 xdotool search --sync --onlyvisible --name '^CommonWorks-XFCE$' windowactivate --sync key Return
wait "$app"
kill -0 "$session"
echo 'PASS XFCE session, window manager, panel, desktop and keyboard interaction'
