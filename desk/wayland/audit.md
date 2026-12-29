# DESK-001 — read-only baseline audit

Date: 2026-12-29. GitHub evidence, not a physical runtime audit.

- DEV: de6005c66845b7ee778480927e941a97ae8f2fc2
- MAIN: d827fb25241e0171ab723ca14320ff0f2a8bb5b7
- Both had tree 06d79c46f8b8ae12582877eeeb229e4289a61759 at inspection.
- Existing fork/desk: 5a672da35ec9a6532be78c4ddd8b74b725ce3974.
- Both dev and main reported protected; no protection changes requested.
- New independent branch from DEV; existing fork/desk is not modified.

| Evidence from DEV | Finding / implication |
|---|---|
| desk/manifest.toml, desk/readme.md | Native 0.0.10-dev.1 is X11/dwm, Debian 13; optional picom and custom C panel; documents headless CI, pending native visual and hardware acceptance. Keep separate. |
| desk/install.py | Existing user-local installer uses content-addressed releases/current and previous symlinks; Wayland uses its own isolated config directory and independent backups. |
| desk/session/launcher.py | XDG desktop-entry discovery and dmenu/gtk-launch integration; Fuzzel is Wayland replacement for system launcher only. |
| desk/config/dwm/build.py | Existing native rendering already derives Mytho tokens and Act colour from canonical sources; reuse sources, not X11 code. |
| core/taxonomy.json | Provisional canonical five-domain taxonomy: judge, imagine, act, know, express. 25 categories, 125 unique operations; no names altered. |
| README.md, index.html, app.js | CLI models and browser viewer are separate from native shell. Browser renders taxonomy and links to demos; no web change needed. |
| mytho/design/core/parameters.css | Neutral palette and light override; derive matching colours during install. |
| .github/workflows/validate.yml, pages.yml, desk.yml | Existing X11 checks run on fork/desk; production Pages deployment gated to MAIN; new branch-only offline job does not deploy. |

The existing X11 README reports prior headless validation; historical workflow
job results were not independently rerun. A newer X11 fork head was inspected
at manifest level only. This is not a complete line-by-line audit of all
existing Desk code.

Decision: additive directory `desk/wayland/` with generated registry, explicit
alternate session, isolated deployment, and native panel. Do not conflate
hyprctl workspace switching with the existing modelled Desk lifecycle
operations. Full integration requires explicit design contracts and runtime
validation. No changes to the 5×5×5 taxonomy, web edition, X11 prototype,
branch protections or MAIN.
