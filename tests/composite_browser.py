"""Hosted root-path, Lynx and browser acceptance; never contacts production."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
from threading import Thread
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

def run(public, review):
    record = json.loads((review / 'review.json').read_text())
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(public)))
    Thread(target=server.serve_forever, daemon=True).start()
    root = f'http://127.0.0.1:{server.server_port}/'
    try:
        import hashlib
        for name, digest in record['public'].items():
            with urlopen(root + name, timeout=15) as response:
                assert hashlib.sha256(response.read()).hexdigest() == digest, name
        print(f'PASS HTTP byte verification: {len(record["public"])} files')
        taxonomy = json.loads((public / 'core/taxonomy.json').read_text())
        apps = [a['name'] for d in taxonomy['domains'] for a in d['categories']]
        pages = ['','registry/','applications/','projects/','research/','docs/']
        pages += [n[:-len('index.html')] for n in record['public'] if n.startswith('docs/') and n.count('/') == 2 and n.endswith('/index.html')]
        lynx = {}
        for route in pages + ['legacy.html','demos/','apps/think/','dashboard/','mytho/site/']:
            raw = subprocess.check_output(['lynx','-dump','-display_charset=UTF-8','-width=120',root + route], text=True, timeout=30)
            assert raw.strip(), route
            lynx[route] = raw
        assert 'Knowledge for the common good.' in lynx['']
        for link in ('demos/', 'apps/think/', 'dashboard/', 'mytho/site/', 'legacy.html'):
            assert root + link in lynx[''], link
        for name in apps:
            assert root + 'demos/#' + name in lynx['applications/'], name
        assert '25 applications, 125 operations' in ' '.join(lynx['applications/'].split())
        assert 'Dormant research proposal' in ' '.join(lynx['registry/'].split())
        (review / 'lynx.json').write_text(json.dumps(lynx, indent=2))
        print(f'PASS Lynx: {len(lynx)} readable routes, 25 demo fragment links')
        with sync_playwright() as p:
            for engine in ('chromium', 'firefox', 'webkit'):
                browser = getattr(p, engine).launch()
                try:
                    for width in (320,390,768,1440):
                        for mode in ('light','dark'):
                            ctx = browser.new_context(viewport={'width':width,'height':900}, color_scheme=mode, java_script_enabled=False)
                            page = ctx.new_page()
                            for route in pages:
                                assert page.goto(root + route).ok, route
                                assert page.locator('main h1').is_visible(), route
                                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), (engine, width, mode, route)
                            assert page.locator('main h1').is_visible()
                            assert page.goto(root + 'applications/').ok
                            assert page.locator('[data-app]').count() == 25
                            assert page.locator('[data-operation]').count() == 125
                            assert page.goto(root).ok
                            page.keyboard.press('Tab')
                            assert page.evaluate('document.activeElement.textContent.trim()') == 'Skip to content'
                            ctx.close()
                    ctx = browser.new_context()
                    page = ctx.new_page()
                    # Synthetic values only, on isolated loopback origin. No production storage access.
                    assert page.goto(root + 'legacy.html').ok
                    page.evaluate("localStorage.setItem('web016-synthetic', 'preserve')")
                    assert page.goto(root).ok
                    for route in ('legacy.html','apps/think/','dashboard/','mytho/site/','demo/'):
                        assert page.goto(root + route).ok, route
                        assert page.evaluate("localStorage.getItem('web016-synthetic')") == 'preserve'
                    assert page.goto(root + 'applications/').ok
                    links = page.locator('a[href^="../demos/#"]').evaluate_all('els => els.map(a => a.href)')
                    assert links == [root + 'demos/#' + name for name in apps]
                    for name, link in zip(apps, links):
                        response = page.goto(link)
                        assert (response is None or response.ok) and page.url == link
                        expect(page.locator('#panel > h2').first).to_have_text(name, timeout=15000)
                        expect(page.locator('#matrix button[aria-pressed="true"]')).to_have_text(name, timeout=15000)
                    ctx.close()
                    print(f'PASS {engine}: 8 responsive configurations, 25 rendered demo routes, same-origin storage sentinel')
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('public', type=Path)
    parser.add_argument('review', type=Path)
    args = parser.parse_args()
    run(args.public, args.review)
