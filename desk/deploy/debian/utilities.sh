#!/bin/sh
# Optional Standard-profile desktop programs. No session services are enabled here.
set -eu
packages='libgtk-3-bin thunar firefox-esr mousepad vim dunst xclip scrot xsecurelock gvfs gvfs-backends udisks2 xdg-utils xdg-user-dirs fonts-jetbrains-mono fonts-inter'
# Intentional word splitting: fixed, whitespace-separated Debian package names.
case "${1:---print}" in
  --print) printf '%s\n' "$packages" ;;
  --check) apt-get -s install --no-install-recommends $packages ;;
  --install) sudo apt-get install --no-install-recommends $packages ;;
  *) printf '%s\n' 'usage: utilities.sh [--print|--check|--install]' >&2; exit 2 ;;
esac
