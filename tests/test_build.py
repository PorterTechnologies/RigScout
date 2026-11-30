# RigScout build-output tests · Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later
"""Checks on what build.py produces. No browser needed: `pytest -q tests/test_build.py`."""
import base64
import hashlib
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def build(target, out):
    subprocess.run([sys.executable, str(ROOT / 'build.py'), '--target', target, '--out', str(out)],
                   check=True, capture_output=True, text=True)
    return (out / 'index.html').read_text(encoding='utf-8')


@pytest.fixture(scope='module')
def site(tmp_path_factory):
    out = tmp_path_factory.mktemp('site')
    return out, build('site', out)


@pytest.fixture(scope='module')
def artifact(tmp_path_factory):
    out = tmp_path_factory.mktemp('artifact')
    return out, build('artifact', out)


def csp_of(html):
    m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', html)
    assert m, 'no CSP meta tag'
    return dict(p.strip().split(' ', 1) for p in m.group(1).split(';'))


def test_csp_hash_pins_the_inline_script(site):
    _, html = site
    [body] = re.findall(r'<script>(.*?)</script>', html, flags=re.S)
    digest = base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()
    assert csp_of(html)['script-src'] == f"'sha256-{digest}'"


def test_csp_allows_only_nhtsa_and_own_fonts(site):
    csp = csp_of(site[1])
    assert csp['default-src'] == "'none'"
    assert csp['connect-src'] == 'https://vpic.nhtsa.dot.gov'
    assert csp['font-src'] == "'self'"
    assert csp['base-uri'] == "'none'" and csp['form-action'] == "'none'"


def test_site_build_is_subpath_safe(site):
    """Served from /vibecoded/RigScout/, so nothing may point at the domain root."""
    out, html = site
    html = re.sub(r'<script>.*?</script>', '', html, flags=re.S)  # JS builds its links at run time
    refs = re.findall(r'''(?:href|src)=["']([^"']+)["']|url\(([^)]+)\)''', html)
    for a, b in refs:
        ref = (a or b).strip('\'"')
        assert not ref.startswith('/'), f'root-relative reference {ref!r} breaks under the subpath'
        assert ref.startswith(('https://', 'fonts/', 'data:', '#', 'mailto:')), ref
        if ref.startswith('fonts/'):
            assert (out / ref).is_file(), f'{ref} is referenced but not in the build'


def test_site_build_ships_license_and_font_licenses(site):
    out, _ = site
    assert (out / 'LICENSE').read_text().startswith('                    GNU AFFERO GENERAL PUBLIC LICENSE')
    assert (out / 'fonts' / 'OFL-Barlow.txt').is_file()


def test_artifact_build_is_one_file_with_fonts_inlined(artifact):
    out, html = artifact
    assert [p.name for p in out.iterdir()] == ['index.html']
    assert 'fonts/' not in html
    assert html.count('data:font/woff2;base64,') == 6
    assert 'Content-Security-Policy' not in html


LABELABLE = ('input', 'select', 'textarea', 'output', 'meter', 'progress')


class Controls(HTMLParser):
    """Collects form controls and whether each has an accessible name."""

    def __init__(self):
        super().__init__()
        self.open, self.ids, self.fors, self.controls, self.h1 = [], set(), set(), [], 0
        self.lang = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'html':
            self.lang = a.get('lang')
        if tag == 'h1':
            self.h1 += 1
        if tag == 'label':
            # A label without for= names only its first labelable descendant.
            self.open.append(bool(a.get('for')))
            if a.get('for'):
                self.fors.add(a['for'])
        if tag in LABELABLE:
            named = bool(a.get('aria-label'))
            if self.open and not self.open[-1]:
                self.open[-1] = True
                named = named or tag != 'output'
            if tag != 'output' and not (tag == 'input' and a.get('type') == 'hidden'):
                self.controls.append((a.get('id'), named))

    def handle_endtag(self, tag):
        if tag == 'label' and self.open:
            self.open.pop()


def test_every_form_control_has_a_label():
    p = Controls()
    p.feed((ROOT / 'src' / 'index.html').read_text(encoding='utf-8'))
    unlabeled = [i for i, ok in p.controls if not ok and i not in p.fors]
    assert p.controls and not unlabeled, unlabeled
    assert p.lang == 'en'
    assert p.h1 == 1


def test_page_has_title_viewport_and_description(site):
    html = site[1]
    assert re.search(r'<title>RigScout[^<]+</title>', html)
    assert 'name="viewport" content="width=device-width, initial-scale=1"' in html
    assert re.search(r'<meta name="description" content="[^"]{50,}">', html)


def test_build_refuses_a_script_that_could_close_itself(monkeypatch):
    """Text like "</script" in the JS would end the inline block early; build.py must stop."""
    sys.path.insert(0, str(ROOT))
    try:
        import build as b
    finally:
        sys.path.pop(0)
    monkeypatch.setattr(b, 'script', lambda: "(()=>{const x='</SCRIPT>';})();")
    with pytest.raises(SystemExit, match='</script'):
        b.render('site')
