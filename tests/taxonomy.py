import json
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
