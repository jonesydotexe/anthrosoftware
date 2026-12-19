#!/bin/sh
set -eu
version=5.3
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
: "${DESTDIR:=$here/build}"
# Require an independently verified upstream archive checksum.
: "${DMENU_SHA256:?Set verified SHA-256 for dmenu-5.3.tar.gz}"
archive=${1:?Usage: build.sh /path/to/dmenu-5.3.tar.gz}
case "$archive" in /*) ;; *) archive=$PWD/$archive ;; esac
printf '%s  %s\n' "$DMENU_SHA256" "$archive" | sha256sum -c -
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
tar -xzf "$archive" -C "$work"
cd "$work/dmenu-$version"
shift
# Explicit patches are supplied by the checksum-verifying build driver.
for patchfile do
    patch -p1 < "$patchfile"
done
make
mkdir -p "$DESTDIR"
install -m 755 dmenu "$DESTDIR/desk-dmenu"
install -m 644 LICENSE "$DESTDIR/desk-dmenu.LICENSE"
