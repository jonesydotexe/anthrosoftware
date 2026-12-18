# Mytho screen reader evidence

18 December 2026 · AnthroSoftware dev · [Integrated portfolio](../mytho/readme.md)

## Desktop speech

[Run 50342447051](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50342447051) tested [37f9136](https://github.com/jonesydotexe/anthrosoftware/commit/37f9136419f27ce0b7f56a735995bf2f0168b998). Both jobs ran headed Chromium 141.0.7390.37 against the repository's loopback site. The Windows job used Guidepup's NVDA 2026.3.2 distribution on Windows Server 2025. The Mac job used system VoiceOver on macOS 15.8.3 arm64.

These are excerpts from the readers' captured phrases, including the activation and reverse-traversal checks. The complete records appear under “Verify screen reader phrases” in each job.

| Action | [NVDA](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50342447051/job/155298302127) | [macOS VoiceOver](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50342447051/job/155298301695) |
| --- | --- | --- |
| Focus theme | light mode, toggle button, not pressed | light mode toggle button |
| Press Space | pressed | selected light mode toggle button |
| Tab | continuous, toggle button, not pressed | continuous toggle button |
| Tab | discrete, toggle button, pressed | discrete selected toggle button |
| Shift+Tab | continuous, toggle button, not pressed | continuous toggle button |
| Focus project | project, combo box, all, collapsed | all project menu pop up collapsed button |
| Focus category | category, combo box, all, collapsed | all category menu pop up collapsed button |
| Filter nlhe.poker to security | 0 entries. security | security. 0 entries |

The [test](../mytho/site/scripts/readers.mjs) uses Guidepup 0.41.0 to capture speech for each action. It also checks the pressed state and rendered result count. Focus and select operations use Playwright, including programmatic filter selection. Tab, Shift+Tab and Space use keyboard events. No physical audio output, human listening evaluation or mobile gestures were assessed.

The [workflow](../.github/workflows/mytho-readers.yml) runs on dev pushes affecting the portfolio entry page, scripts under src, portfolio data, the reader test, design files or the workflow itself. Setup 0.30.0 provisions disposable desktops. The test uses a fresh browser with synthetic interactions and stops the reader at the end. For reproduction use the hosted workflow, since setup changes assistive technology settings.

[One earlier VoiceOver run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50341964827/job/155296602669) captured a usage hint without the control name after Shift+Tab. The revised test spaces VoiceOver interactions by 2.5 seconds, verifies actual focus and still requires the Continuous phrase. Both readers returned eight matching phrases on the linked revision. This does not establish reliability at every navigation speed.

## Android emulator

[TalkBack job 155300951332](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50343212803/job/155300951332) passed on [a43cfec](https://github.com/jonesydotexe/anthrosoftware/commit/a43cfec2615354d7252fb83f7e39be014966e9f0). The Android 14 API 34 Google APIs x86_64 emulator used the Pixel 6 profile with bundled Chrome 113.0.5672.136. The [workflow](../.github/workflows/mytho-android.yml) built the phone debug variant of [Google TalkBack TfPu_release_16_2](https://github.com/google/talkback/tree/229212fdf5842191d0a93fc95d9ca1423b346866). In that disposable checkout it enabled verbose logging and suppressed first-run training. No Google source or APK is included here.

The [test script](../mytho/site/scripts/talkback.sh) requires an exact name in a TalkBack speech fragment associated with TYPE_VIEW_ACCESSIBILITY_FOCUSED for each control. Each row below groups the observed fragments by utterance. The assertion covers names. States were inspected separately in the log.

| Control | Observed state | TalkBack utterance ID | Direction |
| --- | --- | --- | --- |
| continuous | Off | talkback_6 | Tab |
| discrete | On | talkback_8 | Tab |
| geometry guides | Off | talkback_10 | Tab |
| discrete | On | talkback_12 | Shift+Tab |
| continuous | Off | talkback_14 | Shift+Tab |
| light mode | Off | talkback_16 | Shift+Tab |

The [first emulator launch](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50338066193) could not find its device configuration. An explicit directory fixed discovery. A [subsequent attempt](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50339747063) encountered dependency rate limiting, then the reader's tutorial took focus. After disabling onboarding, the [forward-only test](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50341964848) missed Light mode. The final test walks back from Geometry guides and verifies all four labels across both directions. It does not establish that the first Tab always reaches Light mode.

The emulator used injected keys with audio disabled. The evidence concerns speech generated by the reader before synthesis. No touchscreen, sound quality, system-wide gesture behaviour or Android filter announcements were tested. The Android workflow runs on dev changes to the portfolio entry page, app.js, its workflow or test script. The portfolio source and design assets were identical across the linked desktop and Android test revisions.

## Follow-up focus regression

A [WebKit check](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50344706895/job/155306142115) found keyboard focus on Continuous at y=268–315 in a viewport only 239 CSS pixels high. The regression now forces a late scroll to Options after two animation frames. With the previous app.js this reproduced the same coordinates locally. The fix checks the focused control again after 250 ms and cancels the delayed check on further input. The new case passed 12 consecutive WebKit trials in separate pages and a Chromium check. The reader workflows also run when app.js changes.

## Repeat after the focus fix

The [Android repeat](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50345276769/job/155313608993) on 00441db captured all four control names with Chrome in front. The preceding attempt captured an Android launcher error dialog and was excluded. The [Windows reader](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50345276775/job/155308118589) passed. A [Mac repeat](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50345276775/job/155328511747) captured a startup hint without the theme name on first focus. The desktop test now establishes focus on the Options link before tabbing to Light mode. It checks both focus positions and still requires the name in the reader output.

## Physical handset coverage

No iPhone, iPad, Android handset or authenticated physical-device lab was available. iOS Safari with VoiceOver, Android Chrome on hardware, touch exploration, rotation and real audio output are unverified. The desktop and emulator records apply only to their named platforms. This is a focused regression test, not an accessibility certification.

For a future lab run, record the exact Git revision, phone model, OS, browser, screen reader version and language. Use a test profile without personal data. With the reader enabled, open Options, swipe through the controls and activate Light mode by double tap. Check that the name stays stable and the selected state changes. Reverse swipe between the representation controls. Rotate the phone and verify the focused item stays reachable. In Changelog, choose nlhe.poker and security, listen for the zero count, clear the category and open a disclosure. Record actual utterances, unexpected focus changes and any recovery steps separately for each device.
