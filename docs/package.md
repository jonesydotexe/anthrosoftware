# anthro CLI · 0.2.0-dev.1

This preview packages the 25 Python prototypes separately from the website and workstation pilot. Use Python 3.11 or later. The standard library is sufficient. The commands below use python3. On Windows use py -3 where appropriate.

## Try the extracted folder

From the directory containing anthro, run:

```sh
python3 examples/route.py --minutes 15
python3 tests/portfolio.py --examples
python3 tests/portfolio.py --replay
```

The [field trip](../examples/route.py) is synthetic. It builds a three-stop map, finds a path, schedules ten minutes per leg, checks the deadline, applies an explicit rule and writes a Markdown itinerary. Fifteen minutes produces a five-minute shortfall. Twenty fits exactly. The script checks each process before passing on its result. It offers no real-world route guidance.

The [command guide](commands.md) explains the record formats. Only the portfolio tests are included in the ZIP. Run the other regression scripts from a full checkout.

## Optional local session

From the extracted folder, run `python3 -m tools.session < core/session/demo.jsonl`.
The five synthetic requests end with a rejected request and a successful retry.
See the [session guide](../core/session/README.md) and [JSON schema](../core/session/v1.json).
Keep output private. Use a new session for each owner and workflow. Ending the process
discards in-memory results. Event eviction alone leaves the latest successful outputs in memory.

## Build from a checkout

```sh
python3 scripts/package_cli.py anthro-preview.zip
python3 tests/package_cli.py
```

The builder requires a new output path and prints a SHA-256 digest. It sorts file paths, normalises CRLF to LF, uses fixed dates and modes and stores entries without compression. Compare digests only for the same source revision. The test uses two new archives, extracts into a path containing spaces, and runs all operation examples and the field trip from outside the extracted folder.

This DEV snapshot has no release approval. It does not install anything or grant additional reuse rights.
