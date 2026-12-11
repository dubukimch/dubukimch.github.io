"""Check the exact file names, local links and publication surface of the built edition."""
import runpy
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

spec = runpy.run_path(str(Path(__file__).with_name("build-portfolio.py")))
PUBLIC = spec["PUBLIC"]


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.refs, self.ids, self.errors = [], set(), []
        self.h1 = 0
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h1":
            self.h1 += 1
        if "id" in a:
            if a["id"] in self.ids:
                self.errors.append(f"duplicate id {a['id']}")
            self.ids.add(a["id"])
        if tag == "img" and "alt" not in a:
            self.errors.append(f"missing alt for {a.get('src')}")
        if any(key.startswith("on") for key in a):
            self.errors.append("inline event handler")
        for key in ("href", "src", "poster"):
            if a.get(key):
                self.refs.append(a[key])
        self.refs.extend(item.strip().split()[0] for item in a.get("srcset", "").split(",") if item.strip())
        self.refs.extend(spec["CSS_URL"].findall(a.get("style", "")))


def verify():
    if not (PUBLIC / "index.html").is_file():
        raise SystemExit("Build the public edition with python scripts/build-portfolio.py first")
    files = {p.relative_to(PUBLIC).as_posix() for p in PUBLIC.rglob("*") if p.is_file()}
    by_page = {f: Page((PUBLIC / f).read_text(encoding="utf-8")) for f in files if f.endswith(".html")}
    main_pages = {u.lstrip("/") + "index.html" for u in spec["page_urls"]()} | {"404.html"}
    extras = {"favicon.ico", ".nojekyll", "sitemap.xml", "assets/fonts/pretendard/LICENSE.txt"}
    html_allowed = main_pages | set(spec["ALIASES"]) | {"Game/dokebi-punch-fight/index.html"}
    screen_assets = ("/" + spec["APP_MANIFEST"], "/assets/studio/app-icon-192.png",
                     "/assets/studio/fullscreen.js", "/assets/studio/fullscreen.css")
    errors = []
    seen = 0
    for name in files:
        if name in html_allowed or name in extras:
            continue
        if not spec["reviewed_asset"](name):
            errors.append(f"unexpected public file: {name}")
    for missing in (main_pages | set(spec["ALIASES"]) | extras) - files:
        errors.append(f"missing file: {missing}")
    for name, page in sorted(by_page.items()):
        errors.extend(f"{name}: {error}" for error in page.errors)
        if name in main_pages:
            if page.h1 != 1:
                errors.append(f"{name}: expected one h1")
            for asset in screen_assets:
                if page.refs.count(asset) != 1:
                    errors.append(f"{name}: expected one reference to {asset}")
        for ref in page.refs:
            url = urlsplit(urljoin("/" + name, ref))
            if url.netloc:
                if url.scheme != "https" or url.hostname not in {
                    "dubukimch.github.io", "www.youtube.com", "i.ytimg.com"
                }:
                    errors.append(f"{name}: unapproved external URL {ref}")
                continue
            if url.scheme == "data":
                continue
            path = unquote(url.path).lstrip("/")
            target = path + "index.html" if url.path.endswith("/") else path
            seen += 1
            if target not in files:
                errors.append(f"{name}: missing or wrong letter case: {ref}")
            elif url.fragment and target in by_page and unquote(url.fragment) not in by_page[target].ids:
                errors.append(f"{name}: missing anchor: {ref}")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"OK: {len(main_pages)-1} pages + 404, {seen} local references, {len(files)} public files")


if __name__ == "__main__":
    verify()
