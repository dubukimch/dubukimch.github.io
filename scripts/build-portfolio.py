"""Build the integrated portfolio (home, 3 hubs, 13 project pages, 404, redirects).

Source of truth: content/portfolio/site.json and content/portfolio/<Section>/<slug>.json.
Image dimensions come from content/portfolio/image-manifest.json (written by
scripts/optimize-portfolio-images.py). Python standard library only; no network access.
"""
import json
import re
import sys
from html import escape as e
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content/portfolio'
SITE = json.loads((CONTENT / 'site.json').read_text(encoding='utf-8'))
SITE['sections'] = [s for s in SITE['sections'] if not s.get('draft')]
MANIFEST = json.loads((CONTENT / 'image-manifest.json').read_text(encoding='utf-8'))['images']
BASE = SITE['baseUrl'].rstrip('/')
V = SITE['assetVersion']
KIND = {s['slug']: s['kind'] for s in SITE['sections']}
PROBLEMS = []


def load_projects():
    projects = {}
    for section in SITE['sections']:
        for slug in section['projects']:
            path = CONTENT / section['slug'] / f'{slug}.json'
            data = json.loads(path.read_text(encoding='utf-8'))
            data['slug'], data['section'], data['kind'] = slug, section['slug'], section['kind']
            data['url'] = f"/{section['slug']}/{slug}/"
            projects[(section['slug'], slug)] = data
    return projects


def rich(text):
    """Escape, then allow **strong** and `code` only."""
    out = e(str(text), quote=False)
    out = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', out)
    return re.sub(r'`(.+?)`', r'<code>\1</code>', out)


def icon(name, cls='ui-icon'):
    path = ROOT / 'assets/icons/lucide' / f'{name}.svg'
    if not path.is_file():
        PROBLEMS.append(f'missing icon {name}')
        return ''
    svg = ' '.join(path.read_text(encoding='utf-8').split())
    return svg.replace('<svg', f'<svg class="{cls}" aria-hidden="true" focusable="false"', 1)


ARROW = '<span class="arrow" aria-hidden="true">→</span>'


def img(path, alt, cls='', eager=False, sizes='(max-width: 760px) 100vw, 50vw'):
    """Responsive <img> with intrinsic size; every image must be in the manifest."""
    meta = MANIFEST.get(path)
    if not meta or not (ROOT / path).is_file():
        PROBLEMS.append(f'missing image {path}')
        return ''
    srcset = ''
    if meta.get('sm'):
        srcset = f' srcset="/{meta["sm"]} {meta["smw"]}w, /{path} {meta["w"]}w" sizes="{sizes}"'
    load = ' fetchpriority="high"' if eager else ' loading="lazy"'
    klass = f' class="{cls}"' if cls else ''
    return f'<img{klass} src="/{path}"{srcset} width="{meta["w"]}" height="{meta["h"]}" alt="{e(alt)}"{load} decoding="async">'


def media(item, alt, sizes='(max-width: 760px) 100vw, 50vw', eager=False):
    """Still image, or an animated WebP that falls back to its still under reduced motion."""
    if not item.get('anim'):
        return img(item['image'], alt, sizes=sizes, eager=eager)
    meta = MANIFEST.get(item['anim'])
    if not meta or not (ROOT / item['anim']).is_file():
        PROBLEMS.append(f'missing image {item["anim"]}')
        return ''
    load = ' fetchpriority="high"' if eager else ' loading="lazy"'
    return (f'<picture><source media="(prefers-reduced-motion: reduce)" srcset="/{item["image"]}">'
            f'<img src="/{item["anim"]}" width="{meta["w"]}" height="{meta["h"]}" alt="{e(alt)}"{load} decoding="async"></picture>')


def chips(items, cls='chips'):
    return f'<ul class="{cls}">' + ''.join(f'<li>{e(i)}</li>' for i in items) + '</ul>' if items else ''


def head(title, description, path, image=None, body_class='', theme=''):
    canonical = BASE + path
    og = f'<meta property="og:image" content="{BASE}/{image}">' if image else ''
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#08080a">
<meta name="color-scheme" content="dark">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:url" content="{canonical}">
{og}
<link rel="icon" href="/assets/icons/brand.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/pretendard/PretendardVariable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/portfolio.css?v={V}">
<link rel="stylesheet" href="/assets/css/portfolio-themes.css?v={V}">
<script src="/assets/js/portfolio-boot.js?v={V}"></script>
<script defer src="/assets/js/portfolio.js?v={V}"></script>
</head>
<body class="{body_class}">
<canvas class="fx" data-fx aria-hidden="true"></canvas>
<div class="grain" aria-hidden="true"></div>
<a class="skip-link" href="#main">본문으로 건너뛰기</a>
<div class="scroll-progress" aria-hidden="true"><span></span></div>
'''


def site_nav(active=''):
    links = ''.join(
        f'<a href="/{s["slug"]}/"{" aria-current=\"page\"" if active == s["slug"] else ""}><span class="nav-index">{i:02d}</span>{e(s["navLabel"])}</a>'
        for i, s in enumerate(SITE['sections'], 1))
    home_current = ' aria-current="page"' if active == 'home' else ''
    return f'''<header class="site-nav" data-nav>
<a class="brand" href="/"{home_current} aria-label="{e(SITE['owner']['handle'])} 포트폴리오 홈"><span class="brand-dot" aria-hidden="true"></span>{e(SITE['owner']['handle'])}<span class="brand-tail">.</span></a>
<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-menu"><span class="sr-only">메뉴 열기</span><span class="nav-toggle-bars" aria-hidden="true"></span></button>
<nav id="site-menu" class="site-menu" aria-label="주요 메뉴">{links}<a class="nav-ext" href="{e(SITE['owner']['github'])}" rel="noopener">GitHub <span aria-hidden="true">↗</span></a></nav>
</header>
'''


def footer():
    cols = ''
    for s in SITE['sections']:
        items = ''.join(f'<li><a href="{p["url"]}">{e(p["title"])}</a></li>' for p in section_projects(s['slug']))
        cols += f'<div><h2><a href="/{s["slug"]}/">{e(s["navLabel"])}</a></h2><ul>{items}</ul></div>'
    docs = ''.join(f'<li><a href="{e(d["href"])}">{e(d["label"])}</a></li>' for d in SITE['footerDocs'])
    return f'''<footer class="site-footer">
<div class="footer-top"><a class="brand" href="/"><span class="brand-dot" aria-hidden="true"></span>{e(SITE['owner']['handle'])}<span class="brand-tail">.</span></a><p>{e(SITE['owner']['footerLine'])}</p></div>
<div class="footer-cols">{cols}<div><h2>문서</h2><ul>{docs}<li><a href="{e(SITE['owner']['github'])}" rel="noopener">GitHub 프로필 ↗</a></li></ul></div></div>
<p class="footer-mark" aria-hidden="true">{e(SITE['owner']['handle'])}</p>
<p class="footer-note">{e(SITE['footerNote'])} · 갱신 {e(SITE['updated'])}</p>
</footer>
</body>
</html>
'''


PROJECTS = load_projects()


def section_projects(section):
    return [PROJECTS[(section, slug)] for slug in next(s for s in SITE['sections'] if s['slug'] == section)['projects']]


def team_badge(p):
    if p.get('teamType') == 'team':
        return f'<span class="badge badge-team">{icon("users")}팀 프로젝트</span>'
    return ''


def work_row(p, n):
    sec = next(s for s in SITE['sections'] if s['slug'] == p['section'])
    thumb = img(p['card']['image'], '', sizes='(max-width: 860px) 96px, 440px')
    return f'''<a class="row t-{p['slug'].replace('.', '-')}" href="{p['url']}" data-section="{p['section']}" data-reveal aria-label="{e(p['title'])} — {e(p['cardLine'])}">
<span class="row-n">{n:02d}</span><span class="row-title">{e(p['title'])}</span><span class="row-meta"><b>{e(sec['navLabel'])} · {e(p['category'])}</b>{e(p['cardLine'])}</span><span class="row-thumb" aria-hidden="true">{thumb}</span><span class="arrow" aria-hidden="true">→</span></a>'''


# ---------- project blocks ----------

def block_head(b):
    eyebrow = f'<p class="eyebrow">{e(b["eyebrow"])}</p>' if b.get('eyebrow') else ''
    lead = f'<p class="block-lead">{rich(b["lead"])}</p>' if b.get('lead') else ''
    lead = lead.replace('<p class="block-lead">', '<p class="block-lead" data-reveal>')
    return f'<header class="block-head">{eyebrow}<h2 data-split>{rich(b["title"])}</h2>{lead}</header>'


def b_prose(b):
    body = ''.join(f'<p>{rich(t)}</p>' for t in b['body'])
    figure = ''
    if b.get('image'):
        cap = f'<figcaption>{rich(b["caption"])}</figcaption>' if b.get('caption') else ''
        figure = f'<figure class="prose-figure{" is-anim" if b.get("anim") else ""}" data-reveal="clip">{media(b, b["alt"])}{cap}</figure>'
    return f'{block_head(b)}<div class="prose{" has-figure" if figure else ""}"><div class="prose-body" data-reveal>{body}</div>{figure}</div>'


def b_split(b):
    items = ''.join(f'<article class="split-item" data-reveal><p class="split-label">{e(i["label"])}</p><h3>{rich(i["title"])}</h3><p>{rich(i["body"])}</p></article>' for i in b['items'])
    return f'{block_head(b)}<div class="split">{items}</div>'


def b_cards(b):
    out = ''
    for i in b['items']:
        media_html = f'<div class="card-media">{media(i, i["alt"], sizes="(max-width: 760px) 100vw, 33vw")}</div>' if i.get('image') else ''
        tag = f'<p class="card-tag">{e(i["tag"])}</p>' if i.get('tag') else ''
        meta = chips(i.get('meta', []), 'card-meta')
        body = f'<p>{rich(i["body"])}</p>' if i.get('body') else ''
        out += f'<article class="card{" has-media" if media_html else ""}" data-reveal>{media_html}<div class="card-body">{tag}<h3>{rich(i["title"])}</h3>{body}{meta}</div></article>'
    return f'{block_head(b)}<div class="cards cards-{b.get("variant", "feature")}">{out}</div>'


def b_keys(b):
    groups = ''
    for g in b['groups']:
        rows = ''.join('<tr><th scope="row">' + ''.join(f'<kbd>{e(k)}</kbd>' for k in r['keys']) + f'</th><td>{rich(r["action"])}</td></tr>' for r in g['rows'])
        groups += f'<div class="keys-group" data-reveal><h3>{e(g["title"])}</h3><table><caption class="sr-only">{e(g["title"])} 조작</caption><tbody>{rows}</tbody></table></div>'
    note = f'<p class="block-note">{rich(b["note"])}</p>' if b.get('note') else ''
    return f'{block_head(b)}<div class="keys">{groups}</div>{note}'


def b_flow(b):
    nodes = ''.join(f'<li class="flow-node" data-reveal><span class="flow-step">{n:02d}</span><h3>{rich(i["title"])}</h3><p>{rich(i["body"])}</p></li>' for n, i in enumerate(b['nodes'], 1))
    note = f'<p class="block-note">{rich(b["note"])}</p>' if b.get('note') else ''
    return f'{block_head(b)}<ol class="flow">{nodes}</ol>{note}'


def b_steps(b):
    items = ''.join(f'<li data-reveal><h3>{rich(i["title"])}</h3><p>{rich(i["body"])}</p></li>' for i in b['items'])
    note = f'<p class="block-note">{rich(b["note"])}</p>' if b.get('note') else ''
    return f'{block_head(b)}<ol class="steps">{items}</ol>{note}'


def b_gallery(b):
    out = ''
    for n, i in enumerate(b['items']):
        cap = rich(i.get('caption', ''))
        date = f'<span class="shot-date">{e(i["date"])}</span>' if i.get('date') else ''
        wide = ' is-wide' if i.get('wide') else ''
        anim = ' is-anim' if i.get('anim') else ''
        badge = '<span class="shot-motion">MOTION</span>' if i.get('anim') else ''
        out += f'<figure class="shot{wide}{anim}" data-reveal><a href="/{i.get("anim") or i["image"]}" data-lightbox data-cursor="확대" aria-label="{e(i["alt"])} 크게 보기">{media(i, i["alt"])}{badge}</a><figcaption>{date}{cap}</figcaption></figure>'
    return f'{block_head(b)}<div class="gallery gallery-{b.get("variant", "wide")}">{out}</div>'


def b_list(b):
    items = ''.join(f'<li data-reveal>{rich(i)}</li>' for i in b['items'])
    return f'{block_head(b)}<ul class="list list-{b.get("variant", "plain")}">{items}</ul>'


def b_team(b):
    members = ''.join(f'<li data-reveal><h3>{rich(m["role"])}</h3><p>{rich(m["body"])}</p></li>' for m in b.get('members', []))
    mine = ''.join(f'<li>{rich(i)}</li>' for i in b.get('myRole', []))
    mine_html = f'<div class="team-mine" data-reveal><h3>{e(b.get("myRoleTitle", "저장소에서 확인되는 내 역할"))}</h3><ul>{mine}</ul>{("<p class=block-note>" + rich(b["myRoleNote"]) + "</p>") if b.get("myRoleNote") else ""}</div>' if mine else ''
    members_html = f'<ul class="team-members">{members}</ul>' if members else ''
    return f'{block_head(b)}<div class="team">{members_html}{mine_html}</div>'


def b_docs(b):
    out = ''
    for i in b['items']:
        href = i['href']
        if not href.startswith('http') and not (ROOT / href.lstrip('/').split('#')[0]).exists():
            PROBLEMS.append(f'missing doc target {href}')
        ext = ' rel="noopener"' if href.startswith('http') else ''
        meta = f'<span>{e(i["meta"])}</span>' if i.get('meta') else ''
        out += f'<li data-reveal><a href="{e(href)}"{ext}>{icon(i.get("icon", "file-text"))}<strong>{e(i["label"])}</strong>{meta}<span class="arrow" aria-hidden="true">{"↗" if href.startswith("http") else "→"}</span></a></li>'
    return f'{block_head(b)}<ul class="docs">{out}</ul>'


def b_notice(b):
    return f'<div class="notice" data-reveal>{icon(b.get("icon", "info"))}<div><h2>{rich(b["title"])}</h2><p>{rich(b["body"])}</p></div></div>'


BLOCKS = {'prose': b_prose, 'split': b_split, 'cards': b_cards, 'keys': b_keys, 'flow': b_flow, 'steps': b_steps,
          'gallery': b_gallery, 'list': b_list, 'team': b_team, 'docs': b_docs, 'notice': b_notice}


def hero_actions(p):
    out = ''
    for n, l in enumerate(p.get('links', [])):
        ext = l['href'].startswith('http')
        out += f'<a class="button{" primary" if n == 0 else ""}" href="{e(l["href"])}"{" rel=\"noopener\"" if ext else ""}>{e(l["label"])} <span aria-hidden="true">{"↗" if ext else "↓" if l["href"].startswith("#") else "→"}</span></a>'
    return f'<div class="actions">{out}</div>' if out else ''


def facts(p):
    return '<dl class="facts">' + ''.join(f'<div><dt>{e(f["label"])}</dt><dd>{rich(f["value"])}</dd></div>' for f in p['facts']) + '</dl>'


def project_hero(p, sec):
    crumb = f'<nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="/{sec["slug"]}/">{e(sec["navLabel"])}</a><span aria-hidden="true">/</span><span aria-current="page">{e(p["title"])}</span></nav>'
    copy = f'''{crumb}<p class="eyebrow">{e(p['kicker'])}</p><h1><span class="hero-title" data-split>{e(p['title'])}</span><span class="hero-tagline" data-reveal>{rich(p['tagline'])}</span></h1><p class="hero-lead">{rich(p['summary'])}</p>{team_badge(p)}{chips(p['stack'], 'chips hero-chips')}{hero_actions(p)}'''
    image = img(p['hero']['image'], p['hero']['alt'], eager=True, sizes='100vw')
    if p['kind'] == 'game' and p['hero'].get('layout') == 'poster':
        back = img(p['hero']['back'], '', sizes='(max-width: 900px) 70vw, 30vw') if p['hero'].get('back') else ''
        cap = f'<figcaption>{rich(p["hero"]["caption"])}</figcaption>' if p['hero'].get('caption') else ''
        return f'<section class="hero hero-poster shell"><div class="hero-copy">{copy}</div><figure class="poster" data-reveal><div class="poster-back" aria-hidden="true">{back}</div><div class="poster-front">{image}</div>{cap}</figure></section><section class="shell facts-wrap" data-reveal>{facts(p)}</section>'
    if p['kind'] == 'game':
        return f'<section class="hero hero-game"><div class="hero-bg" data-speed="-0.12">{image}</div><div class="hero-shade" aria-hidden="true"></div><div class="shell hero-copy">{copy}</div></section><section class="shell facts-wrap" data-reveal>{facts(p)}</section>'
    frame = f'<figure class="hero-frame" data-tiltin><div class="frame-bar" aria-hidden="true"><i></i><i></i><i></i><span>{e(p["hero"].get("frameLabel", p["title"]))}</span></div>{image}{("<figcaption>" + rich(p["hero"]["caption"]) + "</figcaption>") if p["hero"].get("caption") else ""}</figure>'
    return f'<section class="hero hero-{p["kind"]} shell"><div class="hero-copy">{copy}</div>{frame}</section><section class="shell facts-wrap" data-reveal>{facts(p)}</section>'


def project_page(p):
    sec = next(s for s in SITE['sections'] if s['slug'] == p['section'])
    siblings = section_projects(p['section'])
    idx = siblings.index(p)
    prev_p, next_p = siblings[idx - 1], siblings[(idx + 1) % len(siblings)]
    toc, body = '', ''
    for b in p['blocks']:
        if b['type'] not in BLOCKS:
            PROBLEMS.append(f'{p["slug"]}: unknown block {b["type"]}')
            continue
        if b.get('nav'):
            toc += f'<a href="#{b["id"]}">{e(b["nav"])}</a>'
        body += f'<section class="block block-{b["type"]} shell"{f" id=\"{b["id"]}\"" if b.get("id") else ""}>{BLOCKS[b["type"]](b)}</section>'
    pending = ''
    if p.get('pending'):
        pending = '<section class="block shell block-pending"><header class="block-head"><p class="eyebrow">NOT YET VERIFIED</p><h2 data-split>아직 확인하지 못한 것</h2></header><ul class="list list-limits">' + ''.join(f'<li data-reveal>{rich(i)}</li>' for i in p['pending']) + '</ul></section>'
    pager = f'''<nav class="pager shell" aria-label="다른 프로젝트"><a class="pager-prev" href="{prev_p['url']}"><span>이전 프로젝트</span><strong>{e(prev_p['title'])}</strong></a><a class="pager-hub" href="/{sec['slug']}/">{icon('layout-dashboard')}<span>{e(sec['navLabel'])} 전체 보기</span></a><a class="pager-next" href="{next_p['url']}"><span>다음 프로젝트</span><strong>{e(next_p['title'])}</strong></a></nav>'''
    toc_html = f'<nav class="toc" aria-label="이 페이지의 목차" data-toc><div class="shell">{toc}</div></nav>' if toc else ''
    html = head(f'{p["title"]} — {p["cardLine"]} | {SITE["owner"]["handle"]}', p['summary'], p['url'], p['hero']['image'], f'page-project kind-{p["kind"]} t-{p["slug"].replace(".", "-")}')
    html += site_nav(p['section']) + f'<main id="main">{project_hero(p, sec)}{toc_html}{body}{pending}{pager}</main>' + footer()
    return html


# ---------- hub + home ----------

def exhibit(p, n):
    image = img(p['card']['image'], '', sizes='(max-width: 980px) 100vw, 66vw', eager=n == 1).replace('<img ', '<img data-speed="0.08" ', 1)
    return f'''<article class="exhibit t-{p['slug'].replace('.', '-')}">
<a class="exhibit-media" href="{p['url']}" tabindex="-1" aria-hidden="true" data-reveal="clip" data-cursor="보기">{image}</a>
<div class="exhibit-body" data-reveal><p class="exhibit-index" aria-hidden="true">{n:02d}</p><p class="eyebrow">{e(p['category'])}</p><h2><a href="{p['url']}">{e(p['title'])}</a></h2><p class="exhibit-tagline">{rich(p['tagline'])}</p><p>{rich(p['summary'])}</p>{team_badge(p)}{chips(p['stack'][:5])}<a class="button" href="{p['url']}" aria-label="{e(p['title'])} 소개 페이지 보기">소개 페이지 보기 {ARROW}</a></div>
</article>'''


def hub_page(sec):
    projects = section_projects(sec['slug'])
    extra = ''
    for b in sec.get('blocks', []):
        anchor = f' id="{b["id"]}"' if b.get('id') else ''
        extra += f'<section class="block block-{b["type"]} shell"{anchor}>{BLOCKS[b["type"]](b)}</section>'
    notice = f'<div class="shell">{b_notice(sec["notice"])}</div>' if sec.get('notice') else ''
    strip = ''.join(f'<li><a href="#p-{p["slug"].replace(".", "-")}">{e(p["title"])}</a></li>' for p in projects)
    rows = ''.join(f'<div id="p-{p["slug"].replace(".", "-")}" class="exhibit-anchor">{exhibit(p, n)}</div>' for n, p in enumerate(projects, 1))
    names = ''.join(f'<span>{e(p["title"])}</span>' for p in projects) * 2
    html = head(f'{sec["title"]} | {SITE["owner"]["handle"]} 포트폴리오', sec['lead'], f'/{sec["slug"]}/', projects[0]['card']['image'], f'page-hub kind-{sec["kind"]} hub-{sec["slug"]}')
    html += site_nav(sec['slug']) + f'''<main id="main">
<section class="hub-hero shell"><p class="hub-ghost" aria-hidden="true" data-speed="0.18">{e(sec['navLabel'].upper())}</p><nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><span aria-current="page">{e(sec['navLabel'])}</span></nav><p class="eyebrow">{e(sec['kicker'])}</p><h1 data-split>{rich(sec['headline'])}</h1><p class="hero-lead" data-reveal>{rich(sec['lead'])}</p><ul class="hub-strip" aria-label="{e(sec['navLabel'])} 프로젝트 바로가기" data-reveal>{strip}</ul><p class="hub-count" aria-hidden="true" data-count>{len(projects):02d}</p></section>
<div class="marquee" aria-hidden="true"><div class="marquee-track">{names}{names}</div></div>
<div class="hub-gap"></div>{notice}<section class="exhibits shell" aria-label="{e(sec['navLabel'])} 프로젝트">{rows}</section>{extra}
<nav class="pager shell" aria-label="다른 분야">{hub_pager(sec)}</nav></main>''' + footer()
    return html


def hub_pager(sec):
    secs = SITE['sections']
    i = secs.index(sec)
    a, b = secs[i - 1], secs[(i + 1) % len(secs)]
    return f'<a class="pager-prev" href="/{a["slug"]}/"><span>다른 분야</span><strong>{e(a["navLabel"])}</strong></a><a class="pager-hub" href="/">{icon("layout-dashboard")}<span>홈으로</span></a><a class="pager-next" href="/{b["slug"]}/"><span>다른 분야</span><strong>{e(b["navLabel"])}</strong></a>'


def home_page():
    h = SITE['home']
    allp = [p for s in SITE['sections'] for p in section_projects(s['slug'])]
    picks = [c for c in h['collage'] if (c['section'], c['slug']) in PROJECTS]
    collage = ''.join(f'<a class="collage-item c{n}" href="{PROJECTS[(c["section"], c["slug"])]["url"]}" data-depth="{c["depth"]}" tabindex="-1" aria-hidden="true" data-cursor="보기">{img(PROJECTS[(c["section"], c["slug"])]["card"]["image"], "", eager=n < 3, sizes="(max-width: 860px) 44vw, 26vw")}</a>' for n, c in enumerate(picks))
    stats = ''.join(f'<div><dt>{e(s["label"])}</dt><dd data-count>{e(s["value"]).zfill(2)}</dd></div>' for s in h['stats'])
    names = [p['title'] for p in allp]
    row_a = ''.join(f'<span>{e(t)}</span>' for t in names[:6]) * 2
    row_b = ''.join(f'<span>{e(t)}</span>' for t in names[6:]) * 2
    domains = ''
    for n, s in enumerate(SITE['sections'], 1):
        ps = section_projects(s['slug'])
        names_li = ''.join(f'<li>{e(p["title"])}</li>' for p in ps)
        domains += f'''<article class="domain domain-{s['kind']}" data-reveal><a href="/{s['slug']}/" aria-label="{e(s['navLabel'])} 전시 보기" data-cursor="입장"><div class="domain-bg" aria-hidden="true">{img(ps[0]["card"]["image"], "", sizes="(max-width: 860px) 100vw, 60vw")}</div><p class="domain-index">{n:02d}<span>{len(ps)} projects</span></p><h3>{e(s['navLabel'])}</h3><p class="domain-lead">{e(s['homeLine'])}</p><ul class="domain-names">{names_li}</ul><span class="domain-go">전시 보기 {ARROW}</span></a></article>'''
    filters = '<button type="button" class="filter is-active" data-filter="all" aria-pressed="true">전체 <span>' + f'{len(allp):02d}</span></button>' + ''.join(f'<button type="button" class="filter" data-filter="{s["slug"]}" aria-pressed="false">{e(s["navLabel"])} <span>{len(s["projects"]):02d}</span></button>' for s in SITE['sections'])
    rows = ''.join(work_row(p, n) for n, p in enumerate(allp, 1))
    caps = ''.join(f'<article class="cap"><p class="cap-n" aria-hidden="true">{n:02d}</p><div><h3>{e(c["title"])}</h3><p>{rich(c["body"])}</p>{chips(c["items"])}</div></article>' for n, c in enumerate(h['capabilities'], 1))
    headline = ''.join(f'<span class="line">{rich(l)}</span> ' for l in h['headline'])
    closing = ''.join(f'<a class="button" href="{e(d["href"])}">{e(d["label"])} {ARROW}</a>' for d in h['closingLinks'])
    html = head(h['title'], h['description'], '/', h['ogImage'], 'page-home kind-home')
    html += site_nav('home') + f'''<main id="main">
<section class="home-hero"><div class="collage" data-collage>{collage}</div><div class="shell"><p class="eyebrow">{e(h['kicker'])}</p><h1 data-split>{headline}</h1><div class="home-hero-foot"><div data-reveal><p class="hero-lead">{rich(h['lead'])}</p><div class="actions"><a class="button primary" href="#works">작업 둘러보기 <span aria-hidden="true">↓</span></a><a class="button" href="{e(SITE['owner']['github'])}" rel="noopener">GitHub <span aria-hidden="true">↗</span></a></div></div><dl class="home-stats" data-reveal>{stats}</dl></div></div><p class="scroll-cue" aria-hidden="true">SCROLL</p></section>
<div class="marquee" aria-hidden="true"><div class="marquee-track">{row_a}{row_a}</div></div>
<div class="marquee rev" aria-hidden="true"><div class="marquee-track">{row_b}{row_b}</div></div>
<section class="block" id="domains"><header class="block-head shell"><p class="eyebrow">{e(h['domainsKicker'])}</p><h2 data-split>{rich(h['domainsTitle'])}</h2><p class="block-lead" data-reveal>{rich(h['domainsLead'])}</p></header><div class="domains">{domains}</div></section>
<section class="block shell" id="works"><header class="block-head"><p class="eyebrow">ALL WORKS</p><h2 data-split>{rich(h['worksTitle'])}</h2></header><div class="filters" role="group" aria-label="분야별 보기">{filters}</div><p class="sr-only" aria-live="polite" data-filter-status></p><div class="works">{rows}</div></section>
<section class="block shell" id="capabilities"><header class="block-head"><p class="eyebrow">HOW I BUILD</p><h2 data-split>{rich(h['capabilitiesTitle'])}</h2><p class="block-lead" data-reveal>{rich(h['capabilitiesLead'])}</p></header><div class="caps">{caps}</div></section>
<section class="closing"><div class="shell"><h2 data-split>{rich(h['closingTitle'])}</h2><p data-reveal>{rich(h['closingBody'])}</p><div class="actions" data-reveal><a class="button primary" href="{e(SITE['owner']['github'])}" rel="noopener">GitHub에서 코드 보기 <span aria-hidden="true">↗</span></a>{closing}</div></div></section>
</main>''' + footer()
    return html


def not_found():
    html = head('페이지를 찾을 수 없습니다 | ' + SITE['owner']['handle'], '요청한 주소에 페이지가 없습니다.', '/404.html', None, 'page-404 kind-home')
    links = ''.join(f'<a class="button" href="/{s["slug"]}/">{e(s["navLabel"])} {ARROW}</a>' for s in SITE['sections'])
    return html.replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"', 1) + site_nav() + f'<main id="main"><section class="notfound shell"><p class="notfound-code" aria-hidden="true">404</p><h1 data-split>여기에는 전시물이 없습니다.</h1><p class="hero-lead">주소가 바뀌었거나 대소문자가 다를 수 있습니다. 폴더 이름은 <code>/Game/</code>, <code>/Industry/</code>, <code>/side-project/</code>처럼 대소문자를 구분합니다.</p><div class="actions"><a class="button primary" href="/">홈으로 {ARROW}</a>{links}</div></section></main>' + footer()


def redirect_page(old, target, label):
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(label)} — 주소가 바뀌었습니다</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="{BASE}{target}">
<meta http-equiv="refresh" content="0; url={target}">
<link rel="icon" href="/assets/icons/brand.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/portfolio.css?v={V}">
</head>
<body class="page-redirect kind-home">
<main id="main" class="notfound shell"><h1>{e(label)} 페이지가 이동했습니다.</h1><p class="hero-lead">자동으로 이동하지 않으면 아래 링크를 누르세요.</p><div class="actions"><a class="button primary" href="{target}">{e(target)} 로 이동 →</a></div></main>
</body>
</html>
'''


def bridge_legacy():
    """Point the kept manual/architecture pages at the new structure (idempotent)."""
    mapping = SITE['legacyRedirects']
    changed = 0
    for name in SITE['legacyKept']:
        path = ROOT / name
        text = original = path.read_text(encoding='utf-8')
        for old, target in mapping.items():
            text = re.sub(r'href="' + re.escape(old) + r'(#[^"]*)?"', lambda m: f'href="{target}{m.group(1) or ""}"', text)
        text = text.replace('href="index.html#projects"', 'href="/Industry/"').replace('href="index.html#evidence"', 'href="/Industry/#evidence"').replace('href="index.html"', 'href="/"')
        skin = f'<link rel="stylesheet" href="assets/css/legacy-ink.css?v={V}">'
        text = re.sub(r'<link rel="stylesheet" href="assets/css/legacy-ink\.css[^>]*>', '', text).replace('</head>', skin + '</head>', 1)
        if text != original:
            path.write_text(text, encoding='utf-8', newline='\n')
            changed += 1
    return changed


def themes_css():
    """Accent set per project (dark-context colours) for pages (body.t-<slug>) and rows/exhibits."""
    out = ['/* Generated by scripts/build-portfolio.py from content/portfolio/**/*.json "theme". Do not edit. */',
           'body.hub-Game{--accent:#ff5a2b;--accent2:#ffb347;--accent3:#b3206e}',
           'body.hub-Industry{--accent:#5f93ff;--accent2:#35e0c8;--accent3:#7a3cff}',
           'body.hub-side-project{--accent:#c8ff3d;--accent2:#45e0d8;--accent3:#2f7d32}']
    for p in PROJECTS.values():
        t = p.get('theme')
        if not t:
            continue
        c = p['slug'].replace('.', '-')
        accent = t.get('cardDark', t['accent'])
        out.append(f'body.t-{c}{{--accent:{accent};--accent2:{t.get("accent2", accent)};--accent3:{t["accent"]}}}')
        out.append(f'.t-{c}:not(body){{--accent:{accent}}}')
    return '\n'.join(out) + '\n'


def sitemap(urls):
    rows = ''.join(f'<url><loc>{BASE}{u}</loc><lastmod>{SITE["updated"]}</lastmod></url>' for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{rows}</urlset>\n'


def write(rel, text):
    path = ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8', newline='\n')


def main():
    urls = ['/']
    write('index.html', home_page())
    for sec in SITE['sections']:
        write(f'{sec["slug"]}/index.html', hub_page(sec))
        urls.append(f'/{sec["slug"]}/')
        for p in section_projects(sec['slug']):
            write(f'{sec["slug"]}/{p["slug"]}/index.html', project_page(p))
            urls.append(p['url'])
    write('404.html', not_found())
    labels = {p['url']: p['title'] for p in PROJECTS.values()}
    for old, target in SITE['legacyRedirects'].items():
        if not (ROOT / target.strip('/') / 'index.html').is_file():
            PROBLEMS.append(f'redirect target missing {target}')
        write(old, redirect_page(old, target, labels.get(target, target)))
    write('assets/css/portfolio-themes.css', themes_css())
    write('sitemap.xml', sitemap(urls + ['/' + n for n in SITE['legacyKept']]))
    bridged = bridge_legacy()
    if PROBLEMS:
        print('\n'.join(sorted(set(PROBLEMS))), file=sys.stderr)
        sys.exit(1)
    print(f'Built {len(urls)} pages, {len(SITE["legacyRedirects"])} redirects, 404; bridged {bridged} kept legacy pages.')


if __name__ == '__main__':
    main()
