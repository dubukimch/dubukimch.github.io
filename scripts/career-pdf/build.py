"""Build and check the A4 portfolio package using local assets only."""
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link
from pypdf.generic import NameObject, RectangleObject
from reportlab.pdfgen import canvas

from portfolio import ROOT, GROUPS, SITE, CHANNEL, pages

HERE = Path(__file__).resolve().parent
OUTPUT = ROOT / 'output'
TEMP = ROOT / 'tmp' / 'pdfs'


def render(work, collection):
    css = (HERE / 'layout.css').as_uri()
    html = (f'<!doctype html><html lang="ko"><meta charset="utf-8"><title>포트폴리오</title>'
            f'<link rel="stylesheet" href="{css}"><body>' +
            ''.join(page.html for page in collection) + '</body></html>')
    (work/'print.html').write_text(html, encoding='utf-8')
    subprocess.run(['node', str(HERE/'print.mjs'), str(work/'print.html'),
                    str(work/'work.pdf'), str(work/'links.json')], check=True, timeout=90)
    return PdfReader(work/'work.pdf'), json.loads((work/'links.json').read_text())


def packages(collection):
    yield '01_전체/dubukimch_포트폴리오', '포트폴리오', collection
    for i,(group,(title,_)) in enumerate(GROUPS.items(),1):
        subset = [p for p in collection if p.group == group]
        yield f'02_분야별/{i:02d}_{title.replace(" ","_")}', title, subset
        if group == 'Vedio':
            continue
        folder = ('03_산업_솔루션별','04_팀_프로젝트별','05_게임별')[i-1]
        cases = [page for page in subset if page.key != 'industry']
        for n,page in enumerate(cases,1):
            yield f'{folder}/{n:02d}_{page.name.replace(" ","_")}',page.name,[page]


def normalize_font_bounds(doc):
    """Enclose all embedded Type 3 glyphs when Chrome uses a reversed Y axis."""
    seen = set()
    for page in doc.pages:
        for ref in page['/Resources']['/Font'].values():
            if ref.idnum in seen:
                continue
            seen.add(ref.idnum)
            font = ref.get_object()
            if font.get('/Subtype') != '/Type3':
                continue
            x0, y0, x1, y1 = font['/FontBBox']
            bounds = [(min(x0,x1), min(y0,y1), max(x0,x1), max(y0,y1))]
            for glyph in font['/CharProcs'].values():
                header = glyph.get_object().get_data().partition(b'\n')[0].split()
                if len(header) == 7 and header[-1] == b'd1':
                    bounds.append(tuple(map(float,header[2:6])))
            left,bottom,right,top = zip(*bounds)
            # Keep a small margin for rasterizer rounding. Glyph paths and advances stay unchanged.
            pad = (max(top) - min(bottom)) * .04
            font[NameObject('/FontBBox')] = RectangleObject((
                min(left)-pad, min(bottom)-pad, max(right)+pad, max(top)+pad))


def page_numbers(width, height, count):
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf, pagesize=(width,height), invariant=1)
    for page in range(1,count+1):
        pdf.setFillColorRGB(.08,.14,.23)
        pdf.setFont('Helvetica-Bold', 12)
        pdf.drawString(39,32,f'{page:02d}')
        pdf.setFillColorRGB(.32,.4,.5)
        pdf.setFont('Helvetica',10.5)
        pdf.drawString(58,32,f'/  {count:02d}')
        pdf.showPage()
    pdf.save()
    buf.seek(0)
    return PdfReader(buf)


def publish(target, title, subset, base, links):
    writer = PdfWriter()
    writer.add_metadata({'/Title':f'{title} | dubukimch','/Author':'dubukimch',
                         '/Subject':'프로젝트 포트폴리오'})
    index = {page.key:n for n,page in enumerate(subset)}
    first = base[subset[0].key]
    width, height = float(first.mediabox.width), float(first.mediabox.height)
    numbers = page_numbers(width,height,len(subset))
    groups = {}
    for n,entry in enumerate(subset):
        page = writer.add_page(base[entry.key])
        page.merge_page(numbers.pages[n])
        if entry.group and len(subset) == len(base):
            if entry.group not in groups:
                groups[entry.group] = writer.add_outline_item(GROUPS[entry.group][0], n)
        if entry.name != GROUPS.get(entry.group, ('',))[0] or not groups:
            writer.add_outline_item(entry.name, n, parent=groups.get(entry.group))
    for link in links:
        if link['page'] in index:
            rect = [k*v for k,v in zip(link['rect'],[width,height,width,height])]
            writer.add_annotation(index[link['page']], Link(rect=rect, target_page_index=index[link['target']]))
    target.parent.mkdir(parents=True,exist_ok=True)
    for page in writer.pages:
        page.compress_content_streams()
    writer.compress_identical_objects()
    writer.write(target)


def verify(path, subset):
    saved = PdfReader(path)
    if len(saved.pages) != len(subset):
        raise ValueError(f'Page count mismatch: {path}')
    for page,entry in zip(saved.pages,subset):
        words = page.extract_text()
        text = re.sub(r'\s','',words)
        if entry.name.replace(' ','') not in text and entry.key != 'films':
            raise ValueError(f'Title missing from {entry.key}: {text[:65]}')
        if '\ufffd' in text or 'file:/' in words or 'C:/' in words:
            raise ValueError(f'Unexpected text in {path}')
        urls, internal = set(), 0
        for ref in page.get('/Annots',[]):
            link = ref.get_object()
            if '/Dest' in link:
                internal += 1
            else:
                urls.add(link['/A']['/URI'])
        if urls != set(re.findall(r'href="(https://[^"]+)"',entry.html)):
            raise ValueError(f'Incorrect web links on {entry.name}: {urls}')
        if internal != entry.html.count('data-go='):
            raise ValueError(f'Missing navigation on {entry.name}')


def check_sources(collection):
    sitemap = (ROOT/'sitemap.xml').read_text(encoding='utf-8')
    expected = set(re.findall(r'<loc>(.*?)</loc>',sitemap))
    actual = {SITE, *(SITE + group + '/' for group in GROUPS)}
    actual.update(f'{SITE}{p.group}/{p.key}/' for p in collection
                  if p.group and p.group != 'Vedio' and p.key != 'industry')
    if expected != actual:
        raise ValueError(f'Site content changed. Review {expected ^ actual}')
    films = (ROOT/'Vedio/index.html').read_text(encoding='utf-8')
    ids = re.findall(r'watch\?v=([\w-]+)', ''.join(p.html for p in collection))
    if len(set(ids)) != 10 or not all(code in films for code in ids) or CHANNEL not in films:
        raise ValueError('Check the film catalogue and channel.')


def main():
    collection = pages()
    check_sources(collection)
    TEMP.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TEMP,prefix='career-') as folder:
        work = Path(folder)
        doc, links = render(work,collection)
        if len(doc.pages) != len(collection):
            raise ValueError(f'Expected {len(collection)} pages, printed {len(doc.pages)}')
        normalize_font_bounds(doc)
        base = {entry.key:page for entry,page in zip(collection,doc.pages)}
        results = []
        for stem,title,subset in packages(collection):
            file = work / 'pdf' / (stem+'.pdf')
            publish(file,title,subset,base,links)
            verify(file,subset)
            results.append(file)
        # Only deliver files from this run. Other PDFs and archives stay untouched.
        bundle = 'dubukimch_포트폴리오.zip'
        with zipfile.ZipFile(work/bundle,'w',compression=zipfile.ZIP_DEFLATED) as archive:
            for pdf in results:
                archive.write(pdf,pdf.relative_to(work/'pdf'))
        for source in [*results,work/bundle]:
            dest = OUTPUT / source.relative_to(work)
            dest.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(source,dest)
        print(f'{len(results)} PDFs / {len(collection)} unique pages / {results[0].stat().st_size/1e6:.2f} MB full portfolio')
        print(OUTPUT/'pdf')


if __name__ == '__main__':
    main()

