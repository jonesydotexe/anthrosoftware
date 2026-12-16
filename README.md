# anthro.software

**DEV · Interactive taxonomy viewer** · [CommonWorks registry](https://github.com/jonesydotexe/commonworks/blob/dev/manifest.toml)

## Getting started

Human intent. Computational capability.

The [browser app](app.js) renders domains from the [local taxonomy](core/taxonomy.json). Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and open [the local preview](http://127.0.0.1:8000/). Check that the domain list appears.

## Optional presentation

[mytho](mytho/readme.md) contains reusable CSS and a separate [portfolio preview](http://127.0.0.1:8000/mytho/site/). Both use the same local server as the viewer. The portfolio reads checked-in data snapshots.

## Verification

Run `node --check app.js` and `python3 tests/taxonomy.py` from the repository root. These mirror the [validation workflow](.github/workflows/validate.yml). The proposed ROSE vocabulary input is outside the current viewer.

Keep changes on `dev`. Merging into `main` requires explicit approval.

## Licence

No repository licence file was found in this revision. Reuse terms remain unresolved.
