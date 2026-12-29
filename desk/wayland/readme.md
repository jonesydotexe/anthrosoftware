# Desk Wayland — DESK-001

Independent DEV prototype, branch `fork/desk-wayland`, based on the audited
`dev` commit `de6005c66845b7ee778480927e941a97ae8f2fc2`.
Experimental, not a daily-driver release. Neither the X11 fork nor the web
edition is replaced. No canonical taxonomy or Mytho source is changed.

## Architecture

Hyprland provides the compositor and window management; Quickshell uses its
Wayland layer-shell panel to present five domain buttons. A domain click focuses
the corresponding numbered workspace and reveals its applications. Selecting an
application lists its five operation names. The explicit Open app demo button
opens the existing local web demo for that application, not an operation
execution. Fuzzel opens the system's installed desktop applications.

Domain-to-workspace mapping is by canonical registry order:

| Workspace | Domain | Product |
|---|---|---|
| 1 | judge | choice |
| 2 | imagine | adventure |
| 3 | act | desk |
| 4 | know | knowledge |
| 5 | express | tools |

The dock selection is navigation state, not an active workspace indicator.
Registry and Mytho neutral colours are generated at install from
`core/taxonomy.json` and `mytho/design/core/parameters.css`. All 125 operation
names come from the former; the Desk border accent comes from the act domain.
The prototype has no native execution backend for the canonical operations.

## Trial on Arch (spare VM recommended)

Reference assumptions: Hyprland 0.55+ using Lua (target the current Lua API),
Quickshell 0.3.2 API, Python 3.11+, ordinary non-root user, one 800px or wider
monitor. Versions are not locked; actual Arch package resolution and compositor
compatibility remain acceptance gates.

Review the dependency list before manually installing it, e.g.:

    sudo pacman -S --needed hyprland quickshell foot fuzzel xdg-utils python

An existing browser and working graphical stack are prerequisites for the demo.
No package command is executed by the installer. In a checked-out branch:

    sh desk/wayland/scripts/install.sh status
    sh desk/wayland/scripts/install.sh install dark
    # or install light

On a separate TTY after saving work, as your normal user (not sudo):

    sh "${XDG_CONFIG_HOME:-$HOME/.config}/anthro-desk-wayland/start.sh"

If XDG_CONFIG_HOME is relative or unset, use ~/.config instead. The launcher
refuses an existing graphical session and starts Hyprland with an explicit
alternate config. No login manager entry or default session is set. Start the
web server separately from the repository root to enable demo navigation:

    python3 -m http.server 8000 --bind 127.0.0.1

Do not expose the development server on the network. The dock's URL is
loopback-only; the normal web version remains available independently.

| Key | Action |
|---|---|
| Super+1–5 | Focus domain workspace |
| Super+Enter | Foot terminal |
| Super+Space | System app launcher |
| Super+Q | Request current window close |
| Super+Shift+Q | Exit prototype session (save work first) |

## Reversible configuration deployment

The POSIX shell installer uses Linux utilities (including mktemp) and Python
for rendering. It only owns `$XDG_CONFIG_HOME/anthro-desk-wayland` (default
~/.config/anthro-desk-wayland). It refuses an unmarked or symlink target, uses a
lock, stages new configs first and moves previous managed configs to private
`anthro-desk-wayland.backups/snapshot.*` under the same XDG config root.
Backups stay on the same filesystem to avoid a cross-device rename. Uninstall
also preserves a snapshot. Existing hypr/, quickshell/, X11 Desk, system files,
session defaults and packages are untouched. Run updates only outside the
prototype session.

    sh desk/wayland/scripts/install.sh status
    sh desk/wayland/scripts/install.sh rollback snapshot.XXXXXX
    sh desk/wayland/scripts/install.sh uninstall

Replace the snapshot name with a real one printed by status. Rollback restores
a copy and retains both the source backup and any superseded configuration.
Inspect and manually clear a stale lock only after confirming no installer is
running. On a hard crash between renames, the snapshot remains available;
use rollback after inspecting the lock and target. Backups are not pruned.

## Validation

    python3 desk/wayland/tests/test_prototype.py

Eight offline tests passed in the development workspace on 29 December 2026.
The tests use isolated temporary XDG paths and no real desktop configuration.
The branch-only offline CI definition is included; hosted execution is not
claimed here. Hyprland and Quickshell are absent locally; qmllint's executable
backend is also absent, so neither QML semantic validation nor visual/session
verification has been performed. This is not a security sandbox, screen locker
or production desktop; no portals, idle/lock, status bar, multi-monitor dock,
window tracking, wallpaper, notifications, or accessibility audit yet.

Manual acceptance before daily use:
- Verify Arch package versions and Lua config using Hyprland's config check.
- Launch in a spare VM/TTY; confirm first panel renders and all five domains
  switch workspaces; test keyboard navigation, focus release and no overlap.
- Expand every domain and application; compare 25 applications/125 operations
  with the web viewer; open each app demo with local server running.
- Test 800x600 and 1280x800, dark/light, keyboard and pointer operation.
- Confirm another normal Linux application opens, tiles, closes and survives
  dock failure; exit prototype, return to original session.
- Confirm lock/idle and portal integration before any daily-driver release.
- Benchmark idle PSS/CPU versus existing X11 Desk; no performance claim today.

API references:
- https://wiki.hypr.land/configuring/core/
- https://wiki.hypr.land/configuring/core/dispatchers/
- https://quickshell.org/docs/v0.3.2/types/Quickshell/PanelWindow/
- https://quickshell.org/docs/v0.3.2/types/Quickshell.Io/Process/

Repository licensing remains unresolved (see existing Desk and root README).
