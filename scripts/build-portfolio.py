"""Assemble the public edition. Run from any directory with Python 3.10+."""
from html import escape
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree
import json
import re
import shutil

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / ".local-preview"
PUBLIC = PREVIEW / "public"
COLLECTIONS = {
    "Industry": ("PLC_Simulation", "IIoT.Gateway.Solution", "TwinForge", "OEEAnalyzer",
                 "DataNexus-Analytics", "industrial-ai-assistant", "Industrial.AssetHub"),
    "TeamProject": ("SORIBIT", "smart-farm"),
    "Game": ("Dokebi-Punch-Fight", "dokebi-punch-aos", "Rythm2D_Game", "MoonlitYut",
             "CYBERMENTICS"),
    "Vedio": (),
}
PRODUCT_ALIASES = {
    "plc-simulation": "PLC_Simulation", "iiot-gateway": "IIoT.Gateway.Solution",
    "twinforge": "TwinForge", "oee-analyzer": "OEEAnalyzer",
    "datanexus-analytics": "DataNexus-Analytics", "industrial-ai-assistant": "industrial-ai-assistant",
    "industrial-assethub": "Industrial.AssetHub",
}
MANUALS = {
    "plc": "PLC_Simulation", "gateway": "IIoT.Gateway.Solution", "twin": "TwinForge",
    "oee": "OEEAnalyzer", "data": "DataNexus-Analytics", "assistant": "industrial-ai-assistant",
    "assethub": "Industrial.AssetHub",
}
ALIASES = {
    **{f"{name}.html": f"/Industry/{product}/" for name, product in PRODUCT_ALIASES.items()},
    **{f"manual-{name}.html": f"/Industry/{product}/" for name, product in MANUALS.items()},
    **{f"{name}.html": "/Industry/" for name in ("manuals", "technical", "presentation")},
    "side-project/index.html": "/TeamProject/",
    "side-project/SORIBIT/index.html": "/TeamProject/SORIBIT/",
    "side-project/smart-farm/index.html": "/TeamProject/smart-farm/",
}
CSS_URL = re.compile(r"""url\(\s*["']?([^)'"]+)["']?\s*\)""", re.I)
ASSET_EXT = {".css", ".js", ".svg", ".woff2", ".webp", ".jpg", ".jpeg", ".png", ".ico"}
ASSET_ROOTS = ("assets/studio/", "assets/fonts/pretendard/", "Industry/", "Game/", "TeamProject/", "Vedio/")
SORIBIT_SCREENING = "TeamProject/media/soribit-screening.mp4"
APP_MANIFEST = "assets/studio/portfolio.webmanifest"
HOST = "https://dubukimch.github.io"
NAVIGATION = ('<link rel="stylesheet" href="/assets/studio/navigation.css">\n'
              '<script src="/assets/studio/navigation.js"></script>')


def page_urls():
    yield "/"
    for group, products in COLLECTIONS.items():
        yield f"/{group}/"
        for product in products:
            yield f"/{group}/{product}/"


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        for key in ("src", "poster"):
            if values.get(key):
                self.assets.append(values[key])
        if values.get("srcset"):
            self.assets.extend(item.strip().split()[0] for item in values["srcset"].split(","))
        if tag == "link" and values.get("rel", "").lower() != "canonical":
            self.assets.append(values.get("href", ""))
        self.assets.extend(CSS_URL.findall(values.get("style", "")))


def reviewed_asset(relative):
    if relative.startswith(("Game/Bihyeong/", "Game/Unity3D-AOS/")) or relative == "Game/media/aos3d-field.webp":
        return False
    return relative in (SORIBIT_SCREENING, APP_MANIFEST) or (
        relative.startswith(ASSET_ROOTS) and PurePosixPath(relative).suffix.lower() in ASSET_EXT
    )


def source_for(relative):
    if "\\" in relative or ":" in relative or any(part in ("", ".", "..") for part in relative.split("/")):
        raise ValueError(f"Invalid public path: {relative}")
    source = ROOT / relative
    actual = source.resolve(strict=True)
    if actual != source or not actual.is_file():
        raise ValueError(f"Invalid public asset: {relative}")
    return source


def build(stage):
    urls = list(page_urls())
    pages = [url.lstrip("/") + "index.html" for url in urls] + ["404.html"]
    visited = set()

    def copy(relative):
        if relative in visited:
            return
        visited.add(relative)
        source = source_for(relative)
        target = stage / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        links = []
        if source.suffix == ".html":
            # Every section keeps its own design. The built edition shares only the
            # document transition that carries a matching project still between pages.
            html = source.read_text(encoding="utf-8").replace("</head>", NAVIGATION + "\n</head>", 1)
            target.write_text(html, encoding="utf-8")
            parser = References()
            parser.feed(html)
            links = parser.assets
        else:
            shutil.copyfile(source, target)
            if source.suffix == ".css":
                links = CSS_URL.findall(source.read_text(encoding="utf-8"))
            elif relative == APP_MANIFEST:
                manifest = json.loads(source.read_text(encoding="utf-8"))
                links = [icon["src"] for icon in manifest["icons"]]
        for link in links:
            if not link or link.startswith(("#", "data:")):
                continue
            url = urlsplit(urljoin("/" + relative, link))
            if url.netloc or url.scheme:
                if url.scheme == "https" and url.hostname == "i.ytimg.com" and relative.startswith("Vedio/"):
                    continue
                raise ValueError(f"Unexpected resource in {relative}: {link}")
            asset = unquote(url.path).lstrip("/")
            if not reviewed_asset(asset):
                raise ValueError(f"Unreviewed resource in {relative}: {link}")
            copy(asset)

    for page in pages:
        copy(page)
    for notice in (".nojekyll", "assets/fonts/pretendard/LICENSE.txt", "favicon.ico"):
        copy(notice)

    for filename, target in ALIASES.items():
        write_redirect(stage / filename, target)
    old_fight = stage / "Game/dokebi-punch-fight/index.html"
    if not old_fight.exists():  # Case-insensitive host previews also use the Caddy redirect.
        write_redirect(old_fight, "/Game/Dokebi-Punch-Fight/")

    sitemap = ElementTree.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url in urls:
        ElementTree.SubElement(ElementTree.SubElement(sitemap, "url"), "loc").text = HOST + url
    ElementTree.ElementTree(sitemap).write(stage / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    print(f"{len(urls)} pages, {len(visited)-len(pages)} public resources, {len(ALIASES)} legacy bookmarks")


def write_redirect(path, target):
    destination = escape(target, quote=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" '
                    f'content="noindex"><meta http-equiv="refresh" content="0;url={destination}">'
                    f'<link rel="canonical" href="{HOST}{destination}"><title>페이지 이동</title>'
                    f'<p><a href="{destination}">새 페이지로 이동</a></p></html>\n', encoding="utf-8")


def main():
    PREVIEW.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="edition-", dir=PREVIEW) as tmp:
        stage = Path(tmp) / "new"
        stage.mkdir()
        build(stage)
        # Move only the dedicated generated output, after all sources passed validation.
        previous = Path(tmp) / "previous"
        if PUBLIC.is_symlink() or PUBLIC.resolve().parent != PREVIEW.resolve():
            raise ValueError("Unexpected preview output path")
        if PUBLIC.exists():
            PUBLIC.rename(previous)
        try:
            stage.rename(PUBLIC)
        except OSError:
            if previous.exists():
                previous.rename(PUBLIC)
            raise
    print(f"Public edition: {PUBLIC}")


if __name__ == "__main__":
    main()
