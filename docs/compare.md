# compare · DEV prototype

Run `python3 anthro compare OPERATION` from the repository root or use the launcher's absolute path. On Unix with Python 3.11+ in PATH, use `./anthro compare OPERATION`. No installation, network, external packages or browser required.

Each [stream record](cli.md) has exactly two fields. Set `match_key` to a nonempty top-level field name and `records` to two arrays of objects in left, right order. Each identifier must be a nonempty string or JSON integer. Strings are case sensitive. The number 1 and the string "1" are different keys. Missing, null, boolean, fractional and duplicate identifiers within either side fail with exit 3. Empty collections are valid.

| Operation | Result |
| --- | --- |
| match | `matches` lists keys on both sides, including changed rows. |
| contrast | `differences` groups keys into added, removed and changed, from left to right. |
| distinguish | `differences` lists changed shared keys with their sorted top-level field names. |
| test | `matches` is true if both keyed collections are equal. A false result still exits 0. |
| eliminate | `differences` lists left keys absent from the right. No data is deleted. |

Keys retain left order, except added keys follow right order. Row order and object member order do not affect equality. Nested array order matters. Numeric values compare by value, booleans are distinct from numbers, and missing fields differ from null. Each record fits in memory independently.

## Example

```sh
printf '%s\n' '{"match_key":"id","records":[[{"id":"a","rank":2}],[{"id":"a","rank":3}]]}' |
  python3 anthro compare distinguish
```

Expected output is `{"differences":[{"key":"a","fields":["rank"]}]}`.

Run `python3 tests/compare.py` for subprocess tests or `python3 tests/taxonomy.py` for the full suite. The prototype uses Python's standard library for JSON, decimal comparison and portable stream handling.
