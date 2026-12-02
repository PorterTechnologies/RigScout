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
import json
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
VPIC = 'https://vpic.nhtsa.dot.gov/**'

_VT = {**{str(d): d for d in range(10)}, 'A': 1, 'B': 2, 'C': 3, 'D': 4, 'E': 5, 'F': 6, 'G': 7, 'H': 8,
       'J': 1, 'K': 2, 'L': 3, 'M': 4, 'N': 5, 'P': 7, 'R': 9, 'S': 2, 'T': 3, 'U': 4, 'V': 5, 'W': 6,
       'X': 7, 'Y': 8, 'Z': 9}
_VW = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2]


def vin(stem):
    """Fill the check digit ('?' in position 9) of a made-up VIN."""
    cd = sum(_VT[c] * w for c, w in zip(stem.replace('?', '0'), _VW)) % 11
    return stem.replace('?', 'X' if cd == 10 else str(cd))


def nhtsa(page, results):
    """Answer NHTSA vPIC requests with canned decodes, keyed by VIN."""
    def answer(route):
        v = route.request.url.split('/DecodeVinValues/')[1].split('?')[0]
        body = {'Count': 1, 'Message': 'Results returned successfully', 'SearchCriteria': f'VIN:{v}',
                'Results': [{'ErrorCode': '0', 'ErrorText': '0 - VIN decoded clean.', **results.get(v, {})}]}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(body),
                      headers={'Access-Control-Allow-Origin': '*'})
    page.route(VPIC, answer)

WATCH_CSP = """
window.__csp = [];
document.addEventListener('securitypolicyviolation',
  e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline')));
"""


# Most tests start from a visitor who has already answered the start page, so they land on
# the Rigs view with the default rig. The start-page tests open a first visit instead.
SEEN_START = """try { if (!localStorage.getItem('rigscout.v1'))
  localStorage.setItem('rigscout.v1', JSON.stringify({done: 1})); } catch (e) {}"""

UNNAMED_CONTROLS = """() => [...document.querySelectorAll('input, select, textarea, button')]
    .filter(e => e.offsetParent !== null)
    .filter(e => !((e.getAttribute('aria-label') || '') + [...(e.labels || [])].map(l => l.textContent).join('')
                   + (e.tagName === 'BUTTON' ? e.textContent : '')).trim())
    .map(e => e.outerHTML.slice(0, 90))"""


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

    def __init__(self, browser, size, origin, seen_start=True):
        w, h = VIEWPORTS[size]
        self.ctx = browser.new_context(viewport={'width': w, 'height': h})
        self.page = self.ctx.new_page()
        self.problems, self.external = [], []
        self.page.add_init_script(WATCH_CSP)
        if seen_start:
            self.page.add_init_script(SEEN_START)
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


@pytest.fixture(params=list(VIEWPORTS))
def first_visit(request, browser, base_url):
    """A page with nothing stored: the visitor has never answered the start page."""
    origin = re.match(r'https?://[^/]+', base_url).group(0)
    w = Watched(browser, request.param, origin, seen_start=False)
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
    assert page.locator('#tpick option').count() > 20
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


def test_trailer_picker_and_labels(watched):
    page = watched.open(watched.base)
    page.evaluate("document.querySelector('#rigedit').open = true")
    page.select_option('#tpick', 'jf28bhs-22')
    settle(page)
    assert page.input_value('#trailer') == '8850'
    assert page.input_value('#tname') == 'Jayco Jay Flight 28BHS'
    assert 'the 8,850-lb Jayco Jay Flight 28BHS' in page.text_content('#headline')
    info = page.inner_text('#tinfo')
    assert 'GVWR 8,850' in info and 'Verified' in info and '33′ 4″' in info
    page.select_option('#tpick', 's-bigfw')
    settle(page)
    assert page.input_value('#ttype') == 'fw' and page.input_value('#trailer') == '14500'
    assert 'big fifth wheel' in page.text_content('#headline')
    page.evaluate("document.querySelector('#tlab').open = true")
    page.fill('#tlG', '9000')
    page.fill('#tlU', '6900')
    page.fill('#tlH', '800')
    settle(page)
    assert 'Cargo capacity 2,100' in page.inner_text('#tlOut')
    click(page, '#tlOut button[data-act=tlabel]')
    assert page.input_value('#trailer') == '9000'
    page.reload()
    page.wait_for_function("document.querySelector('#trailer').value === '9000'")
    assert page.input_value('#tlG') == '9000'
    watched.assert_clean()


def test_trailer_vin_lookup(watched):
    tv = vin('5ZT2WDTB?NA012345')
    page = watched.page
    nhtsa(page, {tv: {'Make': 'FOREST RIVER, INC.', 'Model': 'Wildwood', 'ModelYear': '2022',
                      'VehicleType': 'TRAILER', 'BodyClass': 'Trailer', 'TrailerType': 'Ball Type Pull',
                      'TrailerBodyType': 'Travel Trailer', 'TrailerLength': '33',
                      'GVWR': 'Class 2H: 9,001 - 10,000 lb (4,082 - 4,536 kg)'}})
    watched.open(watched.base)
    page.evaluate("document.querySelector('#rigedit').open = true")
    page.fill('#tvin', tv)
    click(page, '#tvinBtn')
    page.wait_for_function("document.querySelector('#tinfo').innerText.includes('Forest River Wildwood')")
    settle(page)
    assert page.input_value('#tname') == '2022 Forest River Wildwood'
    assert page.input_value('#tlen') == '33' and page.input_value('#ttype') == 'tt'
    click(page, '#tinfo button[data-act=tclass]')
    assert page.input_value('#trailer') == '10000'
    click(page, '#tinfo button[data-act=tcat]')
    assert page.input_value('#trailer') == '9595'
    info = page.inner_text('#tinfo')
    assert 'from NHTSA' in info and '2022 Forest River Wildwood 26DBUD' in info
    watched.assert_clean()


def test_vehicle_vin_lookup(watched):
    car, camper = vin('1FMJU1JT?KEA12345'), vin('4YDT2822?KB012345')
    page = watched.page
    nhtsa(page, {car: {'Make': 'FORD', 'Model': 'Expedition', 'ModelYear': '2019', 'Series': 'XLT',
                       'DriveType': '4WD/4-Wheel Drive/4x4', 'DisplacementL': '3.5', 'EngineCylinders': '6',
                       'FuelTypePrimary': 'Gasoline', 'VehicleType': 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
                       'BodyClass': 'Sport Utility Vehicle (SUV)/Multi-Purpose Vehicle (MPV)',
                       'GVWR': 'Class 2E: 6,001 - 7,000 lb (2,722 - 3,175 kg)'},
                 camper: {'Make': 'KEYSTONE RV COMPANY', 'Model': 'Springdale', 'ModelYear': '2019',
                          'VehicleType': 'TRAILER', 'BodyClass': 'Trailer', 'TrailerLength': '32'}})
    watched.open(watched.base + '#lot')
    page.fill('#vin', car)
    click(page, '#vinLook')
    page.wait_for_function("document.querySelector('#vinNet').innerText.includes('From the NHTSA decode')")
    net = page.inner_text('#vinNet')
    assert 'NHTSA: 2019 Ford Expedition XLT' in net and 'GVWR class 2E' in net
    rec = page.eval_on_selector('#lotRec', 'e => e.options[e.selectedIndex].text')
    assert 'Expedition' in rec, rec
    page.fill('#vin', camper)
    assert page.inner_text('#vinNet') == ''
    click(page, '#vinLook')
    page.wait_for_selector('#vinNet button[data-act=vin2trailer]')
    click(page, '#vinNet button[data-act=vin2trailer]')
    page.wait_for_function("document.querySelector('#tname').value === '2019 Keystone Springdale'")
    assert page.evaluate('location.hash') == '#rigs'
    assert page.input_value('#tvin') == camper
    watched.assert_clean()


def test_lookup_offline_falls_back(watched):
    page = watched.page
    page.route(VPIC, lambda r: r.abort())
    watched.open(watched.base + '#lot')
    page.fill('#vin', vin('1FMJU1JT?KEA12345'))
    click(page, '#vinLook')
    page.wait_for_function("document.querySelector('#vinNet').innerText.includes('Couldn’t reach NHTSA')")
    assert 'NHTSA full decode' in page.inner_text('#vinOut')
    watched.problems = [p for p in watched.problems if 'Failed to load resource' not in p]
    watched.assert_clean()


# ----- Added Nov 2026: subpath, accessibility, new checks and error states -----

def test_subpath_without_trailing_slash(watched):
    page = watched.open(watched.base.rstrip('/'))
    assert page.url.endswith('/vibecoded/RigScout/'), page.url
    assert re.match(r'^\d+ of \d+ rigs', page.text_content('#headline'))
    loaded = page.evaluate("""document.fonts.ready.then(() => [...document.fonts]
        .filter(f => f.status === 'loaded').length)""")
    assert loaded >= 2
    watched.assert_clean()


def test_accessibility_basics(watched):
    page = watched.open(watched.base)
    page.evaluate("document.querySelector('#rigedit').open = true")
    settle(page)
    unnamed = page.evaluate(UNNAMED_CONTROLS)
    assert not unnamed, unnamed
    assert page.evaluate('document.documentElement.lang') == 'en'
    assert page.locator('h1').count() == 1
    assert page.get_attribute('#count', 'aria-live') == 'polite'
    label = page.get_attribute('#rigsvg', 'aria-label')
    assert re.match(r'^\d{4}–\d{4} .+: (Fits|Tight|Over)\. Payload [\d,]+ of [\d,]+ lb', label), label
    assert page.get_attribute('#tabs a[data-v=rigs]', 'aria-current') == 'page'
    watched.assert_clean()


def test_routes_and_unknown_hash(watched):
    page = watched.open(watched.base + '#compare')
    assert page.get_attribute('#tabs a[data-v=compare]', 'aria-current') == 'page'
    assert page.locator('#v-compare').is_visible() and page.locator('#v-rigs').is_hidden()
    page.goto(watched.base + '#nonsense')
    settle(page)
    assert page.locator('#v-rigs').is_visible()
    watched.assert_clean()


def test_tongue_weight_advice(watched):
    page = watched.open(watched.base)
    page.evaluate("document.querySelector('#rigedit').open = true")
    assert page.text_content('#twWarn') == ''
    set_value(page, '#twPct', '8')
    assert 'under the 10% minimum' in page.text_content('#twWarn')
    assert 'expect sway' in page.inner_text('#ticket')
    set_value(page, '#twPct', '12')
    assert page.text_content('#twWarn') == ''
    set_value(page, '#twLb', '1400')
    assert 'over the usual 15%' in page.text_content('#twWarn')
    set_value(page, '#ttype', 'fw')
    assert page.text_content('#twWarn') == ''
    watched.assert_clean()


def test_no_card_carries_an_unconfirmed_flag(watched):
    # Every tow and payload figure now has a source; the flag's own wording is covered by R01-R03.
    page = watched.open(watched.base)
    click(page, 'button[data-act=all]')
    assert page.locator('#list .unconf').count() == 0
    assert 'Unconfirmed' not in page.inner_text('#list')
    watched.assert_clean()


def test_published_ratings_table_filters_by_year_and_engine(watched):
    page = watched.open(watched.base)
    click(page, 'button[data-act=all]')
    specs = page.locator('#list details[data-lz=specs][data-id=f150_21]')
    specs.locator('summary').click()
    settle(page)
    box = specs.locator('.rt')
    total = box.locator('tbody tr').count()
    assert total >= 20
    assert box.locator('tbody .vd').count() == total
    assert box.locator('.rtc').inner_text() == f'{total} of {total}'
    box.locator('select[data-rf=y]').select_option('2021')
    settle(page)
    by_year = box.locator('tbody tr').count()
    assert 0 < by_year < total
    assert box.locator('.rtc').inner_text() == f'{by_year} of {total}'
    engine = box.locator('select[data-rf=e] option').nth(1).inner_text()
    box.locator('select[data-rf=e]').select_option(engine)
    settle(page)
    rows = box.locator('tbody tr')
    assert 0 < rows.count() <= by_year
    assert all(engine in rows.nth(i).inner_text() for i in range(rows.count()))
    watched.assert_clean()


def test_negative_weights_do_not_help(watched):
    page = watched.open(watched.base)
    page.evaluate("document.querySelector('#rigedit').open = true")
    set_value(page, '#cargo', '0')
    zero = counts(page)
    set_value(page, '#cargo', '-5000')
    assert counts(page) == zero
    watched.assert_clean()


def test_corrupt_saved_state_starts_fresh(watched):
    page = watched.page
    page.add_init_script("localStorage.setItem('rigscout.v1', '{not json')")
    watched.open(watched.base)
    assert re.match(r'^\d+ of \d+ rigs? carr', page.text_content('#headline'))
    assert page.text_content('#savedN') == ''
    watched.assert_clean()


def test_saved_vehicle_without_sticker_numbers_opens(watched):
    page = watched.page
    state = {'saved': [{'id': 'sold1', 'ts': 1, 'k': 'exp07:0', 'label': '2008 Ford Expedition', 'vin': None}]}
    page.add_init_script(f"localStorage.setItem('rigscout.v1', {json.dumps(json.dumps(state))})")
    watched.open(watched.base + '#saved')
    page.wait_for_selector('#savedList button[data-act=lotload]')
    click(page, '#savedList button[data-act=lotload]')
    page.wait_for_function("location.hash === '#lot'")
    rec = page.eval_on_selector('#lotRec', 'e => e.options[e.selectedIndex].text')
    assert 'Expedition' in rec, rec
    assert page.input_value('#stPay') == ''
    watched.assert_clean()


def test_lookup_server_error_is_explained(watched):
    page = watched.page
    page.route(VPIC, lambda r: r.fulfill(status=500, body='oops', headers={'Access-Control-Allow-Origin': '*'}))
    watched.open(watched.base + '#lot')
    page.fill('#vin', vin('1FMJU1JT?KEA12345'))
    click(page, '#vinLook')
    page.wait_for_function("document.querySelector('#vinNet').innerText.includes('NHTSA answered 500')")
    assert page.is_enabled('#vinLook')
    watched.problems = [p for p in watched.problems if 'Failed to load resource' not in p]
    watched.assert_clean()


def test_vin_input_errors(watched):
    page = watched.open(watched.base + '#lot')
    page.fill('#vin', '1FMJU1JT')
    settle(page)
    assert '8 of 17 characters' in page.inner_text('#vinOut')
    page.fill('#vin', '1FMJU1JTOKEA12345')
    settle(page)
    assert 'never use I, O or Q' in page.inner_text('#vinOut')
    click(page, '#vinLook')
    assert 'never use I, O or Q' in page.inner_text('#vinNet')
    page.fill('#vin', '')
    click(page, '#vinLook')
    assert 'Type or paste the VIN first' in page.inner_text('#vinNet')
    watched.assert_clean()


def card_meta(page):
    return page.locator('#list article.card .ch .meta').all_inner_texts()


def test_first_visit_starts_with_what_you_tow(first_visit):
    page = first_visit.open(first_visit.base)
    assert page.locator('#v-start').is_visible() and page.locator('#v-rigs').is_hidden()
    assert page.get_attribute('#tabs a[data-v=start]', 'aria-current') == 'page'
    # Nothing is assumed: no trailer picked, two riders, no kids.
    assert page.locator('#towTiles button[aria-pressed=true]').count() == 0
    assert page.locator('#towTiles button').count() == 9
    assert page.locator('#towMore').is_hidden()
    assert (page.input_value('#sAd'), page.input_value('#sKd')) == ('2', '0')
    assert page.locator('h1').count() == 1
    assert 'under your trailer' not in page.inner_text('#vTypes')
    click(page, '#towTiles [data-tow=fw]')
    assert page.get_attribute('#towTiles [data-tow=fw]', 'aria-pressed') == 'true'
    assert page.locator('#towMore').is_visible()
    assert page.input_value('#sW') == '12500'
    assert page.locator('#towSizes button').count() == 2
    assert 'only pickups' in page.inner_text('#towNote')
    assert page.is_disabled('#vTypes [data-vt=suv]') and page.is_disabled('#vTypes [data-vt=minivan]')
    assert page.get_attribute('#vTypes [data-vt=truck]', 'aria-pressed') == 'true'
    assert page.get_attribute('#vTypes [data-vt=hdtruck]', 'aria-pressed') == 'true'
    assert page.input_value('#sTow') == '12500' and page.is_disabled('#sTow')
    assert re.match(r'^\d+ vehicles? fits? and \d+ (is|are) tight', page.inner_text('#sCount')), page.inner_text('#sCount')
    click(page, '#towSizes button[data-sz=s-bigfw]')
    assert page.input_value('#sW') == '14500'
    assert not page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
    assert not page.evaluate(UNNAMED_CONTROLS)
    click(page, '#sGo')
    page.wait_for_function("location.hash === '#rigs'")
    settle(page)
    assert page.locator('#v-rigs').is_visible() and page.locator('#v-start').is_hidden()
    assert '2 people and the 14,500-lb big fifth wheel' in page.text_content('#headline'), page.text_content('#headline')
    meta = card_meta(page)
    assert meta and all('pickup' in m for m in meta), meta
    # The answers stick: the next visit goes straight to the results.
    page.goto(first_visit.base)
    settle(page)
    assert page.locator('#v-rigs').is_visible()
    first_visit.assert_clean()


def test_start_picks_set_the_search(first_visit):
    page = first_visit.open(first_visit.base)
    click(page, '#towTiles [data-tow=boat]')
    assert page.input_value('#sW') == '4000'
    set_value(page, '#sW', '5200')
    assert page.input_value('#sTow') == '5500'
    assert 'under your trailer' in page.inner_text('#vTypes [data-vt=minivan]')
    page.select_option('#sMk', 'Toyota')
    settle(page)
    models = page.locator('#sMd option').all_inner_texts()
    assert models[0] == 'Any model' and 'Sequoia' in models and 'Tundra CrewMax' in models, models
    set_value(page, '#sKd', '2')
    click(page, '#sGo')
    page.wait_for_function("location.hash === '#rigs'")
    settle(page)
    assert '4 people and the 5,200-lb boat' in page.text_content('#headline'), page.text_content('#headline')
    titles = page.locator('#list article.card h3').all_inner_texts()
    assert titles and all('Toyota' in t for t in titles), titles
    assert not any('Sienna' in t for t in titles), 'rated under the trailer'
    assert page.input_value('#fmk') == 'Toyota'
    # Back to the start page: the answers are still there to change.
    click(page, '.leadacts a[href="#start"]')
    page.wait_for_function("location.hash === '#start'")
    settle(page)
    assert page.get_attribute('#towTiles [data-tow=boat]', 'aria-pressed') == 'true'
    assert page.input_value('#sW') == '5200' and page.input_value('#sMk') == 'Toyota'
    click(page, '#towTiles [data-tow=none]')
    assert page.locator('#towMore').is_hidden()
    assert page.input_value('#sTow') == '' and not page.is_checked('#sTowAuto')
    click(page, '#sSkip')
    page.wait_for_function("location.hash === '#rigs'")
    settle(page)
    assert re.match(r'^\d+ of \d+ rigs? carr(y|ies) 4 people comfortably', page.text_content('#headline')), page.text_content('#headline')
    first_visit.assert_clean()
