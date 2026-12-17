#!/bin/sh
# Run from the repository root with a POSIX shell.
set -eu
export LC_ALL=C PYTHONDONTWRITEBYTECODE=1
test -x ./anthro
row='{"document":"2 3","instructions":{"operator":"sum"}}'
result=$(printf '%s\n%s\n' "$row" "$row" | ./anthro work calculate)
printf '%s\n' "$result" | python3 -I -S -c '
import sys,json
rows = [json.loads(line)["revised_document"] for line in sys.stdin]
if rows != ["5", "5"]:
    sys.exit(1)
'
code=0
./anthro unknown schedule </dev/null 2>/dev/null || code=$?
test "$code" = 2
code=0
printf '%s\n' '{}' | ./anthro plan schedule 2>/dev/null || code=$?
test "$code" = 3
echo "POSIX shell launcher, pipe and failure codes passed"
