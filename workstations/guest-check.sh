#!/bin/sh
# One read-only snapshot of the guest resources. Podman info may initialise user storage.
set -eu
classify() {
    case "$1" in ''|*[!0-9]*) return 1;; esac
    if [ "$1" -ge 4394532 ]; then echo 'memory threshold met'
    else echo 'memory below MCP start threshold'; fi
}
case "$#" in
0) ;;
1) [ "$1" = --test ] || exit 2
   [ "$(classify 4394531)" = 'memory below MCP start threshold' ]
   [ "$(classify 4394532)" = 'memory threshold met' ]
   if classify unknown; then exit 1; fi
   echo 'PASS guest memory classification'; exit 0;;
*) exit 2;;
esac
. /etc/os-release
[ "$ID" = debian ] && [ "$VERSION_ID" = 13 ] || { echo 'Expected Debian 13' >&2; exit 1; }
[ "$(id -un)" = cwuser ] && [ "$(id -u)" -ne 0 ] || { echo 'Log in directly as cwuser' >&2; exit 1; }
case " $(id -Gn) " in *" sudo "*|*" docker "*|*" disk "*) echo 'Unexpected privileged group' >&2; exit 1;; esac
for file in /etc/subuid /etc/subgid; do
    awk -F: '$1=="cwuser" && $3>=65536 {ok=1} END {exit !ok}' "$file" ||
      { echo "Missing subordinate range in $file" >&2; exit 1; }
done
[ "$(podman info --format '{{.Host.Security.Rootless}}:{{.Host.CgroupsVersion}}')" = true:v2 ] ||
  { echo 'Rootless Podman and cgroup v2 required' >&2; exit 1; }
date -u
awk '/^(MemTotal|MemAvailable|SwapFree):/' /proc/meminfo
cat /proc/loadavg
df -Pk "$HOME"
classify "$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)"
echo 'PASS rootless guest prerequisites only'
