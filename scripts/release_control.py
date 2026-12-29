"""Verify the reviewed archive, reconstruct rollback, and fail closed on publication."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import tarfile

from composite_pages import BASE, HUGO_SHA, HUGO_FILES

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / 'docs/web-017-rollback.json'
SHA = re.compile(r'[0-9a-f]{40}')
DIGEST = re.compile(r'[0-9a-f]{64}')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def hash_bytes(raw):
    return hashlib.sha256(raw).hexdigest()


def safe_path(name):
    p = PurePosixPath(name)
    return (name == p.as_posix() and not p.is_absolute()
            and all(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*', s) for s in p.parts))


def directories(files):
    return {p.as_posix() for name in files for p in PurePosixPath(name).parents if p.as_posix() != '.'}


def rollback_bytes(files):
    """Produce WEB-015's exact USTAR root + sorted dirs + sorted files, no extraction."""
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w', format=tarfile.USTAR_FORMAT) as tar:
        for name in ['.', *('./' + s for s in sorted(directories(files)))]:
            info = tarfile.TarInfo(name)
            info.type, info.mode = tarfile.DIRTYPE, 0o755
            tar.addfile(info)
        for name, raw in sorted(files.items()):
            info = tarfile.TarInfo('./' + name)
            info.mode, info.size = 0o644, len(raw)
            tar.addfile(info, io.BytesIO(raw))
    return output.getvalue()


def verify(review, revision, digest, rollback_output=None, lock_path=LOCK):
    require(SHA.fullmatch(revision) and DIGEST.fullmatch(digest), 'Invalid revision or digest')
    lock = json.loads(lock_path.read_text())
    record = json.loads((review / 'review.json').read_text())
    archive = (review / 'artifact.tar').read_bytes()
    require(record['revision'] == revision and record['archive_sha256'] == digest
            and hash_bytes(archive) == digest, 'Revision or archive digest mismatch')
    require(record['publication_authorised'] is False and record['base_url'] == BASE
            and record['hugo_revision'] == HUGO_SHA, 'Unexpected source or review state')
    old = lock['files']
    require(record['legacy'] == old and len(old) == lock['public_files'] == 48,
            'Legacy rollback inventory drift')
    public = record['public']
    require(set(public) == set(old) | HUGO_FILES | {'legacy.html'}
            and len(public) == 66 and all(safe_path(n) and DIGEST.fullmatch(h) for n,h in public.items()),
            'Unexpected public file inventory')
    file_data, seen = {}, set()
    expected_dirs = directories(public)
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:') as tar:
        for member in tar:
            name = member.name
            require(safe_path(name) and name not in seen and not member.pax_headers
                    and member.uid == member.gid == member.mtime == 0,
                    'Unsafe, duplicated or non-reproducible member')
            seen.add(name)
            if member.isdir():
                require(name in expected_dirs and member.mode == 0o755 and member.size == 0,
                        'Unexpected directory')
            else:
                require(member.isfile() and name in public and member.mode == 0o644,
                        'Unexpected file, link or special asset')
                raw = tar.extractfile(member).read()
                require(hash_bytes(raw) == public[name], 'File digest mismatch: ' + name)
                file_data[name] = raw
    require(set(file_data) == set(public) and seen == set(public) | expected_dirs, 'Missing member')
    rollback = {name: file_data['legacy.html' if name == 'index.html' else name] for name in old}
    require(all(hash_bytes(raw) == old[name] for name, raw in rollback.items())
            and sum(map(len,rollback.values())) == lock['public_bytes']
            and len(directories(rollback)) + 1 == lock['directory_entries'], 'Rollback bytes differ')
    raw = rollback_bytes(rollback)
    require(hash_bytes(raw) == lock['archive_sha256'], 'Rollback archive differs')
    if rollback_output:
        with rollback_output.open('xb') as f:
            f.write(raw)
    print(f'PASS: exact {len(public)}-file candidate {digest}; exact {len(old)}-file rollback {lock["archive_sha256"]}')


def preflight(event, ref, protected, attempt, publish, revision, expected, archive, current, target):
    require(event == 'workflow_dispatch' and ref == 'refs/heads/main' and protected == 'true',
            'Only a manual run on protected MAIN may stage a Pages release')
    require(target in ('composite', 'legacy-rollback'), 'Unknown release target')
    require(publish in ('true', 'false') and SHA.fullmatch(revision)
            and expected == revision == current, 'Invalid authorization or superseded MAIN')
    require(not archive or DIGEST.fullmatch(archive), 'Invalid expected archive SHA-256')
    if publish == 'true':
        require(attempt == '1' and DIGEST.fullmatch(archive),
                'Publication requires a fresh explicit dispatch and exact reviewed archive digest')


def authorize(publish, revision, digest, expected, approval, target):
    require(target in ('composite', 'legacy-rollback') and publish == 'true' and SHA.fullmatch(revision) and DIGEST.fullmatch(digest)
            and digest == expected and approval == f'{revision}:{target}:{digest}',
            'Publication denied: explicit owner environment authorization must match revision and archive')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='mode',required=True)
    v = sub.add_parser('verify')
    v.add_argument('review',type=Path); v.add_argument('revision'); v.add_argument('digest')
    v.add_argument('--rollback',type=Path)
    sub.add_parser('preflight')
    sub.add_parser('authorize')
    a = p.parse_args()
    if a.mode == 'verify':
        verify(a.review,a.revision,a.digest,a.rollback)
    else:
        preflight(os.environ['GITHUB_EVENT_NAME'],os.environ['GITHUB_REF'],os.environ['REF_PROTECTED'],
                  os.environ['GITHUB_RUN_ATTEMPT'],os.environ['PUBLISH'],os.environ['GITHUB_SHA'],
                  os.environ['EXPECTED_REVISION'],os.environ['EXPECTED_ARCHIVE'],os.environ['CURRENT_MAIN'],
                  os.environ['RELEASE_TARGET'])
        if a.mode == 'authorize':
            authorize(os.environ['PUBLISH'],os.environ['GITHUB_SHA'],os.environ['VERIFIED_ARCHIVE'],
                      os.environ['EXPECTED_ARCHIVE'],os.environ['RELEASE_APPROVAL'],os.environ['RELEASE_TARGET'])
        print('PASS: protected manual release controls')


if __name__ == '__main__':
    main()
