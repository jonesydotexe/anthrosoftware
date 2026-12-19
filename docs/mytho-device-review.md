# Mytho desktop device and accessibility review

18 December 2026 · AnthroSoftware dev · Integrated portfolio under `mytho/site`

## Interactive review on a physical laptop

Windows reported a Dell Latitude E6440. The installed Edge binary reported 159.0.4402.55. The review used a live Edge guest window on that host, a 1920 × 1040 window capture, and local HTTP. An agent sent keyboard input interactively and inspected screenshots and the Windows accessibility tree. This was a targeted review without a human participant or screen reader audio.

| Check | Observation and disposition |
| --- | --- |
| Options at 400% zoom | At the original revision, three rows of sticky navigation obscured the focused representation control. After the fix, the menu scrolled away and the Discrete button and focus outline were visible. |
| Appearance | Space switched themes. Previously the pressed button said “dark mode” while light mode was active. Its name now stays “light mode” and the pressed state tracks the selection. |
| Navigation mode | Shift+Tab and Tab moved between Continuous and Discrete. Space selected continuous composition. Enter restored discrete navigation. The accessibility tree showed the corresponding description each time. |
| Changelog | After resetting zoom, reverse traversal and Enter opened Changelog. Tab reached the named project and category combo boxes. Typing N selected nlhe.poker, then S selected security in the second control. The same status node reported 107, 102 and 0 entries. Home restored all categories and 102 entries. Tab and Enter expanded a record and exposed validation and limitations text. |

To repeat, [serve the portfolio locally](../mytho/readme.md#preview-and-verify), open Options, zoom to 400%, then tab from Light mode through Continuous and Discrete and back. Verify visible focus in both themes. Repeat the filter sequence above at normal zoom. Counts depend on the data snapshot. The accessibility tree exposed a status role for results. Actual spoken announcements remain unverified.

## Native desktop Safari

[The Safari job on 59d7cf2](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50323731859/job/155233029230) reported macOS 15.8.3, Safari 27.2 (20625.2.8.18.4) and a 1024 × 709 CSS viewport. Apple's installed safaridriver started Safari on a hosted Mac runner. Both theme matrices matched the 25 ordered labels. Section navigation, horizontal overflow checks on visited sections, audit disclosure and project and category filtering passed. This job uses Selenium 4.34.2 and has no Playwright fallback.

To repeat on a Mac configured for Safari WebDriver, install Selenium 4.34.2 in a Python 3.12 virtual environment. Run `python mytho/site/scripts/safari.py` from the checkout root. The script serves the integrated directory on a temporary loopback port. The [workflow](../.github/workflows/validate.yml) enables WebDriver on the disposable runner.

## Regression evidence

- [The WebKit run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50323731859/job/155233029861) passed all five standard viewports but failed the additional keyboard check. On local Playwright WebKit 26.0 the first Tab placed Continuous at y=268–315 with only 239 CSS pixels of height. After 500 ms it was still below the viewport.
- The focus handler now centres an off-screen keyboard target on the next frame if it still holds focus. A local repeat measured y=96–143. The final regression waits for visible focus on Light mode before Tab, Tab and Shift+Tab. Each stop must own focus, fit vertically and win a centre-point hit test. Four consecutive local WebKit checks passed at 475 × 239. This viewport approximates zoom. The separate live Edge review above used browser zoom.
- The [Linux viewer positive control](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50322401307/job/155228389500) recorded only release events. Waiting for a harmless root property notification from xev replaced the fixed startup delay. The [repeat](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50323731859/job/155233029702) passed both positive and view-only checks without changing the desktop service.

The Edge review and linked Safari run cover 59d7cf2 before the additional WebKit focus correction. The [dev workflow history](https://github.com/jonesydotexe/anthrosoftware/actions/workflows/validate.yml?query=branch%3Adev) records subsequent runs by commit. The independent MythoSoftware repository was outside the change set.

## Coverage limits

No physical phone or tablet was connected. Mobile Safari, Android touch input, rotation, on-screen keyboards and VoiceOver, TalkBack or NVDA speech remain unverified. This review does not establish site-wide accessibility conformance.
