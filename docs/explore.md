# explore · DEV prototype

From a checkout with Python 3.11 or later, pipe a [create](create.md) map into discover. Both commands run offline using the standard library.

```sh
printf '%s\n' '{"brief":"Library","constraints":{"layout":"ring","count":4}}' |
  python3 anthro create build |
  python3 anthro explore discover
```

Expected output is `{"reachable_places":["p1","p2","p4","p3"]}`.

## Record format

Every record needs a world_specification containing 1–64 places with distinct nonblank string IDs and an array of undirected links. Each link is a pair of existing IDs. Duplicate links and self-links are invalid. Optional place names and events must be nonblank strings. Use the embedded starting_point or override it at the top level. IDs are case sensitive.

| Operation | Additional top-level inputs | Result |
| --- | --- | --- |
| discover | None | Reachable IDs in breadth-first order, including the start |
| navigate | target | One shortest path including both endpoints, or an empty paths array for an unreachable place |
| search | query | Reachable IDs and corresponding shortest paths for case-insensitive substring matches in IDs, names or events |
| investigate | None | Reachable place records with ID, distance in edges and neighbour IDs |
| wander | Optional steps and seed | One repeatable walk, stopping early at an isolated start |

Equal-length routes use the first path discovered with neighbours sorted by Unicode code point. Unknown targets fail validation. Walks may revisit places. Steps default to 5 and must be integers from 0 through 256. The integer seed defaults to the world seed or zero.

For example, append a target to a map record to navigate.

```sh
printf '%s\n' '{"world_specification":{"places":[{"id":"A"},{"id":"B"}],"links":[["A","B"]],"starting_point":"B"},"target":"A"}' |
  python3 anthro explore navigate
```

Expected output is `{"paths":[["B","A"]]}`. See the [stream contract](cli.md) for failure handling. Run `python3 tests/explore.py` for focused checks or `python3 tests/taxonomy.py` for all tests.
