# MythoSoftware mobile accessibility checks

18 December 2026 · AnthroSoftware dev

## Android TalkBack

The [first gesture run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50381935878/job/155436788378) reproduced a filter failure on `821109b`. Choosing nlhe.poker caused TalkBack to announce record summaries including “main · v0.4.7 · 2026-12-09”. The result list and the count were both live regions. [22d398c](https://github.com/jonesydotexe/anthrosoftware/commit/22d398c5cde2ef6aa76cd71cee9d10525241922e) removed live announcements from the list and made the count a polite, atomic status. Individual records remain available for navigation.

The [corrected run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50382802662/job/155439819325) passed on an Android 14 API 34 Pixel 6 emulator with Chrome 113.0.5672.136 and the [TalkBack debug build](https://github.com/google/talkback/tree/229212fdf5842191d0a93fc95d9ca1423b346866). The harness logs reader output before synthesis. Audio was disabled.

| Action | Observed result |
| --- | --- |
| Tab to Continuous, then swipe right | TalkBack focus moved to “discrete” |
| Swipe left | TalkBack focus returned to “continuous” |
| Double tap | Continuous became pressed |
| Rotate to landscape, then portrait | Continuous stayed pressed. Viewport and document widths matched at 866 × 308 and 412 × 786 CSS pixels |
| Open Changelog | “107 entries” (`talkback_28`) |
| Select nlhe.poker | “102 entries” (`talkback_30`) |
| Select security | “0 entries” (`talkback_32`) |
| Clear category | “102 entries” (`talkback_34`) |

The [Android workflow](../.github/workflows/mytho-android.yml) runs [the harness](../mytho/site/scripts/talkback.sh) on a disposable emulator. [The test](../mytho/site/scripts/android.py) sends touchscreen contacts through emulator gRPC after keyboard positioning. It checks swipe targets against TalkBack focus events. It separately drives the HTML selects through Playwright and compares new reader announcements and the DOM count with the repository snapshot. This leaves touch exploration, native picker gestures and reader focus retention during rotation untested.

The [repeat on 146a358](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50383634629/job/155442769454) passed with stricter assertions. Continuous had to change from false to true, and only exact `TYPE_ANNOUNCEMENT` fragments counted for the three filter changes. The observed sequence was again 102, 0, 102.

## iPhone Simulator

The [iOS workflow](../.github/workflows/mytho-ios.yml) builds a [WKWebView test host](../mytho/ios/Host/Portfolio.swift) in Xcode 27.2. It serves the integrated portfolio over loopback and runs [XCTest](../mytho/ios/Tests/Reader.swift) on an iPhone 17 simulator with iOS 27.2. The control test and VoiceOver test have separate assertions.

On the [first run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50379392994/job/155427475659), WebKit exposed the pressed controls to XCTest as switches. The test now queries that role and waits for the page contents. On [22d398c](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50382802696/job/155439819244), Light mode activation and portrait → landscape → portrait passed. The reader test failed with “No speech available” from `currentSpeech()`. The revised test enables [Apple’s VoiceOver service](https://developer.apple.com/documentation/xcuiautomation/xcuivoiceoverservice) before launching the host and attempts forward navigation even if initial speech is unavailable.

**VoiceOver verification remains blocked.** [The navigation retry](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50384633756/job/155456055237) reported an enabled service but failed to send a forward command. A cold launch also timed out. The workflow now boots the selected simulator using simctl and launches the host before XCTest. The test includes a diagnostic screen containing only native SwiftUI controls.

The [4d22ad6 run](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50391634459/job/155470853115) passed the control and rotation test in 54.543 seconds. With the service enabled, four forward attempts on the native screen and four on Options failed with `AXVoiceOverAutomationErrorDomain Code=3` (“Failed to send moveForward command”). The native failure reproduces independently of the portfolio. No iOS reader utterance was obtained. Reverse navigation and the Changelog reader checks were never reached. The workflow reports failure and requires an environment where the native probe can navigate to investigate further. Re-run the iOS job there and retain its actual forward and backward utterances before claiming a pass.

Neither virtual device establishes physical handset behaviour, standalone iOS Safari behaviour or audible speech quality. See the [physical handset checklist](mytho-screen-readers.md#physical-handset-coverage).

## Desktop regression checks

On the site revision from 22d398c, [NVDA](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50382802617/job/155439819652) returned “0 entries. security” and [macOS VoiceOver](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50382802617/job/155441183440) began with “security. 0 entries.” The first macOS attempt timed out starting VoiceOver. The repeat passed without changing the site. [Browser checks](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50382802717) passed in Chromium, Firefox, WebKit and desktop Safari.
