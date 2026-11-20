"""Check every local link, image and anchor in the published HTML (no network).

Root-absolute paths ("/Game/...") are resolved against the repository root, the same way
https://dubukimch.github.io/ serves them; folder URLs need an index.html. Paths are
case-sensitive like GitHub Pages. Also checks the required URL list and image alt text.
Usage: python scripts/verify-portfolio.py
"""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {'.git', '.local-preview', 'tmp', '작업진행현황', 'node_modules'}
SITE = json.loads((ROOT / 'content/portfolio/site.json').read_text(encoding='utf-8'))


class Collector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs, self.ids, self.imgs_without_alt = [], set(), []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            self.ids.add(a['id'])
        if tag == 'a' and 'name' in a:
            self.ids.add(a['name'])
        for key in ('href', 'src'):
            if a.get(key):
                self.refs.append((tag, a[key]))
        if a.get('srcset'):
            for part in a['srcset'].split(','):
                self.refs.append((tag, part.strip().split(' ')[0]))
        if tag == 'img' and 'alt' not in a:
            self.imgs_without_alt.append(a.get('src'))


def exact_exists(path):
    """Case-sensitive existence check (Windows file systems are case-insensitive)."""
    try:
        rel = path.resolve().relative_to(ROOT.resolve())
    except ValueError:
        return False
    current = ROOT
    for part in rel.parts:
        if not current.is_dir() or part not in {p.name for p in current.iterdir()}:
            return False
        current = current / part
    return True


def target_file(page, ref):
    parts = urlsplit(ref)
    path = unquote(parts.path)
    if not path:
        return page, parts.fragment
    base = ROOT if path.startswith('/') else page.parent
    target = (base / path.lstrip('/'))
    if path.endswith('/') or (exact_exists(target) and target.is_dir()):
        target = target / 'index.html'
    return target, parts.fragment


def main():
    pages = sorted(p for p in ROOT.rglob('*.html') if not (set(p.relative_to(ROOT).parts) & SKIP_DIRS))
    parsed = {}
    for page in pages:
        c = Collector()
        c.feed(page.read_text(encoding='utf-8', errors='replace'))
        parsed[page] = c
    problems, checked = [], 0
    for page, c in parsed.items():
        rel = page.relative_to(ROOT).as_posix()
        for src in c.imgs_without_alt:
            problems.append(f'{rel}: <img> without alt ({src})')
        for tag, ref in c.refs:
            if ref.startswith(('http://', 'https://', 'mailto:', 'tel:', 'data:', 'javascript:')):
                continue
            checked += 1
            target, fragment = target_file(page, ref)
            if not exact_exists(target):
                problems.append(f'{rel}: missing {ref}')
                continue
            if fragment and target.suffix == '.html':
                ids = parsed[target].ids if target in parsed else set()
                if fragment not in ids:
                    problems.append(f'{rel}: missing anchor {ref}')
    required = ['index.html', '404.html'] + [f'{s["slug"]}/index.html' for s in SITE['sections']]
    required += [f'{s["slug"]}/{p}/index.html' for s in SITE['sections'] for p in s['projects']]
    for path in required:
        if not exact_exists(ROOT / path):
            problems.append(f'required page missing: {path}')
    if not (ROOT / '.nojekyll').is_file():
        problems.append('.nojekyll missing')
    print(f'{len(pages)} HTML files, {checked} local references, {len(required)} required pages')
    if problems:
        print('\n'.join(problems))
        sys.exit(1)
    print('OK: no broken local links, images or anchors')


if __name__ == '__main__':
    main()
