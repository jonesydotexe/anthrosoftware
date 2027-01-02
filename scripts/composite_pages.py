"""Build a reproducible, non-publishing union of the reviewed Hugo and app sites."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import posixpath
import re
import shutil
import subprocess
import tarfile
import tempfile
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

import pages

HUGO_SHA = '20e98a6017feb3361f7800555ca45c755be35741'
BASE = 'https://anthro.software/'
ALIAS = 'https://jonesydotexe.github.io/anthrosoftware/'
HUGO_FILES = frozenset({'index.html', 'demo/index.html', 'assets/site.css', 'registry/index.html',
    'docs/index.html', 'research/index.html', 'projects/index.html', 'applications/index.html'} |
    {f'docs/{slug}/index.html' for slug in ('overview', 'rulebook', 'glossary', 'roadmap', 'decisions',
     'changelog', 'business-model', 'legal-structure', 'constitution', 'economic-constitution')})
LANDINGS = {'demos/', 'apps/think/', 'dashboard/', 'mytho/site/', 'legacy.html'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory(root):
    result = {}
    for file in sorted(root.rglob('*')):
        if file.is_symlink() or not (file.is_file() or file.is_dir()):
            raise ValueError(f'Non-regular asset: {file}')
        if file.is_file():
            result[file.relative_to(root).as_posix()] = digest(file.read_bytes())
    return result


class Links(HTMLParser):
    def __init__(self, raw):
        super().__init__()
        self.links, self.ids, self.apps, self.ops = [], set(), [], []
        self.feed(raw)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'a' and 'href' in attrs:
            self.links.append(attrs['href'])
        if 'id' in attrs:
            self.ids.add(attrs['id'])
        if 'data-app' in attrs:
            self.apps.append(attrs['data-app'])
        if 'data-operation' in attrs:
            self.ops.append(attrs['data-operation'])


def compose(legacy, hugo, output):
    old, new = inventory(legacy), inventory(hugo)
    if set(new) != HUGO_FILES or set(old) & set(new) != {'index.html'} or 'legacy.html' in old:
        raise ValueError('Unexpected publication inventory or collision')
    output.mkdir()  # refuse any existing path
    for name in old:
        target = output / ('legacy.html' if name == 'index.html' else name)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(legacy / name, target)
    taxonomy = json.loads((legacy / 'core/taxonomy.json').read_bytes())
    apps = [a for d in taxonomy['domains'] for a in d['categories']]
    names = [a['name'] for a in apps]
    ops = [op for a in apps for op in a['operations']]
    if len(names) != 25 or len(ops) != 125 or len(set(names + ops)) != 150:
        raise ValueError('Unexpected application taxonomy')
    for name in new:
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        raw = (hugo / name).read_bytes()
        if name == 'index.html':
            marker = b'<p><a href="./applications/">Browse all 125 operations</a></p>'
            if raw.count(marker) != 1:
                raise ValueError('Hugo architecture entry changed')
            links = '<p><a href="./demos/">Application demos (JavaScript)</a> · <a href="./apps/think/">Think</a> · <a href="./dashboard/">Dashboard</a> · <a href="./mytho/site/">Mytho portfolio</a> · <a href="./legacy.html">Legacy homepage</a></p>'.encode()
            raw = raw.replace(marker, marker + links)
        if name == 'applications/index.html':
            # Only exact audited hrefs change; no application code or upstream source links.
            for route in [f'demos/#{n}' for n in names] + ['apps/think/', 'dashboard/', 'mytho/site/']:
                original = f'href="{ALIAS}{route}"'.encode()
                if raw.count(original) != 1:
                    raise ValueError(f'Missing or duplicate audited demo route: {route}')
                raw = raw.replace(original, f'href="../{route}"'.encode())
        target.write_bytes(raw)
    actual = inventory(output)
    if set(actual) != set(old) | set(new) | {'legacy.html'}:
        raise ValueError('Unexpected composite inventory')
    for name, value in old.items():
        if actual['legacy.html' if name == 'index.html' else name] != value:
            raise ValueError(f'Legacy asset changed: {name}')
    parsed = {n: Links((output / n).read_text()) for n in new if n.endswith('.html') and n != 'demo/index.html'}
    if parsed['applications/index.html'].apps != names or parsed['applications/index.html'].ops != ops:
        raise ValueError('Hugo application directory differs from canonical runtime taxonomy')
    if not {f'./{r}' for r in LANDINGS} <= set(parsed['index.html'].links):
        raise ValueError('Missing homepage application links')
    if not {f'../demos/#{n}' for n in names} <= set(parsed['applications/index.html'].links):
        raise ValueError('Missing same-origin demo route')
    for name, parser in parsed.items():
        for href in parser.links:
            u = urlsplit(href)
            if u.scheme == 'https' and not href.startswith(ALIAS):
                continue
            if u.scheme or u.netloc or u.path.startswith('/'):
                raise ValueError(f'Invalid local link: {name}: {href}')
            path = posixpath.normpath(posixpath.join(posixpath.dirname(name), unquote(u.path))) if u.path else name
            if u.path.endswith('/'):
                path = posixpath.normpath(posixpath.join(path, 'index.html'))
            if path not in actual or (u.fragment and path in parsed and unquote(u.fragment) not in parsed[path].ids):
                raise ValueError(f'Broken route: {name}: {href}')
    return actual


def check_source(source, legacy):
    sha = subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip()
    if sha != HUGO_SHA or subprocess.check_output(['git', '-C', str(source), 'status', '--porcelain', '--untracked-files=all']):
        raise ValueError('Hugo source must be the clean, reviewed commit')
    if (source / 'site/sources/anthro-taxonomy.json').read_bytes() != (legacy / 'core/taxonomy.json').read_bytes():
        raise ValueError('Canonical taxonomy drift: review new upstream snapshot')


def archive(public, review, legacy, revision):
    review.mkdir()
    path = review / 'artifact.tar'
    with tarfile.open(path, 'w', format=tarfile.GNU_FORMAT) as tar:
        for file in sorted(public.rglob('*')):
            info = tar.gettarinfo(str(file), arcname=file.relative_to(public).as_posix())
            info.uid = info.gid = info.mtime = 0
            info.uname = info.gname = ''
            info.mode = 0o755 if file.is_dir() else 0o644
            if file.is_file():
                with file.open('rb') as stream:
                    tar.addfile(info, stream)
            else:
                tar.addfile(info)
    record = {'revision': revision, 'hugo_revision': HUGO_SHA, 'base_url': BASE,
              'publication_authorised': False, 'archive_sha256': digest(path.read_bytes()),
              'legacy': inventory(legacy), 'public': inventory(public)}
    (review / 'review.json').write_text(json.dumps(record, indent=2, sort_keys=True) + '\n')
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hugo-source', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--review', type=Path, required=True)
    args = parser.parse_args()
    source, output, review = (p.resolve() for p in (args.hugo_source, args.output, args.review))
    if output.exists() or review.exists():
        raise ValueError('Choose fresh output and review paths')
    with tempfile.TemporaryDirectory(prefix='composite-') as tmp:
        root = Path(tmp)
        legacy, hugo = root / 'legacy', root / 'hugo'
        pages.stage(legacy)
        check_source(source, legacy)
        # Upstream builder verifies its 18 files and rebuilds for determinism.
        subprocess.run(['python3', '-I', str(source / 'tools/hugo_preview.py'), str(hugo)],
                       env={**os.environ, 'HUGO_BASEURL': BASE}, check=True)
        result = compose(legacy, hugo, output)
        legacy2 = root / 'legacy2'
        pages.stage(legacy2)
        if result != compose(legacy2, hugo, root / 'repeat'):
            raise ValueError('Composite not reproducible')
        revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
        record = archive(output, review, legacy, revision)
        repeat = archive(root / 'repeat', root / 'review2', legacy2, revision)
        if record != repeat:
            raise ValueError('Archive not reproducible')
        print(f'PASS: {len(record["legacy"])} legacy files, {len(result)} composite files; {record["archive_sha256"]}')


if __name__ == '__main__':
    main()
