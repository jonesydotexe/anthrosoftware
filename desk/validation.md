# desk validation record

## 2026-12-17 — alpha

Source: [GitHub Actions run 49948766022](https://github.com/jonesydotexe/anthrosoftware/actions/runs/49948766022), commit f0bb17b04a260f0c436c16525820133202dc12fd. Debian 13 container + Xvfb, 1280×800, 24-bit. Nine unit tests passed, packaged dwm, actual nested Xvfb launch and cleanup, dark and light custom dwm builds, sidebar terminal launch, keyboard launch, keyboard and sidebar float/restore, picom independent toggles and disable passed.

| Configuration | PSS KiB | PSS MiB | Idle CPU observed (one core) |
| --- | ---: | ---: | ---: |
| Packaged baseline | 16406 | 16.02 | 0.00% |
| Dark custom + sidebar | 17179 | 16.78 | 0.00% |
| Dark custom + sidebar + all effects | 20285 | 19.81 | 0.00% |
| Light custom + sidebar | 16987 | 16.59 | 0.00% |

Two-second samples of window manager, Python session supervisor, optional panel and picom. Excludes X server, applications and underlying services. Zero measured CPU indicates no ticks in this short idle interval; it does not prove zero usage or animation performance. No physical hardware metrics.

## Personal MVP gate — pending

1. Install on intended Debian host; preview in Xephyr without replacing existing DE.
2. Check dark and light themes visually against the approved desktop reference; verify text contrast and pointer targets.
3. Test actual application workflows: browser, files, terminal, editor, clipboard, dialogs, display scaling, multi-window layouts, and notification/audio/network integration.
4. Confirm window move/resize, close and floating restoration by both input methods; modifier-free titlebar/edge manipulation is not implemented yet.
5. Check single-monitor geometry, resolution changes, fullscreen, compositor restart and failure fallback.
6. Measure on the actual device (idle, typical workload, effects toggled and repeated resize), including Xorg and system costs separately.
7. Confirm install, rollback and uninstall; test at least seven days without relying on another desktop.

No Nix deployment, multi-monitor sidebar, titlebar controls, lock/power integration or real-device tests yet. MAIN and DEV remain unchanged. Alpha is usable for nested testing, not a completed daily-driver MVP.

## Native login test (CI)

[Run 50090949313](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50090949313) passed the registered wrapper as an ordinary user on Xvfb, including keyboard and sidebar launcher routing. It did not launch LightDM or VirtualBox. [VirtualBox acceptance gate](validation/virtualbox.md) records the remaining manual tests, not observed results.
