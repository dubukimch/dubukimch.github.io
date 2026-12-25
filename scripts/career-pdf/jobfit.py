"""Job-application edition of the portfolio.

Each page shows the published site as it looks (captured with its guide text by
capture.mjs), a few keyword lines and a link to that page of the site.

    node scripts/career-pdf/capture.mjs
    python scripts/career-pdf/jobfit.py
    python scripts/career-pdf/jobfit.py --draft draft.html
"""
import re
import shutil
import subprocess
import sys
import tempfile
from base64 import b64encode
from pathlib import Path

from pypdf import PdfReader, PdfWriter

from build import HERE, OUTPUT, TEMP, normalize_font_bounds
from portfolio import ROOT, SITE, qr

TARGET = OUTPUT / 'pdf' / '06_지원용' / 'dubukimch_포트폴리오_AI_업무서비스_개발.pdf'
HOST = SITE.removeprefix('https://')


def capture(name, caption='', path=None):
    """A site capture sized by its own proportions; the picture links to the page it shows."""
    data = (HERE / 'captures' / f'{name}.webp').read_bytes()
    if data[12:16] == b'VP8 ':
        width, height = (int.from_bytes(data[k:k + 2], 'little') & 0x3fff for k in (26, 28))
    elif data[12:16] == b'VP8X':
        width, height = (int.from_bytes(data[k:k + 3], 'little') + 1 for k in (24, 27))
    else:
        raise ValueError(f'Unsupported WebP: {name}')
    img = f'<img alt="" data-asset="cap-{name}" src="data:image/webp;base64,{b64encode(data).decode("ascii")}">'
    if path is not None:
        img = f'<a href="{SITE}{path}">{img}</a>'
    text = f'<span>{caption}</span>' if caption else ''
    return f'<div class="cap" style="flex:{width / height:.3f} 1 0">{img}{text}</div>'


def header(where, tags=()):
    marks = ''.join(f'<span class="tag">{t}</span>' for t in tags)
    return f'''<header><a class="brand" href="{SITE}"><span class="logo"><i></i><i></i><i></i><i></i></span>dubukimch</a>
      <div class="where">{where}{marks}</div></header>'''


def footer(note, path='', label='자세히 보기'):
    url = SITE + path
    return f'''<footer><span class="num">@@N@@ <i>/ @@T@@</i></span><div class="note">{note}</div>
      <a class="visit" href="{url}"><div><b>{label}</b><span>{HOST}{path}</span></div>{qr(url)}</a></footer>'''


def bullets(lines):
    return '<ul class="built">' + ''.join(f'<li>{line}</li>' for line in lines) + '</ul>'


def chips(names):
    return '<div class="stack">' + ''.join(f'<span>{name}</span>' for name in names) + '</div>'


def work(key, path, where, tags, note, name, what, shots, built, proof, stack, kind='', proof_label='검증'):
    if not (ROOT / path / 'index.html').exists():
        raise FileNotFoundError(path)
    caps = ''.join(capture(shot, caption, path) for shot, caption in shots)
    meta = f'<p class="kind">{kind}</p>' if kind else ''
    return key, f'''<section class="work" id="{key}">{header(where, tags)}
      <main>{meta}<div class="title"><h1>{name}</h1><p class="what">{what}</p></div>
        <div class="caps">{caps}</div>
        <div class="facts">
          <div><p class="label">핵심 기능</p>{bullets(built)}</div>
          <div><p class="label">{proof_label}</p><div class="proof"><b>{proof[0]}</b><span>{proof[1]}</span></div></div>
          <div><p class="label">기술</p>{chips(stack)}</div>
        </div></main>
      {footer(note, path)}</section>'''


def cover():
    toc = [('skills', '핵심 역량', '분야별 기술과 프로젝트', '@@P:skills@@'),
           ('map', '산업 데이터 솔루션', '개인 프로젝트 7종', '@@P:map@@–@@P:tools@@'),
           ('soribit', '팀 프로젝트', '소리빛 · Smart Grow', '@@P:soribit@@–@@P:farm@@'),
           ('extra', '그 외 작업', '게임 5편 · 영상 수상 5회', '@@P:extra@@')]
    rows = ''.join(f'<a href="#{key}"><b>{title}</b><span>{sub}</span><em>{page}쪽</em></a>'
                   for key, title, sub, page in toc)
    return 'cover', f'''<section id="cover">{header('소프트웨어 개발')}
      <main><article><h1>포트폴리오</h1>
        <p class="sub">백엔드 · 데이터 연계 · AI 서비스 개발</p>
        <nav class="toc">{rows}</nav></article>
      <div class="caps">{capture('home', '포트폴리오 사이트 첫 화면 · 건물 하나가 작품 하나', '')}</div></main>
      {footer('', label='포트폴리오 사이트')}</section>'''


def skills():
    rows = [
        ('AI 서비스', ['로컬 LLM (Qwen)', '도구 호출', '문서 검색 (BM25)', 'Whisper', 'YAMNet', 'CLAP'],
         [('assistant', 'AI Assistant'), ('soribit', '소리빛')]),
        ('백엔드 · API', ['C#', 'ASP.NET Core Web API', 'Worker Service', 'SignalR', 'Python'],
         [('oee', 'OEEAnalyzer'), ('twin', 'ForgeTwin'), ('gateway', 'Gateway'), ('soribit', '소리빛')]),
        ('데이터베이스', ['MySQL', 'TimescaleDB', 'SQLite', 'SQL Server', 'EF Core', 'Dapper', 'Redis'],
         [('oee', 'OEEAnalyzer'), ('data', 'DataNexus'), ('gateway', 'Gateway')]),
        ('데이터 연계', ['REST', 'OPC UA', 'Modbus', 'MQTT', 'Kafka'],
         [('gateway', 'Gateway'), ('oee', 'OEEAnalyzer'), ('twin', 'ForgeTwin')]),
        ('웹 프런트엔드', ['React', 'TypeScript', 'Three.js', 'Blazor'],
         [('twin', 'ForgeTwin'), ('data', 'DataNexus'), ('farm', 'Smart Grow')]),
        ('테스트 · 배포', ['xUnit', 'Docker Compose', 'GitHub Actions'],
         [('tools', 'PLC Simulator'), ('oee', 'OEEAnalyzer'), ('data', 'DataNexus')]),
        ('AI 코딩 도구', ['Claude Code', 'Codex', '저장소별 작업 규칙 (AGENTS.md)'], []),
    ]
    table = ''.join(
        f'<div class="skill"><b>{name}</b>{chips(stack)}<div class="refs">' +
        (''.join(f'<a href="#{key}">{label} <i>@@P:{key}@@</i></a>' for key, label in refs)
         or '<em>전체 프로젝트</em>') + '</div></div>'
        for name, stack, refs in rows)
    results = [('7종', '산업 데이터 솔루션', '개인 개발'), ('35개', '검사 전체 통과', 'PLC Simulator'),
               ('400개', '구간 계산 결과 일치', 'OEEAnalyzer'), ('경기도지사상', 'Smart Grow', '3인 팀 프로젝트')]
    tiles = ''.join(f'<div><b>{big}</b><span>{line}</span><small>{sub}</small></div>' for big, line, sub in results)
    return 'skills', f'''<section id="skills">{header('핵심 역량')}
      <main><h1>핵심 역량</h1>
        <div class="skills"><div class="skill head"><b>분야</b><b>기술</b><b>프로젝트 · 쪽</b></div>{table}</div>
        <div class="tiles">{tiles}</div></main>
      {footer('산업 데이터 솔루션 · 가상 PLC와 예제 데이터 기준', label='포트폴리오 사이트')}</section>'''


def solution_map():
    items = [('tools', 'PLC Simulator', '가상 PLC'), ('gateway', 'IIoT Gateway', '설비 신호 수집'),
             ('twin', 'ForgeTwin', '3D 공장 화면'), ('oee', 'OEEAnalyzer', '설비종합효율(OEE) 계산'),
             ('data', 'DataNexus Analytics', '데이터 분석 · 보고서'),
             ('tools', 'Industrial AssetHub', '설비 태그 정보 관리'),
             ('assistant', 'Industrial AI Assistant', '질문으로 조회하는 AI 비서')]
    rows = ''.join(f'<a href="#{key}"><b>{name}</b><span>{role}</span><em>@@P:{key}@@쪽</em></a>'
                   for key, name, role in items)
    return 'map', f'''<section id="map">{header('산업 데이터 솔루션', ['개인 프로젝트'])}
      <main><div class="title"><h1>산업 데이터 솔루션 7종</h1><p class="what">설비 신호 수집부터 생산 지표 · 분석 · AI 조회까지</p></div>
        <div class="split"><div class="caps">{capture('industry', '사이트의 솔루션 관계도 · 실선은 데이터 흐름', 'Industry/')}</div>
          <div><nav class="list">{rows}</nav>
            <p class="label">연결 방식</p>{chips(['Modbus TCP', 'OPC UA', 'REST', 'Kafka'])}</div></div></main>
      {footer('가상 PLC와 예제 데이터 기준', 'Industry/', '솔루션 관계도')}</section>'''


def solutions():
    where = '산업 데이터 솔루션'
    yield work('assistant', 'Industry/industrial-ai-assistant/', where, ['AI 서비스', '백엔드'],
        '2026.10 · 개인 연구용 프로토타입',
        'Industrial AI Assistant', '설비 상태 · 알람 · 이력을 질문으로 조회하는 AI 비서',
        [('assistant', '제품 소개'), ('assistant-demo', '알람 조회 시연')],
        ['질문 분석 후 상태 · 알람 · 이력 도구 호출', '답변에 출처와 관측 시각 표시',
         '허용된 문서만 검색해 근거로 사용 (BM25)', '로컬 LLM (Qwen) 사용 · 읽기 전용'],
        ('모의 대화 · 가상 PLC 조회 시험', '2026.10 로컬 환경'),
        ['C#', 'ASP.NET Core', 'Python', 'Qwen · llama.cpp', 'BM25', 'Docker'])

    yield work('oee', 'Industry/OEEAnalyzer/', where, ['데이터 연계', '백엔드 · DB'],
        '2026.11 · 시뮬레이터 예제 데이터',
        'OEEAnalyzer', '가동 기록과 작업지시로 설비종합효율(OEE)을 계산하는 서비스',
        [('oee', '제품 소개'), ('oee-demo', 'OEE 계산 시연')],
        ['설비 상태 · 생산 수량 수집 (읽기 전용)', '작업지시 REST 연동, 구간별 OEE 계산',
         '중복 기록은 한 번만 집계', '누락 구간과 생산 0 구분'],
        ('무작위 400개 구간 결과 일치', '2026.11 계산 방식 변경 전후 비교'),
        ['C#', 'ASP.NET Core Web API', 'Worker Service', 'Kafka', 'TimescaleDB', 'MySQL', 'Redis', 'React', 'Docker Compose'])

    yield work('gateway', 'Industry/IIoT.Gateway.Solution/', where, ['데이터 연계', '백엔드'],
        '2026.10 · 가상 PLC 연동',
        'IIoT Gateway', '장치 신호를 공통 태그로 바꿔 제공하는 수집 서버',
        [('gateway', '제품 소개'), ('gateway-demo', '수집 상태 시연')],
        ['Modbus 수집 → 공통 태그 → OPC UA 제공', '값마다 품질 · 원본 시각 · 수신 시각 포함',
         '통신 단절 시 0 대신 미수신 표시', '한 장치의 지연이 다른 장치 수집에 영향 없음'],
        ('가상 PLC → Gateway → ForgeTwin 연동', '2026.10 품질 · 시각 정보 전달 확인'),
        ['C#', 'ASP.NET Core', 'OPC UA', 'Modbus', 'MQTT', 'Kafka', 'MySQL · EF Core', 'Redis', 'Docker'])

    yield work('twin', 'Industry/TwinForge/', where, ['웹 프런트엔드', '백엔드'],
        '2026.12 · 자동차 조립 셀 예제',
        'ForgeTwin', '설비 상태와 작업지시를 함께 보는 3D 공장 웹 앱',
        [('twin', '제품 소개'), ('twin-demo', '3D 시점 시연')],
        ['3D 설비 배치 편집 (React · Three.js)', '설비 선택 시 태그 값과 작업지시 표시',
         'SignalR 실시간 갱신', '편집 · 운영 화면 분리 (제어 명령 미전송)'],
        ('로컬 빌드 실행 · Gateway 연동 확인', '2026.12 자동차 조립 셀 렌더링'),
        ['React', 'TypeScript', 'Three.js', 'Vite', 'ASP.NET Core Web API', 'SignalR', 'OPC UA', 'Docker Compose', 'GitHub Actions'])

    yield work('data', 'Industry/DataNexus-Analytics/', where, ['백엔드 · DB', '웹 프런트엔드'],
        '2026.11 · 교육용 예제 데이터',
        'DataNexus Analytics', 'CSV · DB · 스트림을 탐색하고 보고서로 정리하는 분석 웹 앱',
        [('data', '제품 소개'), ('data-demo', '관측 데이터 시연')],
        ['CSV · JSON · DB · Kafka 스트림 필터와 정렬', 'DB 읽기 전용 · 조회 건수 제한',
         'CSV 내보내기 (수식 주입 방지)', 'Markdown 보고서 작성과 미리보기'],
        ('재처리 · 결측 회귀 테스트', '2026.11 중복 집계 없음 확인'),
        ['C#', 'Blazor Server', 'SignalR', 'Dapper', 'SQLite', 'SQL Server', 'MySQL', 'Kafka', 'Redis', 'xUnit', 'GitHub Actions'])

    def half(path, name, what, shot, built, proof, stack):
        return f'''<article><div class="caps">{capture(shot, '', path)}</div>
          <h1>{name}</h1><p class="what">{what}</p>{bullets(built)}
          <p class="check"><b>검증</b>{proof}</p>{chips(stack)}
          <a class="more" href="{SITE}{path}">자세히 보기<span>{HOST}{path}</span></a></article>'''

    yield 'tools', f'''<section class="pair" id="tools">{header(where, ['데이터 연계', '테스트'])}
      <main>{half('Industry/PLC_Simulation/', 'PLC Simulator', '통신과 제어 로직을 시험하는 가상 PLC', 'plc',
                  ['래더 로직 실행 (자기 유지 · 타이머 · 비상 정지)', 'Modbus TCP · MELSEC MC · OMRON FINS 서버',
                   '프로토콜 드라이버 DLL 플러그인'],
                  '검사 35개 전체 통과 · 2026.12', ['C#', '.NET 8', 'ASP.NET Core', 'WebSocket', 'Docker'])}
            {half('Industry/Industrial.AssetHub/', 'Industrial AssetHub', '설비 태그의 이름 · 단위 · 측정 위치 관리 도구', 'asset',
                  ['측정 개념 후보를 점수 · 근거와 함께 제시', '단위 불일치 · 위치 누락 시 저장 거절',
                   '검토 후 수정하면 초안으로 복귀'],
                  '후보 순위 · 입력 거절 검사 · 초기 단계', ['C#', '.NET 10', 'ASP.NET Core'])}</main>
      {footer('로컬 환경 검증', 'Industry/', '솔루션 7종 전체')}</section>'''


def teams():
    yield work('soribit', 'TeamProject/SORIBIT/', '팀 프로젝트', ['AI 서비스', '웹 · Android', '사용자 검증'],
        '2026.10–12 · 3인 팀 (접근성 · 영상 · 개발)',
        '소리빛', '영상 속 소리를 파형 · 자막 · 진동으로 보여 주는 플레이어',
        [('soribit', '프로젝트 소개'), ('soribit-field', '농인 참여자 체험 결과')],
        ['소리 종류 · 세기 · 방향 분석 → 파형 · 자막 · 진동', '로컬 AI 모델: YAMNet · CLAP · Whisper · Qwen',
         '업로드 → 분석 대기열 → 웹 · Android 재생', '자막 · 파형 · 진동 개별 선택'],
        ('농인 3명 체험', '의견 반영: 기본 파형 단색화, 색상 직접 선택'),
        ['Python', 'JavaScript', 'Android', 'Docker', 'Whisper', 'YAMNet', 'CLAP', 'Qwen'],
        kind='3인 팀 · 2026.10–12 · <b>담당</b> 소리 분석, 웹 · Android 개발', proof_label='사용자 검증')

    yield work('farm', 'TeamProject/smart-farm/', '팀 프로젝트', ['웹 프런트엔드', '장치 연동', '경기도지사상'],
        '2024.4–10 · 3인 팀 · 2026.9 개인 후속 작업',
        'Smart Grow', '모형 온실을 웹과 3D 화면으로 관제하는 스마트팜',
        [('farm', '실물 전시'), ('farm-3d', '3D 장비 선택')],
        ['Blazor 웹 ↔ Unity WebGL 3D 온실 연동', '3D에서 장비 선택 → 웹 제어 창',
         'Arduino 센서 · 서보, MQTT LED 제어', '2026.9 후속: 대시보드 실시간 갱신'],
        ('경기도지사상', '모형 온실 · 웹 대시보드 전시'),
        ['Blazor', 'Unity WebGL', 'Arduino', 'MQTT', 'Raspberry Pi'],
        kind='3인 팀 · 2024.4–10 · <b>담당</b> 웹 · Unity 연동, 장치 제어', proof_label='결과')


def extra():
    def other(path, shot, name, line, sub, label):
        return f'''<article><div class="caps">{capture(shot, '', path)}</div>
          <h1>{name}</h1><p class="what">{line}</p><p class="check">{sub}</p>
          <a class="more" href="{SITE}{path}">{label}<span>{HOST}{path}</span></a></article>'''

    return 'extra', f'''<section class="pair" id="extra">{header('그 외 작업')}
      <main>{other('Game/', 'game', '게임 5편', '격투 · 팀 전략 · 리듬 · 윷놀이 · 슈팅', 'PC · Android', '게임 소개')}
            {other('Vedio/', 'vedio', '영상 공모전 수상 5회', '최우수상 1 · 우수상 1 · 장려상 3', '2025년 · 생성형 AI 제작', '영상 보기')}</main>
      {footer('', label='포트폴리오 사이트')}</section>'''


def pages():
    return [cover(), skills(), solution_map(), *solutions(), *teams(), extra()]


def assemble():
    collection = pages()
    order = {key: n for n, (key, _) in enumerate(collection, 1)}
    parts = []
    for n, (_, html) in enumerate(collection, 1):
        html = html.replace('@@N@@', f'{n:02d}').replace('@@T@@', f'{len(collection):02d}')
        parts.append(re.sub(r'@@P:(\w+)@@', lambda m: str(order[m[1]]), html))
    return parts


def verify(path, parts):
    saved = PdfReader(path)
    if len(saved.pages) != len(parts):
        raise ValueError(f'Expected {len(parts)} pages, saved {len(saved.pages)}')
    for n, (page, html) in enumerate(zip(saved.pages, parts), 1):
        words = page.extract_text()
        if '\ufffd' in words or 'file:/' in words or '@@' in words:
            raise ValueError(f'Unexpected text on page {n}')
        urls, internal = set(), 0
        for ref in page.get('/Annots', []):
            link = ref.get_object()
            if '/A' in link and '/URI' in link['/A']:
                urls.add(link['/A']['/URI'])
            else:
                internal += 1
        if urls != set(re.findall(r'href="(https://[^"]+)"', html)):
            raise ValueError(f'Incorrect web links on page {n}: {urls}')
        if internal != len(re.findall(r'href="#', html)):
            raise ValueError(f'Page {n} has {internal} internal links')


def main():
    parts = assemble()
    css = (HERE / 'jobfit.css').as_uri()
    document = ('<!doctype html><html lang="ko"><meta charset="utf-8"><title>포트폴리오 | dubukimch</title>'
                f'<link rel="stylesheet" href="{css}"><body>' + ''.join(parts) + '</body></html>')
    if len(sys.argv) == 3 and sys.argv[1] == '--draft':
        # Layout work: write the print HTML only, without the overflow checks or the PDF.
        Path(sys.argv[2]).write_text(document, encoding='utf-8')
        return
    TEMP.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TEMP, prefix='jobfit-') as folder:
        work_dir = Path(folder)
        (work_dir / 'print.html').write_text(document, encoding='utf-8')
        subprocess.run(['node', str(HERE / 'print.mjs'), str(work_dir / 'print.html'),
                        str(work_dir / 'work.pdf'), str(work_dir / 'links.json')], check=True, timeout=180)
        writer = PdfWriter(clone_from=PdfReader(work_dir / 'work.pdf'))
        normalize_font_bounds(writer)
        writer.add_metadata({'/Title': '포트폴리오 | dubukimch', '/Author': 'dubukimch',
                             '/Subject': '백엔드 · 데이터 연계 · AI 서비스 개발'})
        for page in writer.pages:
            page.compress_content_streams()
        result = work_dir / 'result.pdf'
        writer.write(result)
        verify(result, parts)
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(result, TARGET)
    print(f'{len(parts)} pages / {TARGET.stat().st_size / 1e6:.2f} MB')
    print(TARGET)


if __name__ == '__main__':
    main()
