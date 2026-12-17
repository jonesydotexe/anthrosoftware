#!/bin/sh
# Explicit install only; no repository or system-session changes.
set -eu
case "${1:---print}" in
  --print) printf '%s\n' 'sudo apt-get install --no-install-recommends python3 dwm suckless-tools xterm x11-utils x11-xserver-utils xauth xserver-xephyr xvfb xfonts-base' 'sudo apt-get install --no-install-recommends picom' 'sudo apt-get install --no-install-recommends build-essential dpkg-dev pkg-config libx11-dev libxft-dev libxinerama-dev' 'sudo apt-get install --no-install-recommends firefox-esr nnn pcmanfm xdg-utils' ;;
  --install) sudo apt-get install --no-install-recommends python3 dwm suckless-tools xterm x11-utils x11-xserver-utils xauth xserver-xephyr xvfb xfonts-base ;;
  --build) sudo apt-get install --no-install-recommends build-essential dpkg-dev pkg-config libx11-dev libxft-dev libxinerama-dev ;;
  --apps) sudo apt-get install --no-install-recommends firefox-esr nnn pcmanfm xdg-utils ;;
  --effects) sudo apt-get install --no-install-recommends picom ;;
  *) printf '%s\n' 'usage: install.sh [--print|--install|--effects|--build|--apps]' >&2; exit 2 ;;
esac
