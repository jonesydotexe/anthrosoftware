#!/bin/sh
# Application launcher baseline; no shell evaluation of selections.
set -eu
command -v dmenu >/dev/null 2>&1 || { echo 'dmenu required' >&2; exit 1; }
command -v gtk-launch >/dev/null 2>&1 || { echo 'gtk-launch required' >&2; exit 1; }
selection=$(
  for app in thunar firefox-esr mousepad vim xterm dunst xsecurelock; do
    command -v "$app" >/dev/null 2>&1 && printf '%s\n' "$app"
  done | dmenu -i -p 'desk'
) || exit 0
case "$selection" in
  vim) exec xterm -e vim ;;
  thunar|firefox-esr|mousepad|xterm|xsecurelock) exec "$selection" ;;
  *) exit 1 ;;
esac
