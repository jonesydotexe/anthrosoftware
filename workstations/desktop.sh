#!/bin/sh
# From a normal Debian login with rootless Podman and cgroup v2:
# sh workstations/desktop.sh build
# sh workstations/desktop.sh start 1
# sh workstations/desktop.sh check 1
# Install socat on the host. Rebuild and create a fresh worker before viewing.
# sh workstations/desktop.sh view 1   # interactive SSH terminal, view only
# sh workstations/desktop.sh stop 1
# Slots 1..4 are independent. Stop discards all session data.
# Keep Chromium sandboxing enabled. If nested user namespaces are
# unavailable, inspect logs and leave that host out of the pilot.
set -eu
image=localhost/commonworks-desktop:dev
usage() {
    echo 'desktop.sh build | (plan|start|check|logs|view|stop) 1..4' >&2
    exit 2
}
case ${1-} in
    build) [ "$#" = 1 ] || usage;;
    plan|start|check|logs|view|stop)
        [ "$#" = 2 ] || usage
        case $2 in [1234]) name=cw-desktop-$2;; *) usage;; esac;;
    *) usage;;
esac
launch() {
    "$@" run -d --pull=never --name "$name" --hostname "$name" \
        --network=none --http-proxy=false --ipc=private --read-only \
        --cap-drop=all --security-opt=no-new-privileges --user=1000:1000 \
        --memory=2000000000 --memory-swap=2000000000 --cpus=1 --pids-limit=256 \
        --shm-size=256m --tmpfs=/tmp:rw,nosuid,nodev,size=768m,mode=1777 \
        --env "MARKER=$name" "$image"
}
if [ "$1" = plan ]; then launch echo podman; exit 0; fi
[ "$(id -u)" != 0 ] || { echo 'Use an unprivileged account' >&2; exit 1; }
[ "$(podman info --format '{{.Host.Security.Rootless}}:{{.Host.CgroupsVersion}}')" = true:v2 ] ||
    { echo 'Rootless Podman with cgroup v2 required' >&2; exit 1; }
case $1 in
build)
    context=$(mktemp -d)
    trap 'rmdir "$context"' 0
    podman build -t "$image" -f - "$context" <<'EOF'
FROM docker.io/library/debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium xvfb openbox xdotool x11-utils fonts-liberation dbus-x11 dbus-daemon tini x11vnc novnc websockify netcat-openbsd && useradd -M -u 1000 worker && apt-get clean
USER 1000:1000
ENV HOME=/tmp/home DISPLAY=:99 XDG_RUNTIME_DIR=/tmp/runtime
ENTRYPOINT ["/usr/bin/tini","--","dbus-run-session","--","sh","-ec"]
CMD ["umask 077; mkdir -p $HOME $XDG_RUNTIME_DIR; echo '<title>'$MARKER'</title><h1>'$MARKER'</h1>' > $HOME/index.html; Xvfb :99 -screen 0 1280x720x24 -nolisten tcp & x=$!; i=0; until xdpyinfo >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 100 ] || exit 1; sleep 0.1; done; openbox & wm=$!; head -c 6 /dev/urandom | base64 > /tmp/vnc-pass; test -s /tmp/vnc-pass; x11vnc -norc -viewonly -noremote -nosel -display :99 -localhost -rfbport 5900 -passwdfile /tmp/vnc-pass -forever -noxdamage & vnc=$!; websockify --web=/usr/share/novnc 127.0.0.1:6080 127.0.0.1:5900 & web=$!; chromium --no-first-run --no-default-browser-check --disable-background-networking --user-data-dir=$HOME/profile file://$HOME/index.html & browser=$!; while kill -0 $vnc && kill -0 $web && kill -0 $x && kill -0 $wm && kill -0 $browser; do sleep 1; done; exit 1"]
EOF
    ;;
start) launch podman;;
check)
    i=0
    until podman exec "$name" sh -ec 'test -d "$HOME/profile/Default"; xdotool search --onlyvisible --name "^$MARKER( |$)" >/dev/null'; do
        i=$((i+1))
        [ "$i" -lt 30 ] || { echo "Check logs for $name" >&2; exit 1; }
        sleep 1
    done
    echo "$name browser window ready";;
view)
    command -v socat >/dev/null || { echo 'Install socat on the Debian host' >&2; exit 1; }
    [ -t 1 ] || { echo 'Use an interactive terminal for the temporary password' >&2; exit 1; }
    cid=$(podman inspect --type container --format '{{.Id}}' "$name")
    case $cid in ''|*[!a-f0-9]*) exit 1;; esac
    [ "${#cid}" = 64 ] || exit 1
    podman exec "$cid" sh -ec '
        count=0
        for p in /proc/[0-9]*; do
            [ "$(cat "$p/comm" 2>/dev/null || :)" = x11vnc ] || continue
            args=$(tr "\000" " " < "$p/cmdline")
            [ "$args" = "x11vnc -norc -viewonly -noremote -nosel -display :99 -localhost -rfbport 5900 -passwdfile /tmp/vnc-pass -forever -noxdamage " ] || exit 1
            count=$((count+1))
        done
        [ "$count" = 1 ]
    ' || { echo 'View-only server required. Rebuild and recreate the worker.' >&2; exit 1; }
    podman exec "$cid" test -s /usr/share/novnc/vnc.html
    umask 077
    dir=$(mktemp -d /tmp/cw-view.XXXXXXXX)
    trap 'rm -f "$dir/sock"; rmdir "$dir"' 0
    trap 'exit 1' HUP TERM INT
    port=$((6080 + $2))
    echo "On your own computer replace USER@HOST and run:"
    echo "ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:$port:$dir/sock USER@HOST"
    echo "View only. Open http://127.0.0.1:$port/vnc.html and select Connect. Password for $name:"
    podman exec "$cid" cat /tmp/vnc-pass
    echo 'Close the browser and tunnel when done. Stop the worker to revoke all sessions.'
    socat "UNIX-LISTEN:$dir/sock,mode=0600,fork" "EXEC:podman exec -i $cid nc 127.0.0.1 6080";;
logs) podman logs "$name";;
stop)
    [ "$(podman inspect --type container --format '{{.Config.Image}}' "$name")" = "$image" ] || exit 1
    podman rm -f "$name";;
esac
