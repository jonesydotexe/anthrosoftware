#!/bin/sh
set -eu
umask 077
fail() { echo "desk-wayland: $*" >&2; exit 1; }
[ "$(id -u)" -ne 0 ] || fail "run as a normal user"
case "${XDG_CONFIG_HOME:-}" in /*) config=$XDG_CONFIG_HOME;; *) config=$HOME/.config;; esac
target=$config/anthro-desk-wayland
backups=$config/anthro-desk-wayland.backups
lock=$config/.anthro-desk-wayland.lock
source=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
action=${1:-status}
owned() {
    [ -d "$1" ] && [ ! -L "$1" ] && [ -f "$1/.desk-wayland-owned" ] &&
    [ ! -L "$1/.desk-wayland-owned" ] &&
    [ "$(cat "$1/.desk-wayland-owned")" = anthrosoftware-desk-wayland-v1 ]
}
exists() { [ -e "$1" ] || [ -L "$1" ]; }
case "$action" in
    status)
        if owned "$target"; then echo "Installed: $target"; elif exists "$target"; then fail "unmanaged target"; else echo "Not installed"; fi
        if [ -d "$backups" ] && [ ! -L "$backups" ]; then
            for item in "$backups"/snapshot.*; do owned "$item/config" && printf '%s\n' "${item##*/}" || :; done
        fi
        exit 0;;
    install|uninstall|rollback) ;;
    *) fail "usage: install.sh install [dark|light] | uninstall | rollback SNAPSHOT | status";;
esac
mkdir -p "$config"
mkdir "$lock" || fail "installation locked; inspect $lock before clearing stale lock"
stage=
saved=
cleanup() {
    if [ -n "$saved" ] && ! exists "$target" && owned "$saved/config"; then
        mv "$saved/config" "$target" || echo "Recover manually from $saved/config" >&2
    fi
    [ -z "$stage" ] || rm -rf -- "$stage"
    rmdir "$lock"
}
trap cleanup 0
trap 'exit 1' HUP INT TERM
if exists "$target"; then owned "$target" || fail "refusing to overwrite unmanaged config"; fi
if exists "$backups"; then [ -d "$backups" ] && [ ! -L "$backups" ] || fail "unsafe backup directory"; else mkdir "$backups"; fi
stage=$(mktemp -d "$config/.anthro-desk-wayland.stage.XXXXXX")
case "$action" in
    install)
        case "${2:-dark}" in dark|light) ;; *) fail "theme must be dark or light";; esac
        python3 "$source/build.py" "$stage" --theme "${2:-dark}"
        ;;
    rollback)
        case "${2:-}" in snapshot.*) ;; *) fail "specify snapshot from status";; esac
        case "$2" in *[!a-zA-Z0-9.]*|*..*) fail "invalid snapshot name";; esac
        [ ! -L "$backups/$2" ] && owned "$backups/$2/config" || fail "invalid snapshot"
        cp -R "$backups/$2/config/." "$stage/"
        ;;
    uninstall) owned "$target" || fail "nothing installed";;
esac
if owned "$target"; then
    saved=$(mktemp -d "$backups/snapshot.XXXXXX")
    mv "$target" "$saved/config"
    echo "Backup: ${saved##*/}"
fi
if [ "$action" != uninstall ]; then
    mv "$stage" "$target"
    stage=
fi
# Intentional uninstall: retain backup for rollback, do not restore on exit.
saved=
echo "Completed: $action"
