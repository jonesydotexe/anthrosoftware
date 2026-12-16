# Architecture

The [provisional taxonomy](../core/taxonomy.json) defines five domains. Each domain has a product name and five categories. Each category represents one proposed application with five operations. The 155 unique labels comprise five domains, 25 categories and 125 operations. Product names are aliases for display. The matrix describes scope, not release status.

## Two views of one source

The root viewer reads the taxonomy at runtime and exposes operations under each category. The [mytho portfolio](../mytho/site/index.html#development) shows all 25 category names as a static preview. After changing the taxonomy, run these commands from the repository root.

```sh
python3 mytho/matrix.py
python3 tests/taxonomy.py
```

The generator replaces only the marked matrix. Edit captions in the generator. The existing validation workflow checks the generated block. Serving the portfolio needs no Python process beyond any HTTP server you choose.

## Boundaries

[mytho](../mytho/readme.md) supplies optional presentation. Its design files and portfolio add no application slots. Headless tools should work without CSS, browser APIs or portfolio data. The poker example links to a separate product. The six heritage symbols remain historical classifications.

The web viewer provides navigation only. Native Linux execution, a validated command registry, semantic pointers and ROSE input for complete remain proposals. Recover and verify the vocabulary before integration. No AI integration is enabled. Follow the [engineering standards](engineering-standards.md) for POSIX interfaces, Unix composition, portability and least privilege.
