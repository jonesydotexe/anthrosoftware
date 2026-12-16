#!/bin/sh
# From a normal Debian login with rootless Podman and cgroup v2:
# sh workstations/desktop.sh build
# sh workstations/desktop.sh start 1
# sh workstations/desktop.sh check 1
# sh workstations/desktop.sh stop 1
# Slots 1..4 are independent. Stop discards all session data.
# Keep Chromium sandboxing enabled. If nested user namespaces are
# unavailable, inspect logs and leave that host out of the pilot.
set -eu
image=localhost/commonworks-desktop:dev
usage() {
    echo 'desktop.sh build | (plan|start|check|logs|stop) 1..4' >&2
    exit 2
}
case ${1-} in
    build) [ "$#" = 1 ] || usage;;
    plan|start|check|logs|stop)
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
RUN apt-get update && apt-get install -y --no-install-recommends chromium xvfb openbox xdotool x11-utils fonts-liberation dbus-x11 dbus-daemon tini && useradd -M -u 1000 worker && apt-get clean
USER 1000:1000
ENV HOME=/tmp/home DISPLAY=:99 XDG_RUNTIME_DIR=/tmp/runtime
ENTRYPOINT ["/usr/bin/tini","--","dbus-run-session","--","sh","-ec"]
CMD ["umask 077; mkdir -p $HOME $XDG_RUNTIME_DIR; echo '<title>'$MARKER'</title><h1>'$MARKER'</h1>' > $HOME/index.html; Xvfb :99 -screen 0 1280x720x24 -nolisten tcp & x=$!; i=0; until xdpyinfo >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 100 ] || exit 1; sleep 0.1; done; openbox & wm=$!; chromium --no-first-run --no-default-browser-check --disable-background-networking --user-data-dir=$HOME/profile file://$HOME/index.html & browser=$!; while kill -0 $x && kill -0 $wm && kill -0 $browser; do sleep 1; done; exit 1"]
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
logs) podman logs "$name";;
stop)
    [ "$(podman inspect --type container --format '{{.Config.Image}}' "$name")" = "$image" ] || exit 1
    podman rm -f "$name";;
esac
