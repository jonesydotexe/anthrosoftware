# Architecture

The [provisional taxonomy](../core/taxonomy.json) defines five domains. Each domain has a product name and five categories. Each category represents one application with five operations. The 155 unique labels comprise five domains, 25 categories and 125 operations. Product names are aliases for display. All 25 identifiers have [CLI prototypes](commands.md). This is a DEV inventory.

## Application specifications

In [core/taxonomy.json](../core/taxonomy.json), each entry under `domains[].categories[]` is a CLI prototype. Its unique `name` is the identifier. The parent supplies the domain and product. The five operation names stay in the same record. `categories_version` identifies the record format.

| Field | Meaning |
| --- | --- |
| purpose | The job this application should perform. |
| inputs, outputs | Named data roles for the application as a whole. Individual operations may use a subset. See the command guide for input formats. |
| operations | Five supported actions. These names do not authorise execution. |
| dependencies | Required application IDs. An empty list means none declared. Optional presentation, external data and possible pipelines are excluded. |
| implementation | Prototype means executable locally with example tests. It carries no release certification. |

For example, a caller could pass the ranking from weigh to decide as options. Either tool could also receive data from a file. This proposed exchange creates no required dependency. The [think staging note](../think/readme.md) describes intended release contents. The CLI think prototype organises notes separately from the staged ROSE release.

To inspect one application from the repository root, run

```sh
python3 -c 'import json; print(json.dumps(next(c for d in json.load(open("core/taxonomy.json"))["domains"] for c in d["categories"] if c["name"] == "plan"), indent=2))'
```

The [command-line contract](cli.md) defines record framing, exit codes and pipeline boundaries for these applications.

## Two views of one source

The root viewer reads the taxonomy at runtime and exposes operations under each category. The [mytho portfolio](../mytho/site/index.html#development) shows all 25 category names as a static preview. After changing the taxonomy, run these commands from the repository root.

```sh
python3 mytho/matrix.py
python3 tests/taxonomy.py
```

The generator replaces only the marked matrix. Edit captions in the generator. The existing validation workflow checks the generated block. Serving the portfolio needs no Python process beyond any HTTP server you choose.

## Boundaries

[mytho](../mytho/readme.md) supplies optional presentation. Its design files and portfolio add no application slots. Headless tools should work without CSS, browser APIs or portfolio data. The poker example links to a separate product. The six heritage symbols remain historical classifications.

The web viewer provides navigation only. The Python launcher uses an explicit function registry. Native desktop execution, semantic pointers and ROSE input for complete remain proposals. Recover and verify the vocabulary before integration. No AI integration is enabled. Follow the [engineering standards](engineering-standards.md) for POSIX interfaces, Unix composition, portability and least privilege.
