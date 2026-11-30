# RigScout UI tests · Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later
"""Builds the site into a temp folder, serves it from /vibecoded/RigScout/ like production,
and drives it in Chromium at phone and desktop sizes.

    pip install -r requirements-dev.txt && python -m playwright install chromium
    pytest -q                       # CHROME_PATH=/path/to/chrome to use an installed Chrome

Every test also fails on page errors, console errors or warnings, Content-Security-Policy
violations, and any request that leaves the page's own origin.
"""
import functools
import http.server
import os
import re
import subprocess
import sys
import threading
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SUBPATH = 'vibecoded/RigScout'
REPO_URL = 'https://github.com/PorterTechnologies/RigScout'
VIEWPORTS = {'phone': (390, 844), 'desktop': (1280, 900)}

WATCH_CSP = """
window.__csp = [];
document.addEventListener('securitypolicyviolation',
  e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline')));
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8'}

    def log_message(self, *args):
        pass


def build(target, out):
    subprocess.run([sys.executable, str(ROOT / 'build.py'), '--target', target, '--out', str(out)],
                   check=True, capture_output=True, text=True)


@pytest.fixture(scope='session')
def base_url(tmp_path_factory):
    webroot = tmp_path_factory.mktemp('webroot')
    build('site', webroot / SUBPATH)
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(webroot)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f'http://127.0.0.1:{server.server_port}/{SUBPATH}/'
    server.shutdown()


@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as p:
        args = ['--no-sandbox'] if hasattr(os, 'geteuid') and os.geteuid() == 0 else []
        b = p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=args)
        yield b
        b.close()


class Watched:
    """A page plus everything it did that a clean page should never do."""

    def __init__(self, browser, size, origin):
        w, h = VIEWPORTS[size]
        self.ctx = browser.new_context(viewport={'width': w, 'height': h})
        self.page = self.ctx.new_page()
        self.problems, self.external = [], []
        self.page.add_init_script(WATCH_CSP)
        self.page.on('pageerror', lambda e: self.problems.append(f'pageerror: {e}'))
        self.page.on('console', lambda m: self.problems.append(f'console.{m.type}: {m.text}')
                     if m.type in ('error', 'warning') else None)

        def gate(route):
            url = route.request.url
            if origin and url.startswith(origin) or url.startswith(('data:', 'file:')):
                route.continue_()
            else:
                self.external.append(url)
                route.abort()
        self.page.route('**/*', gate)

    def open(self, url):
        self.page.goto(url)
        self.page.wait_for_function(
            "document.querySelector('#headline').textContent.trim() !== 'Loading the numbers…'")
        return self.page

    def assert_clean(self):
        csp = self.page.evaluate('window.__csp')
        assert not self.problems, self.problems
        assert not csp, f'CSP violations: {csp}'
        assert not self.external, f'requests left the origin: {self.external}'

    def close(self):
        self.ctx.close()


@pytest.fixture(params=list(VIEWPORTS))
def watched(request, browser, base_url):
    origin = re.match(r'https?://[^/]+', base_url).group(0)
    w = Watched(browser, request.param, origin)
    w.base = base_url
    w.size = request.param
    yield w
    w.close()


def settle(page):
    """Re-renders are batched to the next animation frame; wait two."""
    page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')


def set_value(page, sel, value, checkbox=False):
    prop = 'checked' if checkbox else 'value'
    page.evaluate(f"""([s, v]) => {{ const e = document.querySelector(s); e.{prop} = v;
        e.dispatchEvent(new Event('input', {{bubbles: true}})); }}""", [sel, value])
    settle(page)


def click(page, sel):
    page.click(sel)
    settle(page)


def counts(page):
    m = re.fullmatch(r'(\d+) fit · (\d+) tight · (\d+) over', page.text_content('#count').strip())
    assert m, page.text_content('#count')
    return tuple(int(x) for x in m.groups())


def test_first_load(watched):
    page = watched.open(watched.base)
    assert re.match(r'^\d+ of \d+ rigs? carr(y|ies) 6 people and the 8,500-lb trailer',
                    page.text_content('#headline')), page.text_content('#headline')
    fit, tight, over = counts(page)
    assert fit + tight + over >= 30
    assert page.locator('#list article.card').count() == fit + tight
    assert page.evaluate("document.querySelector('#rigsvg').childElementCount") > 10
    assert not page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
    loaded = page.evaluate("""document.fonts.ready.then(() => [...document.fonts]
        .filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '') + ' ' + f.weight))""")
    assert 'Barlow 400' in loaded and 'Barlow Condensed 700' in loaded, loaded
    # Host-only features stay hidden on the public site.
    for sel in ('#aiBtn', '#syncBox', '#syncNote'):
        assert page.locator(sel).is_hidden(), sel
    src = page.locator('footer a', has_text='Source code')
    assert src.get_attribute('href') == REPO_URL
    assert 'AGPL' in page.text_content('footer')
    watched.assert_clean()


def test_rig_math_responds(watched):
    page = watched.open(watched.base)
    fit, tight, over = counts(page)
    click(page, 'button[data-act=all]')
    assert page.locator('#list article.card').count() == fit + tight + over
    page.evaluate("document.querySelector('#rigedit').open = true")
    click(page, '#tpre button[data-w="0"]')
    assert '6 people comfortably' in page.text_content('#headline'), page.text_content('#headline')
    assert counts(page)[0] > fit
    click(page, '#tpre button[data-w="8500"]')
    set_value(page, '#twPct', '10')
    set_value(page, '#best', True, checkbox=True)
    f2, t2, _ = counts(page)
    assert f2 + t2 >= fit + tight
    click(page, '#rigReset')
    assert counts(page) == (fit, tight, over)
    watched.assert_clean()


def test_compare_pins(watched):
    page = watched.open(watched.base)
    click(page, 'button[data-act=all]')
    page.locator('#list button[data-act=pin]').nth(0).click()
    settle(page)
    page.locator('#list button[data-act=pin]').nth(1).click()
    settle(page)
    page.goto(watched.base + '#compare')
    page.wait_for_selector('#cmp thead th')
    assert page.locator('#cmp thead th').count() == 3
    watched.assert_clean()


def test_lot_vin_listing_stickers_and_saved(watched):
    page = watched.open(watched.base + '#lot')
    page.fill('#vin', '1GAZGNF75M1301330')
    settle(page)
    out = page.inner_text('#vinOut')
    assert 'Valid' in out and '2021' in out
    page.fill('#vin', '1FMJU1JT0KEA12345')
    settle(page)
    assert 'Fails' in page.inner_text('#vinOut')
    page.fill('#paste', "2019 Ford Expedition XLT 4x4, 3.5L EcoBoost, Heavy Duty Trailer Tow Package, "
                        "3.73 rear axle, 2nd row captain's chairs, 88,500 miles, $31,900.")
    click(page, '#parseBtn')
    assert 'Ford Expedition' in page.inner_text('#parseOut')
    cfg = page.eval_on_selector('#lotCfg', 'e => e.options[e.selectedIndex].text')
    assert 'EcoBoost' in cfg and 'Heavy-Duty' in cfg, cfg
    page.fill('#stPay', '1712')
    settle(page)
    assert '1,712' in page.inner_text('#stOut')
    page.evaluate("document.querySelector('#v-lot details.more').open = true")
    page.fill('#svUrl', 'javascript:alert(1)')
    click(page, '#svBtn')
    assert 'Saved' in page.text_content('#svMsg')
    page.goto(watched.base + '#saved')
    page.wait_for_selector('#savedList .card, #savedList article, #savedList > *')
    assert 'Expedition' in page.inner_text('#savedList')
    assert page.locator('#savedList a[href^="javascript"]').count() == 0
    page.reload()
    page.wait_for_function("document.querySelector('#savedList').innerText.includes('Expedition')")
    delete = page.locator('#savedList button[data-act=del]').first
    delete.click()
    delete.click()
    page.wait_for_function("!document.querySelector('#savedList').innerText.includes('Expedition')")
    watched.assert_clean()


def test_artifact_build_is_self_contained(browser, tmp_path):
    build('artifact', tmp_path)
    page_file = tmp_path / 'index.html'
    assert [p.name for p in tmp_path.iterdir()] == ['index.html']
    w = Watched(browser, 'phone', None)
    try:
        page = w.open(page_file.as_uri())
        assert re.match(r'^\d+ of \d+ rigs', page.text_content('#headline'))
        loaded = page.evaluate("""document.fonts.ready.then(() => [...document.fonts]
            .filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '') + ' ' + f.weight))""")
        assert 'Barlow Condensed 700' in loaded, loaded
        w.assert_clean()
    finally:
        w.close()
