# desk

Experimental Linux desktop session, independent of the existing in-memory desk command models. No changes to main or dev.

Target: Debian, X11, dwm; keyboard-first and mouse-complete. Tile by default, float by choice. Optional compositor and Nix deployment. Preserve upstream licences; original code licensing remains unresolved.

## Initial session

Install the required packages listed in manifest.toml using the distribution package manager. From an existing X session or nested test display with no other window manager, run `sh desk/session/start.sh`. Do not run inside an existing managed desktop. This is a baseline, not the finished visual design.

## Roadmap

0.0.2 session validation; 0.0.3 hybrid rules and geometry; 0.0.4 mouse controls; 0.0.5 theme and optional effects; 0.0.6 panel; 0.0.7 system controls; 0.0.8 deployment and recovery; 0.0.9 benchmarks; 0.1.0 daily-driver MVP.

No runtime or hardware validation yet. No upstream versions pinned yet.
