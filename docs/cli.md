# Command-line contract v1 (DEV)

The proposed invocation is `anthro APP OPERATION`. The names are literal identifiers from [the taxonomy](../core/taxonomy.json). For example, `anthro plan schedule` selects schedule under plan. A single command name avoids collisions with existing utilities and shell built-ins. Extra operands and unknown pairs are usage errors. The [assess](assess.md), [compare](compare.md), [weigh](weigh.md), [decide](decide.md), [review](review.md), [create](create.md), [explore](explore.md) and [inhabit](inhabit.md) prototypes run from a checkout. Other application names, including plan, are available only to the contract checker.

## Streams

Use standard input and standard output with POSIX shell pipes or redirection. Each record is one nonempty UTF-8 JSON object followed by LF. Escape embedded line breaks. Exclude byte order marks, raw CR, duplicate keys at any depth, NaN and infinity. Empty streams succeed without output. Blank lines are invalid.

Top-level keys are a nonempty subset of the selected application's input or output roles. Values are JSON data. Each implementation must specify required roles, types and constraints per operation before release. Never evaluate records as commands. The checker verifies structure only.

Process records in order. Emit one result per successful record, using arrays for multiple matches. Stop at the first error. Earlier results remain valid. Send diagnostics to standard error without copying payloads. Include the application, operation and one-based record number for data errors. No prompts, colour codes or logs belong on standard output.

| Exit | Meaning |
| --- | --- |
| 0 | All records processed |
| 1 | Runtime, registry or I/O failure |
| 2 | Invalid arguments or unknown application and operation pair |
| 3 | Invalid record or failed input validation |

## Try the checker

Run these examples from the repository root with Python 3.11 or later. The [checker](../tools/check-cli.py) uses only the standard library and passes valid bytes through unchanged. It never invokes the named operation.

```sh
printf '%s\n' '{"tasks":["draft"],"resources":[],"constraints":[]}' |
  python3 tools/check-cli.py inputs plan schedule
```

A direct pipe requires compatible roles and values. To use weigh's ranking as decide's options, map the field explicitly. This example uses synthetic output and checks both sides. The adapter reads one record per line.

```sh
printf '%s\n' '{"ranking":["A","B"]}' |
  python3 tools/check-cli.py outputs weigh rank |
  python3 -c 'import json,sys
for line in sys.stdin:
    print(json.dumps({"options": json.loads(line)["ranking"]}))' |
  python3 tools/check-cli.py inputs decide select
```

Expected output is `{"options": ["A", "B"]}`. A shell may report only the final stage's status. For failure-sensitive jobs, write intermediate results to private files and use `&&` to check each stage before consuming its output.

Run `python3 tests/taxonomy.py` to check the matrix and all stream interfaces. Run `python3 tests/cli.py` for the stream checks alone. These are development tools. Native POSIX portability remains unverified.
