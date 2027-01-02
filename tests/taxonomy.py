import json
import os
import sys
import subprocess
import runpy
import re
from pathlib import Path

registry = json.loads(Path('core/taxonomy.json').read_text(encoding='utf-8'))
assert registry['categories_version'] == 1
domains = registry['domains']
assert len(domains) == 5
labels = []
for domain in domains:
    labels.append(domain['name'])
    assert len(domain['categories']) == 5
    for category in domain['categories']:
        labels.append(category['name'])
        assert len(category['operations']) == 5
        labels.extend(category['operations'])
assert len(labels) == len(set(labels)) == 155
print('155 unique nodes validated')

apps = {c['name']: c for d in domains for c in d['categories']}


def validate(applications):
    for name, spec in applications.items():
        assert isinstance(spec['purpose'], str) and spec['purpose'].strip(), name
        assert spec['implementation'] in ('unverified', 'prototype', 'verified'), name
        for field in ('inputs', 'outputs', 'operations', 'dependencies'):
            values = spec[field]
            assert isinstance(values, list) and (values or field == 'dependencies'), (name, field)
            assert all(isinstance(v, str) and re.fullmatch('[a-z][a-z0-9_]*', v)
                       for v in values), (name, field)
            assert len(set(values)) == len(values), (name, field)
        assert set(spec['dependencies']) <= applications.keys(), name
    pending = set(applications)
    while pending:
        ready = {n for n in pending if pending.isdisjoint(applications[n]['dependencies'])}
        assert ready, f'Cyclic dependencies among {sorted(pending)}'
        pending -= ready


validate(apps)
print(f'{len(apps)} application specifications validated')

matrix = runpy.run_path("mytho/matrix.py")
page = matrix["PAGE"].read_text(encoding="utf-8")
assert matrix["updated"](page, domains) == page, "Run python3 mytho/matrix.py"
print("25 portfolio application labels match the taxonomy")

runpy.run_path("tests/cli.py", run_name="__main__")
runpy.run_path("tests/compare.py", run_name="__main__")
runpy.run_path("tests/assess.py", run_name="__main__")
runpy.run_path("tests/weigh.py", run_name="__main__")
runpy.run_path("tests/decide.py", run_name="__main__")
runpy.run_path("tests/review.py", run_name="__main__")
runpy.run_path("tests/choice.py", run_name="__main__")
runpy.run_path("tests/create.py", run_name="__main__")
runpy.run_path("tests/explore.py", run_name="__main__")
runpy.run_path("tests/inhabit.py", run_name="__main__")
runpy.run_path("tests/portfolio.py", run_name="__main__")
runpy.run_path("tests/store_batch.py", run_name="__main__")

runpy.run_path("tests/package_cli.py", run_name="__main__")

if os.name == "posix":
    subprocess.run(["sh", "tests/posix.sh"], check=True, timeout=30)

subprocess.run([sys.executable, "-I", "-S", "-B", "tests/deferred.py"], check=True, timeout=30)
