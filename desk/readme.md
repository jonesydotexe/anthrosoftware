# desk

Experimental native Linux/X11 desktop session on fork/desk. Existing anthro.software desk models remain separate.

## Try the baseline

On Debian 13, preview the package commands with `sh desk/deploy/debian/install.sh`. Install only if desired using `sh desk/deploy/debian/install.sh --install`. From an existing X11 desktop:

```sh
sh desk/session/nested.sh --terminal
```

Close the Xephyr window or interrupt the command to clean up the nested X server. The nested display uses its own Xauthority cookie and effect preferences. This is display isolation, **not a security sandbox**: applications still run with your account permissions. No host desktop files are changed. For a standalone session, use `sh desk/session/start.sh --terminal` on an unused, authenticated X display. The launcher refuses a registered WM; dwm also enforces exclusive WM ownership. It does not change your login screen.

Stock dwm provides tiled, floating and monocle layouts, workspaces, mouse moving and resizing. Its distribution-specific default shortcuts apply until the custom build is installed. See `man dwm`. The baseline uses xterm, dmenu and the dark mytho background; it is not yet the approved mockup.

## Optional visual effects

Install picom separately with `sh desk/deploy/debian/install.sh --effects`. Picom 12+ is required for these profiles. Within a desk terminal:

```sh
deskctl status
deskctl effects corners on
deskctl effects shadows on
deskctl effects animations on
deskctl profile enhanced
deskctl effects all off
```

Use profile standard or minimal for no compositor. These two profiles currently differ only in intended future panel settings. The compositor starts only when an effect is enabled, runs under session supervision, and stops when all are disabled. It is restarted on a configuration change, so brief visual flicker is possible. Effects apply only to normal/dialog windows; fullscreen and geometry animation are excluded. No blur. No GPU requirement. A failed compositor leaves the WM running. Status separates requested settings from observed compositor liveness; it cannot prove visual rendering. Preferences are saved under `$XDG_CONFIG_HOME/desk/effects.json` (default ~/.config/desk); nested preferences are temporary.

## Development

`make -C desk test` runs offline unit and syntax checks. `sh desk/session/nested.sh --headless` uses Xvfb. Package versions are distribution-managed, not locked; reproducible Nix packaging is deferred. Reference: Debian trixie dwm package, picom 12.5 manpage: https://manpages.debian.org/trixie/picom/picom.1.en.html

## Roadmap / status

- 0.0.2: nested X11, baseline session, dependency installer, automated checks implemented; packaged baseline passed under Debian 13 Xvfb; custom build validation pending.
- 0.0.3: custom dwm hybrid geometry and rules.
- 0.0.4: mouse controls.
- 0.0.5: theme and optional effects; compositor lifecycle passed under Xvfb, visual rendering validation pending.
- 0.0.6: optional single-monitor sidebar implemented; 0.0.7: basic system menu; 0.0.8: user-local installation/recovery implemented; 0.0.9: benchmarks in progress; 0.1.0: personal daily-driver MVP after seven days of use.

Original code licensing remains unresolved; upstream packages retain their own licences. No merge to main or dev.

## Custom dwm build (experimental)

Obtain the 6.5 upstream or Debian source (retain its LICENSE). Install build dependencies `build-essential libx11-dev libxft-dev libxinerama-dev`. Then from the anthrosoftware root:

```sh
python3 desk/config/dwm/build.py /path/to/dwm-6.5 /tmp/desk-dwm --theme dark
sh desk/session/nested.sh --wm /tmp/desk-dwm/dwm --terminal
```

Build uses canonical mytho CSS tokens and does not overwrite the original source or the packaged window manager. Rebuild with `--theme light` into a different output to switch themes. Runtime theme switching is not yet implemented.

Custom controls: Super+Space apps, Super+Enter terminal, Super+P native menu, Super+1–9 tags, Super+T/F/M layouts, Super+Shift+Space toggle floating, Super+arrows move, Super+Shift+arrows resize, Super+Q close, Super+Shift+Q exit. Click a tag or layout label, click the right-hand status label for the menu, middle-click the window title to toggle float, Super+left/right drag to move/resize. Floating geometry is stored on the client window during explicit tile/float switches and restored with monitor bounds; closing the window naturally removes the property. Native dialogs/picture-in-picture may float. Title bars, per-workspace layouts, scratchpad and complete pointer-only window controls remain outstanding.

The custom header compiled and passed the hybrid/geometry and picom lifecycle smoke checks on Debian 13 (GitHub Actions run 49947275149). Test on your own hardware in a nested session before replacing your desktop.

The branch-only CI workflow attempts a Debian 13 packaged session, a source build of dwm 6.5-1 from Debian's signed package indexes, keyboard/geometry smoke checks, and picom startup/stop tests under Xvfb. It does not establish visual fidelity, hardware performance or daily-driver readiness.

Within a session, `deskctl measure` samples aggregate PSS and CPU of the supervisor, window manager and any managed compositor. CPU percentage refers to one logical core. X server, applications and OS are excluded. This is a short sample, not a performance guarantee. The native application menu also offers system controls; PipeWire volume requires wpctl, NetworkManager configuration requires nmtui, display view uses xrandr. No system-control utility is automatically installed or elevated.

## User-local installation and rollback

From the repository root (as an ordinary desktop user, not sudo):
```sh
python3 desk/install.py install
~/.local/bin/desk-preview --terminal
python3 desk/install.py status
python3 desk/install.py rollback
python3 desk/install.py uninstall
```
The installer copies the runtime into a content-addressed release under ~/.local/share/desk. An atomic symlink sets the active release, and launchers are written only if absent or identical. Rollback needs two installed revisions. Uninstall removes desk launchers and active pointers but preserves release files, packages and effect preferences. No desktop login/default is changed. The custom dwm build remains separate; pass --wm /path/to/custom/dwm when launching.

## Native sidebar (opt-in experimental)

Rebuild custom dwm using the instructions above; its build produces a small Xlib/Xft panel alongside dwm. Launch with `sh desk/session/nested.sh --wm /tmp/desk-dwm/dwm --panel --terminal`. No compositor required. The custom WM reserves a 104-pixel left region on one monitor, and the panel exposes app launch, layout selection, explicit close and float controls, system menu and effects. Stock dwm is unchanged. Single-monitor only; test at 1280×800 or larger. The panel is supervised and measured, but if it crashes the reserved region persists until desk is relaunched without --panel. Actual responsive layout and titlebar mouse-only drag/resize remain pending.

Tiling uses 8-pixel gutters with no compositor. Theme tokens use canonical mytho neutral colours and the act/desk accent in core/taxonomy.json. The clock is updated once per minute. Stock dwm remains an independent fallback.

Latest verified panel run: https://github.com/jonesydotexe/anthrosoftware/actions/runs/49948144899. It measured 16,934 KiB PSS for custom dwm + supervisor + panel and 20,156 KiB with all effects enabled (2-second idle snapshot, 0.0% observed CPU of one core). No real hardware or animation quality validation yet.

For Debian 13 with deb-src enabled, the source-build helper removes the manual source-download step:
```sh
sh desk/deploy/debian/install.sh --build
sh desk/deploy/debian/build.sh dark
sh desk/session/nested.sh --wm "${XDG_DATA_HOME:-$HOME/.local/share}/desk-build/dark/dwm" --panel --terminal
```
The helper never enables a repository itself, never executes a downloaded arbitrary script, and refuses to overwrite an existing output. The independent light build uses the same commands with light instead of dark. The graphical Effects submenu allows each effect to be turned on or off separately.

Optional desktop applications: `sh desk/deploy/debian/install.sh --apps` installs Firefox ESR, nnn and PCManFM (not started in the background). The menu prefers Thunar when installed, then PCManFM and nnn. Exit desk is explicit and confirms before ending the managed session.

## Prebuilt trial artifact

The branch's CI publishes `desk-debian13-amd64-alpha.tar.gz` and an accompanying SHA-256 file after building and testing the packaged dark/light binaries. Retrieve it from the latest successful desk fork smoke action's Artifacts section, extract it, and follow readme.txt. The CI artifact is intended for Debian 13 amd64; it is not a stable release. Upstream source and LICENSE are included. Existing distro libraries still need installing; see the archive instructions.

## Native login alongside XFCE (experimental)

From the unpacked Debian 13 trial archive, or an equivalent checkout with a custom build:

```sh
sh desk/deploy/debian/install.sh --install
python3 desk/deploy/debian/login.py install --build build/dark
sudo python3 desk/deploy/debian/login.py register
```

For a source build use `--build "$HOME/.local/share/desk-build/dark"` instead. Log out of XFCE only after saving work. At an X11 display manager such as LightDM, select **Desk (experimental)** from the session chooser and sign in. XFCE is still available in the same chooser. The installer copies files and compiled binaries to a user-owned content-addressed release, and registration creates only /usr/local/bin/commonworks-desk-login and /usr/share/xsessions/commonworks-desk.desktop. It refuses to overwrite unrelated files and does not restart or reconfigure the display manager. No default session is set by the script; a greeter may remember a user's last selection. Desk needs the display manager's X11 session and authentication environment. The sidebar is enabled on a single sufficiently large display; other screens use dwm without the sidebar. CI exercises the registered native wrapper as an ordinary user on Xvfb; real LightDM login still requires VM validation.

To return, log out of desk using Super+Shift+Q or the confirmed sidebar exit, then select XFCE. To remove the test entry:
```sh
sudo python3 desk/deploy/debian/login.py unregister
python3 desk/deploy/debian/login.py uninstall
```
Unregister is system-wide; uninstall only clears this user's active native release pointers and retains the release files. `python3 desk/deploy/debian/login.py rollback` restores a previous native install when available. Do not remove XFCE during alpha testing.

The Apps sidebar, Super+Space and native application menu now share desk-launch. It discovers desktop entries when gtk-launch is available, otherwise lists executable names through dmenu, without shell evaluation. The Debian trial archive includes a checksum-pinned dmenu 5.3 build with the upstream fuzzy-match patch, its source, patch and licence. Both themes and native login prefer the bundled `desk-dmenu`; source-only builds can still fall back to stock dmenu. Type non-contiguous letters of an application name to find it. The same picker handles keyboard and sidebar launches. Build it independently with `python3 desk/launcher/build.py /path/to/build`. XFCE key grabs and shared application services can still complicate nested sessions; the new login option avoids relying on Xephyr for daily testing.

## Native readiness and VirtualBox acceptance

Run `python3 desk/deploy/debian/doctor.py --build build/dark` before native installation and `python3 desk/deploy/debian/doctor.py` after registration, as the normal user. It checks the reference OS, executable format, dependencies, active-release checksum, registration contents/modes and fallback session; it does not change the machine. `--json` provides a structured report. Follow [the VirtualBox acceptance gate](validation/virtualbox.md) for actual login and usability testing. A passing doctor report is not an MVP release.

## Daily-driver utilities (0.0.10-dev.1)

Install the optional Debian utility set using `sh desk/deploy/debian/install.sh --utilities`.
Use `sh desk/deploy/debian/utilities.sh --check` to simulate package resolution first.
Thunar, Mousepad and Firefox ESR are preferred where installed. Files falls back to
PCManFM or nnn; editor falls back to Vim. The existing Super+B bar toggle is preserved.

| Shortcut | Action |
|---|---|
| Super+E | Files |
| Super+Shift+E | Editor |
| Super+Shift+B | Browser |
| Print Screen | Current X11 display |
| Shift+Print Screen | Select a region |
| Alt+Print Screen | Focused window |

The System menu includes Utilities for editor and screenshot actions. Screenshots
are stored locally in the XDG Pictures/Screenshots directory (or ~/Pictures/Screenshots),
with private file permissions and unique names. Set an absolute DESK_SCREENSHOT_DIR
to override the destination; there is no automatic upload or clipboard copy.
A nested session captures its nested display, not the whole host.
Dunst, clipboard utilities, storage services, fonts and xsecurelock are installable
but their runtime configuration is not integrated yet. Automatic locking remains
disabled until native authentication/lock recovery is tested on a real guest.
