# mytho

Optional presentation files for anthro.software. The taxonomy viewer and command-line tools do not import this module. It adds no application to the 5 × 5 matrix.

## Use the styles

Link [design/style.css](design/style.css) for the full stylesheet. It includes global page styles. For colours, spacing and type sizes alone, link [parameters.css](design/core/parameters.css). Neither option loads portfolio data or JavaScript.

## Preview and verify

From the anthrosoftware root, run `python3 -m http.server 8000 --bind 127.0.0.1`. Open [the portfolio](http://127.0.0.1:8000/mytho/site/). Serve the parent directory so relative stylesheet imports resolve.

Run these checks from the repository root with Node.js 22 or later.

```sh
cd mytho/site
node --check src/app.js
node --check src/portfolio.js
node scripts/validate-portfolio.mjs
```

The [validation workflow](../.github/workflows/validate.yml) runs each engine separately on Ubuntu 24.04. To reproduce from `mytho/site` in a disposable checkout with Node.js 24, run the following. Playwright's `--with-deps` installs system dependencies and can require elevated privileges.

```sh
set -eu
npm install --no-save --package-lock=false --ignore-scripts playwright@1.56.1 axe-core@4.11.0
./node_modules/.bin/playwright install --with-deps chromium firefox webkit
for engine in chromium firefox webkit; do
  node scripts/browser-portfolio.mjs "$engine"
done
```

Omitting the engine selects Chromium. The test reads the repository taxonomy and serves the integrated Mytho directory over loopback. It checks five viewports per engine, including the changelog and the development matrix in both themes. See the [Linux and browser evidence](../docs/linux-browsers.md) for the tested revisions and scope.

The [desktop device and accessibility review](../docs/mytho-device-review.md) covers native macOS Safari, the interactive Edge keyboard and zoom checks, and their limitations.

See the [screen reader evidence](../docs/mytho-screen-readers.md) for Windows NVDA, macOS VoiceOver and the initial Android keyboard checks. The [mobile test record](../docs/mytho-mobile.md) covers iOS Simulator, VoiceOver, Android TalkBack gestures, rotation and filter announcements.

## Data refresh

The portfolio reads local JSON snapshots. Historical links, metrics and assessment dates describe the original projects. They do not certify this copy.

From `mytho/site`, use `node scripts/generate-portfolio.mjs /path/to/nlhe-poker/changelog.json` to replace only poker entries from a local export. With no argument the snapshot stays unchanged. Run validation again and review the diff before committing. Record the source revision in the commit message.

Only the optional `node scripts/generate-metrics.mjs` command contacts GitHub for the original repositories. Normal use and structural tests require neither a token nor network access.

## Origin

Imported from [mythosoftware at ad64619](https://github.com/jonesydotexe/mythosoftware/tree/ad646190b948c0ea04d8f4891adcab87a97ee91d). The original repository retains its history, deployment and release notes. This DEV copy introduces no new licence or deployment.
