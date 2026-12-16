import json
import runpy
from pathlib import Path

domains = json.loads(Path('core/taxonomy.json').read_text())['domains']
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

matrix = runpy.run_path("mytho/matrix.py")
page = matrix["PAGE"].read_text(encoding="utf-8")
assert matrix["updated"](page, domains) == page, "Run python3 mytho/matrix.py"
print("25 portfolio application labels match the taxonomy")
