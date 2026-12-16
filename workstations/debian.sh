#!/bin/sh
# DEV host dependencies only. Desktop packages belong inside worker images.
# sh workstations/debian.sh [--dry-run|--apply|--self-test]
# On a disposable Debian VM, preview, apply as root twice, then check
# podman info as the intended unprivileged worker account.
set -eu
PATH=/usr/sbin:/usr/bin:/sbin:/bin
export PATH
system_id() ( . /etc/os-release; printf '%s' "$ID"; )
installed() {
    status=$(dpkg-query -W -f='${Status}' "$1" 2>/dev/null) || return 1
    case "$status" in 'install ok installed'|'hold ok installed') return 0;; *) return 1;; esac
}
run_apt() { apt-get "$@"; }
plan() {
    [ "$(system_id)" = debian ] || { echo 'Debian required' >&2; return 1; }
    mode=$1
    shift
    for pkg in podman uidmap slirp4netns fuse-overlayfs dbus-user-session sqlite3 socat ca-certificates; do
        if ! installed "$pkg"; then set -- "$@" "$pkg"; fi
    done
    if [ "$#" -eq 0 ]; then echo 'No changes'; return 0; fi
    echo "Missing packages: $*"
    [ "$mode" = --apply ] || return 0
    [ "$(id -u)" = 0 ] || { echo 'Apply requires root' >&2; return 1; }
    run_apt update || return 1
    DEBIAN_FRONTEND=noninteractive run_apt install -y --no-remove --no-install-recommends "$@" || return 1
    for pkg do
        installed "$pkg" || { echo "Verification failed: $pkg" >&2; return 1; }
    done
    echo 'Host packages verified'
}
test_plan() (
    os=debian user=0 calls=0 packages=' uidmap ' fail=no
    system_id() { echo "$os"; }
    id() { echo "$user"; }
    installed() { case "$packages" in *" $1 "*) return 0;; *) return 1;; esac; }
    run_apt() {
        calls=$((calls+1))
        [ "$fail" = no ] || return 1
        case "$1" in
            update) return 0;;
            install) shift 4
                for p do
                    [ "$p" != uidmap ] || exit 1
                    packages="$packages$p "
                done;;
            *) exit 1;;
        esac
    }
    plan --dry-run
    user=1000
    if plan --apply 2>/dev/null; then exit 1; fi
    user=0 os=other
    if plan --apply 2>/dev/null; then exit 1; fi
    [ "$calls" = 0 ]
    os=debian fail=yes
    if plan --apply; then exit 1; fi
    [ "$calls" = 1 ]
    fail=no
    plan --apply
    [ "$calls" = 3 ]
    plan --apply
    [ "$calls" = 3 ]
    echo 'PASS simulated host checks'
)
usage() { echo 'Usage: sh debian.sh [--dry-run|--apply|--self-test]' >&2; exit 2; }
[ "$#" -le 1 ] || usage
case "${1---dry-run}" in
    --dry-run|--apply) plan "${1---dry-run}";;
    --self-test) test_plan;;
    *) usage;;
esac
