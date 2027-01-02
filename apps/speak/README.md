# EXPRESS-002 · Speak

Run `python3 demos/serve.py` from the repository root, choose Speak and open
the workspace. The loopback runner calls the original Python CLI. Internet
access is unnecessary. Keep the runner open while composing.

The tab holds a single draft. Download text for just the edited message.
JSON also includes the original audience, intent and points, even if removed
from the visible draft. Review before sharing. A manually typed draft has
null source until composed. Closing or reloading loses in-memory edits.

## Contract and boundaries

Express owns Speak. The following CLI pairs identify existing operations.
All require a nonblank audience and intent. Optional context is a list of
nonblank strings. The form trims each entry and drops empty lines. Success
returns a local message string prefixed by the audience and a comma.

| CLI pair | Body | Exclusion |
|---|---|---|
| speak say | Intent then points | No delivery |
| speak ask | Points then a question | No Think investigation |
| speak answer | Intent then supplied answer or absence notice | No inference |
| speak tell | Intent then ordered numbered points | No Plan scheduling |
| speak discuss | Intent, bullets and feedback invitation | No Judge decision |

No storage service, external vocabulary or curriculum dependency.
The existing demo runner limits requests to 32 KiB. Rejected requests
preserve the draft. Browser checks in demos/browser_test.py cover all five
outputs, blank intent, busy runner, edit cancellation and both downloads.
Run python3 demos/test_demo.py for HTTP and access checks.

## Express register

Recall, Speak, Plan, Learn and Think remain M2. Speak adds a local graphical
workflow. Think's extended recovery remains subject to separate PR acceptance.
Next is Recall. Keep fuzzy discovery aligned with Think and Infrastructure.

Open limitations for EXPRESS-002 are physical touch and assistive technology
verification. JSON is an export only. Persistent recovery belongs with Act.
