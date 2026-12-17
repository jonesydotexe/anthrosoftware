#!/bin/sh
set -eu
case "${1:---print}" in
  --print) printf '%s\n' 'libgtk-3-bin thunar firefox-esr mousepad vim dunst xclip scrot xsecurelock gvfs gvfs-backends udisks2 xdg-utils fonts-jetbrains-mono fonts-inter' ;;
  --install) sudo apt-get install --no-install-recommends libgtk-3-bin thunar firefox-esr mousepad vim dunst xclip scrot xsecurelock gvfs gvfs-backends udisks2 xdg-utils fonts-jetbrains-mono fonts-inter ;;
  *) printf '%s\n' 'usage: utilities.sh [--print|--install]' >&2; exit 2 ;;
esac
