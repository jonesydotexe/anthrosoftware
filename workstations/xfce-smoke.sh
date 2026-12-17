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
i=0
until grep -q 'keysym 0x61, a)' "$log"; do
    kill -0 "$app"
    i=$((i+1))
    [ "$i" -le 10 ] || { cat "$log"; exit 1; }
    sleep 1
    win=$(wmctrl -l | awk '$NF=="CommonWorks-XFCE" {print $1; exit}')
    [ -n "$win" ] || continue
    timeout 2 xdotool windowactivate --sync "$win" && xdotool key a || continue
    sleep 1
done
kill "$app"
kill -0 "$session"
echo 'PASS XFCE session, window manager, panel, desktop and keyboard interaction'

if [ "${CW_BENCH:-}" = 1 ]; then
    if [ "${CW_ACTIVE:-0}" = 1 ]; then
        chromium --version
        unshare --user --map-root-user --pid --net --fork true || echo "Nested namespaces unavailable"
        (timeout -k 1 15 strace -f -e trace=chroot,capset,unshare,seccomp,prctl,clone,clone3,write,sendmsg -s 80 -o /tmp/start.log chromium --enable-logging=stderr --disable-crash-reporter --no-first-run --no-default-browser-check --disable-background-networking --user-data-dir=/tmp/cw-profile file:///opt/task.html || :; grep -E "EPERM|EACCES|SIGSYS|SIGABRT|SIGTRAP|chroot|unshare|FATAL" /tmp/start.log | head -25; tail -10 /tmp/start.log) &
        browser=$!
        x11vnc -norc -viewonly -noremote -nosel -localhost -nopw -forever -noxdamage -quiet &
        viewer=$!
        python3 /opt/frames.py &
        reader=$!
    else
        touch /tmp/cw-ready
    fi
    for n in $(seq 1 240); do
        if [ "${CW_ACTIVE:-0}" = 1 ]; then
            kill -0 "$browser" "$reader" "$viewer"
            count=$(wmctrl -l | sed -n 's/.*CWBatch-\([0-9][0-9]*\)-done.*/\1/p' | head -1)
            if [ -n "$count" ] && [ -s /tmp/cw-frames ]; then
                echo "$count" > /tmp/cw-next
                mv /tmp/cw-next /tmp/cw-count
                touch /tmp/cw-ready
            fi
        fi
        kill -0 "$session"
        pgrep -x xfce4-panel >/dev/null
        pgrep -x xfdesktop >/dev/null
        sleep 1
    done
fi
