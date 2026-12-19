# Private read-only desktop pilot

On a disposable Linux host with rootless Podman, cgroup v2, Python 3 and OpenSSL, run from the repository root in a private terminal.

    podman build -f workstations/xfce.containerfile -t localhost/cw-xfce-test workstations
    CW_DEMO=1 python3 workstations/bench.py localhost/cw-xfce-test 1 active

Open the printed loopback link on the same machine. Keep the link private. The bearer token expires within two minutes. Reopen the original link after a reload. Close the tab when done. The benchmark continues after viewing and removes its own worker on exit. Ctrl+C in the terminal interrupts the harness.

Only the synthetic first desktop is shown. RAM is cgroup memory in decimal MB. CPU is mean cores used during each frame capture. The viewer retrieves periodic images, not interactive video. CI tests the local HTTP endpoint separately from the mTLS rehearsal. The browser path uses loopback HTTP and a temporary bearer secret. Never publish or forward this port. No customer content, independent security review or manual takeover is included. The active benchmark requires the SYS_CHROOT exception described in docs/workstations.md.
