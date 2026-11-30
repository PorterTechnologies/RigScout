#!/usr/bin/env python3
# RigScout build · Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later
"""Assemble RigScout from src/ into a deployable page. Standard library only.

    python build.py                    # website build  -> dist/
    python build.py --target artifact  # one self-contained file -> dist-artifact/index.html

Website build (what the `site` branch and portertech.llc/vibecoded/RigScout/ serve):
    dist/index.html   page with inline CSS + JS and a Content-Security-Policy that
                      allows only its own inline script (by SHA-256 hash) and
                      same-origin fonts, so the browser enforces "no third-party requests"
    dist/fonts/       self-hosted Barlow (SIL OFL 1.1) and its licence files
    dist/LICENSE      GNU AGPL v3

Artifact build: fonts inlined as data: URIs and no CSP, because the page that hosts
an artifact injects its own scripts.
"""
import argparse
import base64
import hashlib
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
FONTS = ROOT / 'fonts'

# family, weight, file: latin subsets from Fontsource 5.3.0 (SIL OFL 1.1)
FACES = [
    ('Barlow', 400, 'barlow-latin-400-normal.woff2'),
    ('Barlow', 500, 'barlow-latin-500-normal.woff2'),
    ('Barlow', 600, 'barlow-latin-600-normal.woff2'),
    ('Barlow Condensed', 500, 'barlow-condensed-latin-500-normal.woff2'),
    ('Barlow Condensed', 600, 'barlow-condensed-latin-600-normal.woff2'),
    ('Barlow Condensed', 700, 'barlow-condensed-latin-700-normal.woff2'),
]
FONT_LICENSES = ['OFL-Barlow.txt', 'OFL-Barlow-Condensed.txt']
PRELOAD = ['barlow-latin-400-normal.woff2', 'barlow-condensed-latin-700-normal.woff2']
LATIN = ('U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,'
         'U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')
PLACEHOLDER = re.compile(r'<!--@([A-Z]+)-->|/\*@([A-Z]+)\*/')


def font_faces(inline: bool) -> str:
    rules = []
    for family, weight, name in FACES:
        if inline:
            url = 'data:font/woff2;base64,' + base64.b64encode((FONTS / name).read_bytes()).decode()
        else:
            url = 'fonts/' + name
        rules.append(f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};"
                     f"font-display:swap;src:url({url}) format('woff2');unicode-range:{LATIN}}}")
    return '\n'.join(rules) + '\n'


def script() -> str:
    """All src/js files in name order, run once in strict mode inside their own scope."""
    parts = sorted((SRC / 'js').glob('*.js'))
    if not parts:
        sys.exit('build: no files in src/js')
    body = ''.join(p.read_text(encoding='utf-8') for p in parts)
    return "(()=>{'use strict';\n" + body + "})();"


def build_id() -> str:
    sha = os.environ.get('GITHUB_SHA', '')
    if not sha:
        try:
            sha = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True,
                                 text=True, check=True).stdout.strip()
        except (OSError, subprocess.CalledProcessError):
            sha = ''
    return sha[:12] or 'local'


def render(target: str) -> str:
    site = target == 'site'
    # Porter Tech theme kit first (src/pt-theme.css, a copy of PorterTechnologies/vibecoded theme/), then the app's own styles.
    styles = (SRC / 'pt-theme.css').read_text(encoding='utf-8') + (SRC / 'styles.css').read_text(encoding='utf-8')
    js = script()
    # Inline blocks must not be able to close their own element early.
    if '</script' in js.lower():
        sys.exit('build: src/js contains "</script"; split it, e.g. "<\\/script"')
    if '</style' in styles.lower():
        sys.exit('build: styles.css contains "</style"')

    # The template wraps the script as "<script>\n/*@SCRIPT*/\n</script>", so the
    # element's text, and what the CSP hash must cover, is "\n" + js + "\n".
    digest = base64.b64encode(hashlib.sha256(('\n' + js + '\n').encode('utf-8')).digest()).decode()
    csp = ("default-src 'none'; "
           f"script-src 'sha256-{digest}'; "
           "style-src 'unsafe-inline'; "
           "font-src 'self'; "
           "img-src data:; "
           "connect-src https://vpic.nhtsa.dot.gov; "
           "base-uri 'none'; "
           "form-action 'none'")
    values = {
        'BUILD': f'<!-- build {build_id()} -->',
        'CSP': f'<meta http-equiv="Content-Security-Policy" content="{csp}">' if site else '',
        'FONTS': '\n'.join(f'<link rel="preload" href="fonts/{f}" as="font" type="font/woff2" crossorigin>'
                           for f in PRELOAD) if site else '',
        'STYLES': font_faces(inline=not site) + styles,
        'SCRIPT': js,
    }
    template = (SRC / 'index.html').read_text(encoding='utf-8')
    found = [a or b for a, b in PLACEHOLDER.findall(template)]
    if sorted(found) != sorted(values):
        sys.exit(f'build: template placeholders {sorted(found)} != {sorted(values)}')
    # One pass, so text inserted for one placeholder is never scanned for another.
    html = PLACEHOLDER.sub(lambda m: values[m.group(1) or m.group(2)], template)

    # Prove the hash covers the script exactly as it landed in the page.
    blocks = re.findall(r'<script>(.*?)</script>', html, flags=re.S)
    if len(blocks) != 1:
        sys.exit(f'build: expected 1 inline script, found {len(blocks)}')
    if site and base64.b64encode(hashlib.sha256(blocks[0].encode('utf-8')).digest()).decode() != digest:
        sys.exit('build: CSP hash does not match the inline script')
    return html


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--target', choices=['site', 'artifact'], default='site')
    ap.add_argument('--out', type=Path, help='output directory (default dist/ or dist-artifact/)')
    args = ap.parse_args()
    out = args.out or ROOT / ('dist' if args.target == 'site' else 'dist-artifact')
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    html = render(args.target)
    (out / 'index.html').write_text(html, encoding='utf-8', newline='\n')
    if args.target == 'site':
        (out / 'fonts').mkdir()
        for name in [f for _, _, f in FACES] + FONT_LICENSES:
            shutil.copy2(FONTS / name, out / 'fonts' / name)
        shutil.copy2(ROOT / 'LICENSE', out / 'LICENSE')

    total = sum(p.stat().st_size for p in out.rglob('*') if p.is_file())
    print(f'build: {args.target} -> {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out} '
          f'(index.html {len(html.encode()):,} bytes, {total:,} bytes total)')


if __name__ == '__main__':
    main()
