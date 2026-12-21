# anthro.software

**0.2.0-dev.1 · 25 command-line prototypes** · [CommonWorks registry](https://github.com/jonesydotexe/commonworks/blob/dev/manifest.toml)

## Play with all 25 prototypes

The DEV Pages build runs the original Python prototypes in your browser using Pyodide. Open `/demos/#weigh` on a staged site, change the travel priorities, then send the ranking to Decide and review your choice. See the [playground guide](demos/README.md) for static preview and native runner instructions.

## Try the five-domain workflow

Run `python3 examples/route.py --minutes 15` from the checkout. The [package guide](docs/package.md) explains the synthetic trip, local ZIP build and clean-install checks. No application installation is needed.

## Getting started

The [command guide](docs/commands.md) covers all 25 applications and 125 operations. Run `python3 tests/portfolio.py --examples` for one JSON example per operation. The prototypes work offline with Python 3.11 or later.

The desk tools model sessions, collections and layouts in memory. They do not control the host desktop. The knowledge tools work only with supplied evidence.

[assess](docs/assess.md) checks numeric observations against limits. [compare](docs/compare.md) compares keyed collections. [weigh](docs/weigh.md) ranks options by explicit criterion weights. [decide](docs/decide.md) records choices and deferrals. [review](docs/review.md) compares those decisions with reported outcomes. With Python 3.11 or later, run this from the repository root in a POSIX shell.

```sh
printf '%s\n' '{"match_key":"id","records":[[{"id":1}],[{"id":1},{"id":2}]]}' |
  python3 anthro compare contrast
```

Expected result is `{"differences":{"added":[2],"removed":[],"changed":[]}}`.

The [browser app](app.js) renders domains from the [local taxonomy](core/taxonomy.json). Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and open [the local preview](http://127.0.0.1:8000/). Check that the domain list appears.

## Adventure

[create](docs/create.md) generates reproducible world descriptions and connected maps from a brief and optional constraints. [explore](docs/explore.md) traverses those maps. [inhabit](docs/inhabit.md) applies participant actions one turn at a time.

[simulate and portray](docs/commands.md#adventure) add seeded numeric trials and map representations.

## Choice integration

Run `python3 tests/choice.py` to exercise all five commands together. The [audit](docs/choice.md) explains how the example handles missing evidence and failed streams.

## Optional presentation

[mytho](mytho/readme.md) contains reusable CSS and a separate [portfolio preview](http://127.0.0.1:8000/mytho/site/). Both use the same local server as the viewer. The portfolio reads checked-in data snapshots.

## Performance and portability

See the [benchmark and migration assessment](docs/performance.md). Run `python3 scripts/benchmark.py` to measure the CLI on your machine.

## Verification

Run `node --check app.js` and `python3 tests/taxonomy.py` from the repository root. Run `python3 tests/portfolio.py --replay` for an additional subprocess pass. See the [validation workflow](.github/workflows/validate.yml). The proposed ROSE vocabulary input is outside the current viewer.

Keep changes on `dev`. Merging into `main` requires explicit approval.

## Licence

No repository licence file was found in this revision. Reuse terms remain unresolved.
