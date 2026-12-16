# Architecture

The [provisional taxonomy](../core/taxonomy.json) defines five domains. Each domain has a product name and five categories. Each category represents one proposed application with five operations. The 155 unique labels comprise five domains, 25 categories and 125 operations. Product names are aliases for display. The matrix describes scope, not release status.

## Application specifications

In [core/taxonomy.json](../core/taxonomy.json), each entry under `domains[].categories[]` is a proposed application. Its unique `name` is the identifier. The parent supplies the domain and product. The five operation names stay in the same record. `categories_version` identifies the record format.

| Field | Meaning |
| --- | --- |
| purpose | The job this application should perform. |
| inputs, outputs | Named data roles for the application as a whole. Individual operations may use a subset. Wire formats remain open. |
| operations | Five candidate actions. These names do not authorise execution. |
| dependencies | Required application IDs. An empty list means none declared. Optional presentation, external data and possible pipelines are excluded. |
| implementation | Unverified until there is evidence for a prototype or a verified implementation. |

For example, a caller could pass the ranking from weigh to decide as options. Either tool could also receive data from a file. This proposed exchange creates no required dependency. The [think staging note](../think/readme.md) describes intended release contents. No executable for think was verified in this checkout.

To inspect one proposal from the repository root, run

```sh
python3 -c 'import json; print(json.dumps(next(c for d in json.load(open("core/taxonomy.json"))["domains"] for c in d["categories"] if c["name"] == "plan"), indent=2))'
```

The [command-line contract](cli.md) defines record framing, exit codes and pipeline boundaries for these proposals.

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
