"""Negative tests for exact publication authorization and archive boundaries."""
from pathlib import Path
import hashlib
import io
import json
import sys
import tarfile
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import release_control as c

REV = 'a' * 40
DIGEST = 'b' * 64


class ReleaseControlTests(unittest.TestCase):
    def test_preflight(self):
        base = dict(event='workflow_dispatch', ref='refs/heads/main', protected='true',
                    attempt='1', publish='true', revision=REV, expected=REV, archive=DIGEST, current=REV,target='composite')
        c.preflight(**base)
        c.preflight(**(base | dict(publish='false', archive='')))
        for changes in (dict(event='push'), dict(event='pull_request'), dict(ref='refs/heads/dev'),
                        dict(ref='refs/tags/v1'), dict(protected='false'), dict(attempt='2'),
                        dict(publish='yes'), dict(expected='c'*40), dict(current='c'*40),
                        dict(archive=''), dict(archive='invalid'), dict(revision=''),dict(target='arbitrary')):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                c.preflight(**(base | changes))

    def test_authorization(self):
        base = dict(publish='true', revision=REV, digest=DIGEST, expected=DIGEST, approval=f'{REV}:composite:{DIGEST}',target='composite')
        c.authorize(**base)
        c.authorize(**(base | dict(target='legacy-rollback',approval=f'{REV}:legacy-rollback:{DIGEST}')))
        for changes in (dict(publish='false'),dict(approval=''),dict(approval='true'),
                        dict(approval=f'{"c"*40}:composite:{DIGEST}'),dict(target='legacy-rollback'),dict(expected='c'*64),
                        dict(digest='c'*64),dict(revision='')):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                c.authorize(**(base | changes))

    def fixture(self, path, mode='valid'):
        old = {'index.html': b'old', **{f'legacy/a{i}.txt': str(i).encode() for i in range(47)}}
        public = {('legacy.html' if name == 'index.html' else name): data for name,data in old.items()}
        public.update({name: name.encode() for name in c.HUGO_FILES})
        old_hash = {n:c.hash_bytes(raw) for n,raw in old.items()}
        hashes = {n:c.hash_bytes(raw) for n,raw in public.items()}
        lock = dict(files=old_hash, archive_sha256=c.hash_bytes(c.rollback_bytes(old)),
                    public_files=48, public_bytes=sum(map(len, old.values())),
                    directory_entries=len(c.directories(old))+1)
        lp = path/'lock.json';lp.write_text(json.dumps(lock))
        with tarfile.open(path/'artifact.tar','w') as tar:
            for name in sorted(c.directories(public)):
                item=tarfile.TarInfo(name);item.type=tarfile.DIRTYPE;item.mode=0o755;tar.addfile(item)
            for name,raw in sorted(public.items()):
                if mode == 'missing' and name == 'legacy.html':
                    continue
                item=tarfile.TarInfo(name);item.mode=0o644;item.size=len(raw)
                if mode == 'symlink' and name == 'legacy.html':
                    item.type=tarfile.SYMTYPE;item.linkname='index.html';item.size=0;tar.addfile(item)
                elif mode == 'changed' and name == 'legacy.html':
                    tar.addfile(item,io.BytesIO(b'bad'))
                else:
                    tar.addfile(item,io.BytesIO(raw))
            if mode in ('extra','traversal','duplicate'):
                item=tarfile.TarInfo({'extra':'private.json','traversal':'../outside','duplicate':'legacy.html'}[mode]);item.size=1
                tar.addfile(item,io.BytesIO(b'x'))
        digest=hashlib.sha256((path/'artifact.tar').read_bytes()).hexdigest()
        record=dict(revision=REV,archive_sha256=digest,publication_authorised=False,
                    base_url=c.BASE,hugo_revision=c.HUGO_SHA,legacy=old_hash,public=hashes)
        (path/'review.json').write_text(json.dumps(record))
        return lp,digest

    def test_archive(self):
        for mode in ('valid','extra','traversal','duplicate','symlink','changed','missing'):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as tmp:
                path=Path(tmp);lp,digest=self.fixture(path,mode)
                if mode=='valid':
                    c.verify(path,REV,digest,path/'rollback.tar',lp)
                    self.assertEqual(c.hash_bytes((path/'rollback.tar').read_bytes()),json.loads(lp.read_text())['archive_sha256'])
                    for rev,hash_ in (('c'*40,digest),(REV,DIGEST)):
                        with self.assertRaises(ValueError):c.verify(path,rev,hash_,lock_path=lp)
                else:
                    with self.assertRaises(ValueError):c.verify(path,REV,digest,lock_path=lp)


if __name__ == '__main__':
    unittest.main()
