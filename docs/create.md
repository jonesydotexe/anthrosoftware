# create · DEV prototype

Generate a small world specification locally with Python 3.11 or later. Run from the checkout.

```sh
printf '%s\n' '{"brief":"A floating library","constraints":{"seed":7,"layout":"ring","names":["Port","Café","Bridge"]}}' |
  python3 anthro create generate
```

The three places form a loop from Port through Café and Bridge back to Port. Each operation takes the same input independently. Choose how much detail to emit.

| Operation | Last step included |
| --- | --- |
| invent | Produce a title and premise from the brief and a small phrase bank. |
| design | Assign ordered place IDs, a layout and a starting point. |
| compose | Attach supplied names or generate unique labels. |
| build | Connect the places with undirected links. |
| generate | Add one event prompt per place. |

## Input

Each [record](cli.md) needs a nonblank brief of up to 512 characters. Optional constraints are validated at every stage.

- `count` defaults to five or the number of supplied names. The range is 1–64.
- `layout` defaults to chain. A chain joins consecutive IDs. A star joins every other place to p1. A ring closes a chain and requires at least three places.
- `names` is an ordered list of unique, case-sensitive strings, 1–80 characters each without surrounding whitespace. An empty list requests generated labels. Otherwise its length must match count.
- `seed` is an integer, default zero. A fixed hash of the seed, brief and field label selects phrases. The same inputs reproduce the same result with this implementation. Different seeds may select the same phrase.

## Output

The single output field `world_specification` holds version 1 of the draft and its stage. For build and generate, each link is a pair of place IDs. Read each pair in either direction. A one-place world has no links. The starting point is p1. A future explore adapter can copy starting_point alongside world_specification.

This prototype uses the brief as supplied text and a source of deterministic variation. It does not interpret prose constraints, simulate events or render a game. Run `python3 tests/create.py` for focused checks or `python3 tests/taxonomy.py` for the full suite.
