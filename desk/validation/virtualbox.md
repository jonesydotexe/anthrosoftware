# desk — VirtualBox acceptance gate

Status: **pending user VM results**. Automated Xvfb checks are not a substitute for a real LightDM login or graphics test.

Reference: Debian 13 amd64, XFCE/X11 with LightDM if installed, VirtualBox VMSVGA, 2 vCPU, 2–4 GiB RAM, 128 MiB video memory; 3D off initially. Keep a working XFCE session and a VM snapshot. Do not change the display manager or remove XFCE.

## 1. Preflight (from XFCE)

Extract the latest archive. From desk-alpha:

```sh
sh desk/deploy/debian/install.sh --install
python3 desk/deploy/debian/doctor.py --build build/dark
python3 desk/deploy/debian/login.py install --build build/dark
sudo python3 desk/deploy/debian/login.py register
python3 desk/deploy/debian/doctor.py
```

Pass: no FAIL lines; optional tools may warn. Ensure a fallback session exists. The doctor is read-only and performs static integrity/format checks, not a dynamic dependency or rendering test. Do not run it as sudo.

## 2. Native login

Save open work; log out of XFCE, select Desk (experimental) in the greeter and sign in.

| ID | Action | Expected | Result |
|---|---|---|---|
| L01 | Select Desk in greeter | native X11 desktop opens | Pending |
| L02 | Super+Enter and sidebar Terminal | both open inside desk | Pending |
| L03 | Super+Space and Apps | both open the same launcher; select xterm | Pending |
| L04 | Super+1 / Super+2 | workspace switches; windows don't launch accidentally | Pending |
| L05 | Open two terminals | tiled by default; switch Float and Tile | Pending |
| L06 | Toggle floating, move, resize, tile, float again | geometry restored | Pending |
| L07 | Browser, Files, editor | installed applications open correctly | Pending |
| L08 | Effects off, then on one at a time | no desktop loss or unusable input | Pending |
| L09 | Resize guest to 1280×800 or larger | bar and panel fit; windows accessible | Pending |
| L10 | Exit desk | greeter returns | Pending |
| L11 | Select XFCE | original desktop still works | Pending |
| L12 | Re-enter desk | no stale WM refusal, login loop or lost preferences | Pending |

Install optional apps with the opt-in --apps argument, and picom with --effects, before the relevant tests. Do not mark optional omissions as a pass.

## 3. Evidence

Inside desk, run:

```sh
deskctl status
deskctl measure
```

Record guest resolution, VirtualBox graphics settings, failed test IDs and exact errors. For enhanced, run deskctl profile enhanced then deskctl measure; restore with deskctl effects all off. Measurements are short desktop-only PSS and CPU samples, not complete VM memory use. Repeat with a typical workload. Do not publish logs containing usernames, home paths, authentication data or unrelated application content.

## 4. Recovery

If desk returns to the greeter, select XFCE. If unavailable, use a Linux virtual terminal (Ctrl+Alt+F3 in the guest; VirtualBox may require its Host key) or restore your VM snapshot. From a working shell under your normal account, use doctor.py again. Check the relevant lines of ~/.xsession-errors if present, and journalctl -b -u lightdm -n 80 if accessible; redact secrets before sharing.

To remove only the experimental session:
```sh
sudo python3 desk/deploy/debian/login.py unregister
python3 desk/deploy/debian/login.py uninstall
```

Do not restart the display manager mid-session. If a prior native release exists, login.py rollback switches the user's pointer without altering XFCE.

## 5. MVP gate

All L01–L12 must pass (or explicitly documented exceptions need approval), then complete seven ordinary days of use. No claims of physical compatibility, full mouse-complete controls or visual fidelity are made by this protocol.
