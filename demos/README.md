# Interactive demos

Open `/demos/` on the staged Pages site. The first demo loads about 12 MB of runtime files before compression. Look for **Python ready · in browser**. The site runs the same 25 Python prototypes on your device. No installation or account is required.

- In Weigh, adjust Speed and watch the rankings change. Send the ranking to Decide, mark a ride unavailable and review the choice against an outcome.
- **Try another** switches between examples. **Reset demo** restores the default controls. **Save run** downloads your inputs and results as JSON.
- **Inspect CLI inputs and results** shows the individual commands. The separate **All operations · JSON editor** includes all 125 registered operations.
- Use Ctrl+K to search. Share a demo with a link such as `/demos/#explore` or `/demos/#plan`. Links identify the app and omit your inputs.
- **Choice · decision workflow** compares suppliers. Think also links to its [standalone browser app](../apps/think/) with a separate storage policy.
- When **Demos available offline** appears, the browser has cached the application and runtime for this site. This requires service workers and storage on HTTPS or localhost. Clearing site data removes the cache. Other linked projects require their own connectivity.

## Showcase mode

Choose **Showcase** or open `/demos/#showcase` to start the automatic tour. Each prototype runs twice. Watch the original result, look for the changed inputs underlined in gold, then compare both outputs. A full pass takes about four minutes at 1× plus computation time.

Pause, replay, jump to a prototype or change speed from 0.5× to 4×. Turn on **Loop** for continuous playback. The timer stops while the tab is hidden. Opening the input and output details pauses playback. A call already in progress can finish while paused.

**Try in Playground** opens the most recently displayed result's inputs for editing. **Save tour results** downloads the latest completed pair per prototype, including the actual command arguments and outputs. Save before leaving Showcase. The tour starts fresh on entry.

Select **5 journeys** in Showcase or open `/demos/#showcase-journeys` for a continuous tour of all five stories. Watch a delay change the expedition verdict, a boat drop out of contention, a desk turn notes into a bulletin, a radio clue surface and a navigator practise recall. The tour runs 29 actions across all 25 prototypes in about four minutes at 1× plus computation time.

**What would you do?** appears once per journey. Pick the final walking pace, decide which boat needs repairs, choose the lead desk session, tune the radio or answer a recall question. Your choice runs immediately through the same Python workflow as a manual Journey. If you do nothing, the tour uses its original choice after 12 seconds at 1×. Playback speed scales the countdown. Pause or switch tabs to freeze it. You can choose while paused and resume when ready.

**What if?** shows your result alongside every other option at the end of each journey. If you let the timer choose, the first card shows the automatic result. Each alternative starts just before the decision and reruns the remaining actions through Python. Different choices can lead to the same result. At 1× the cards stay up for ten seconds. Pause for longer or open **Review completed comparisons** at the end of the tour.

Choose **Try another path** on an alternative card to start playback at that decision. The tour keeps the earlier actions and runs the selected choice and its remaining steps in Python. The new result becomes **Your choice** and the previous one is available to try again. During the tour, playback continues to the next journey. From the review, playback returns to the completed comparisons. Selecting a path starts playback even when paused.

**Save tour results** keeps your latest completed actions and calls separate from each alternative’s actions, steps and calls under `whatIf`. The saved actions record the question, default, actual input and whether the viewer or timer chose it.

Jump to any journey or replay it from the beginning. **Save tour results** includes the latest completed run of each journey, with form choices, actions, Python calls and results. **Try in Journey** opens the matching manual journey with your own progress intact. Switching tours clears the current tour's results.

## Journey mode

Choose **Journey** and switch between five scenarios. The counter counts distinct prototypes in the current runs. Decide appears in two journeys and counts once. Each step calls the original engine with the preceding results and any new choices. A check mark indicates a completed journey.

| Journey | Prototype order | What travels between steps |
| --- | --- | --- |
| Expedition · `#expedition` | Create → Explore → Plan → Assess → Decide → Inhabit → Portray → Review → Store | An island becomes a route, itinerary, decision, actual crossing and reviewed journal. |
| Supply · `#supply` | Simulate → Compare → Weigh → Decide | Projected stock determines eligibility. Rank the matching boats and try blocking the first choice. |
| Dispatch · `#dispatch` | Launch → Arrange → Command → Work | Active and open sessions become panels. Their positions order a batch of notes for the bulletin. |
| Signal · `#signal` | Connect → Relate → Verify → Infer | Join station reports, tune a channel, check the exact words and apply a rule to the cited sources. |
| Apprentice · `#apprentice` | Recall → Define → Think → Learn → Speak | A retrieved term becomes a contextual study card, recall attempt and draft with a review date. |

Append the hash to `/demos/` to open a scenario directly. Switching journeys retains completed actions on the current page. Undo or start over affects only the selected journey. Inspect inputs and outputs below each board. The Apprentice hides the log during the quiz to avoid revealing the answer. Download the report or journal before refreshing. No personal inputs are stored in the offline cache.

### The Expedition

Try the coastal trail to Beacon at ten minutes per leg with a 25-minute deadline. Defer, revise the pace to five minutes per leg and check the same deadline again. Inhabit moves your guide one stop at a time. Enter the time taken on each leg, including delays. Portray replays the places you actually visited. Review checks the arrival against your decision and the new assessment of elapsed time. Store saves and reads back the field journal for download.

Replanning drops dependent results. Switching to Playground and back keeps completed actions in this tab.

## How it works

The Pages build packages the reviewed Python modules, launcher and taxonomy from the same Git commit. It verifies the pinned Pyodide archive before copying five runtime assets to the site. See [runtime notices](runtime-notices.md). The service worker checks asset hashes before activating a new cache. It caches only the demo files and taxonomy. Inputs stay in the browser.

The Web Worker invokes the launcher's registered handler through the original stream validator. It receives JSON as data. The browser does not start a shell, contact a Python API or execute user-supplied code. Desk models sessions and files in memory.

## Development

To reproduce Pages from the repository root with Git, Node.js and Python 3.11+, use a fresh output directory. The build stages committed files from HEAD. Set `PYODIDE_TGZ` to an existing copy of the pinned npm archive to build without downloading it.

```sh
python3 scripts/pages.py ../pages-preview
python3 -m http.server 8176 --bind 127.0.0.1 --directory ../pages-preview
```

Open [the static preview](http://127.0.0.1:8176/demos/). Serving the raw checkout skips generation of the runtime and engine bundle.

For native CLI development, `python3 demos/serve.py` starts the private loopback runner on port 8174. It supports the same controls and JSON editor. Keep that server private. Stop it with Ctrl+C.

## Verification

With the Playwright and Chromium versions from the demo acceptance workflow installed, run `python3 demos/browser_test.py`. It stages Pages under a project prefix, compares one registered example per operation against a fresh native CLI process, tests offline reload, checks all 25 interactive examples and repeats UI checks on the private runner. The committed example inputs must match `python3 tests/portfolio.py --examples`. Use `python3 demos/test_demo.py` for the native HTTP interface and access checks.
