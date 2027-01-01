"""Editorial copy and page layouts for the published work, independent of the web UI."""
from dataclasses import dataclass
from base64 import b64encode
from pathlib import Path

from reportlab.graphics.barcode.qrencoder import QRCode, QRErrorCorrectLevel

ROOT = Path(__file__).resolve().parents[2]
SITE = 'https://dubukimch.github.io/'
CHANNEL = 'https://www.youtube.com/@RAKI-o1c'
GROUPS = {
    'Industry': ('산업 데이터 솔루션', '산업 솔루션'),
    'TeamProject': ('팀 프로젝트', '팀 프로젝트'),
    'Game': ('게임 개발', '게임'),
    'Vedio': ('영상 제작', '영상'),
}
ARROW = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 13L13 3M3 3H13V13" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>'
PLAY = '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 1V13L13 7Z" fill="currentColor"/></svg>'


@dataclass
class Page:
    key: str
    group: str
    name: str
    html: str


def photo(group, name, cls=''):
    src = ROOT / group / 'media' / (name + '.webp')
    if not src.is_file():
        raise FileNotFoundError(src)
    data = b64encode(src.read_bytes()).decode('ascii')
    return f'<img class="{cls}" alt="" data-asset="{name}" src="data:image/webp;base64,{data}">'


def qr(url):
    code = QRCode(None, QRErrorCorrectLevel.M)
    code.addData(url)
    code.make()
    size = code.getModuleCount()
    cells = ''.join(f'M{x} {y}h1v1h-1Z' for y in range(size) for x in range(size)
                    if code.isDark(y, x))
    return (f'<svg class="qr" viewBox="-4 -4 {size+8} {size+8}" shape-rendering="crispEdges">'
            f'<path fill="#111925" d="{cells}"/></svg>')


def header(group, tag=''):
    category = GROUPS[group][0] if group else '포트폴리오'
    title = f'<b>{category}</b><i></i>{tag}' if tag else '<b>소프트웨어 개발 &nbsp; / &nbsp; 영상 제작</b>'
    return f'''<header><a class="brand" href="{SITE}"><span class="logo"><i></i><i></i><i></i><i></i></span>dubukimch</a>
      <div class="section">{title}</div></header>'''


def footer(url, label, note):
    return f'''<footer><span class="pagenum"></span><div class="note">{note}</div>
      <a class="visit" href="{url}"><div>{label} {ARROW}</div>{qr(url)}</a></footer>'''


def item(key, group, title, tag, lead, parts, result, art, caption, footnote, cls=''):
    url = f'{SITE}{group}/{key}/'
    if not (ROOT / group / key / 'index.html').exists():
        raise FileNotFoundError(key)
    copy = ''.join(f'<div class="part"><h3>{h}</h3><p>{p}</p></div>' for h, p in parts)
    link = {'Industry': '솔루션 보기', 'TeamProject': '프로젝트 보기', 'Game': '게임 소개 보기'}[group]
    html = f'''<section class="{group} case {cls}" id="{key}">
      {header(group,tag)}
      <main><article><h1 data-fit>{title}</h1><h2>{lead}</h2>
        <div class="parts">{copy}</div>
        <div class="result"><b>{result[0]}</b><span>{result[1]}</span></div>
      </article><figure><div class="art">{art}</div><figcaption>{caption}</figcaption></figure></main>
      {footer(url,link,footnote)}</section>'''
    return Page(key, group, title, html)


def cover():
    summaries = [
        ('industry', '산업 데이터 솔루션', '설비 제어부터 생산 효율 분석까지', '7종'),
        ('SORIBIT', '팀 프로젝트', '소리빛 · Smart Grow(경기도지사상)', '2건'),
        ('Dokebi-Punch-Fight', '게임 개발', 'PC와 모바일용 격투, 전략, 리듬 게임 등', '5편'),
        ('awards', '영상 제작', '철원노동당사 쇼츠 최우수상 등 5편 수상', '10편'),
    ]
    entries = ''.join(f'''<a class="{group}" data-go="{key}"><i></i><div><b>{title}</b><p>{note}</p></div>
                      <em>{n}</em>{ARROW}</a>''' for group, (key, title, note, n) in zip(GROUPS, summaries))
    return Page('cover','','포트폴리오',f'''<section id="cover">{header('')}
      <main><article><h1>포트폴리오<span>.</span></h1>
        <nav>{entries}</nav></article>
      <div class="collage">
        <a class="factory mesh" data-go="TwinForge">{photo('Industry','assembly-floor')}</a>
        <a data-go="SORIBIT">{photo('TeamProject','soribit-racing')}</a>
        <a data-go="awards">{photo('Vedio','award-nodong')}</a>
        <a class="arena" data-go="Dokebi-Punch-Fight">{photo('Game','fight-battle')}</a>
      </div></main>{footer(SITE,'dubukimch.github.io','분야명이나 사진을 눌러 프로젝트를 살펴보세요.')}</section>''')


def industry():
    steps = [
        ('PLC_Simulation', 'PLC Simulator', '가상 설비 제어', 'plc-cell'),
        ('IIoT.Gateway.Solution', 'IIoT Gateway', '설비 신호 수집', 'plc-tags'),
        ('TwinForge', 'ForgeTwin', '설비와 작업지시 연결', 'twin-monitor'),
        ('OEEAnalyzer', 'OEEAnalyzer', '구간별 생산 효율 계산', 'oee-viewer'),
    ]
    more = [
        ('DataNexus-Analytics', 'DataNexus Analytics', '분석과 보고서', '시계열 데이터에서 변화를 찾고<br>분석 결과를 보고서로 남깁니다.'),
        ('Industrial.AssetHub', 'Industrial AssetHub', '설비 정보 관리', '이름과 단위, 측정 위치를 대조해<br>설비 태그의 의미를 정리합니다.'),
        ('industrial-ai-assistant', 'Industrial AI Assistant', '알람 이력 조회', '설비 상태를 질문하면 답변과 함께<br>출처와 관측 시각을 보여 줍니다.'),
    ]
    top = ''.join(f'''<a data-go="{key}">{photo("Industry",img)}<div class="step"><em>0{i}</em>{task}</div>
                   <h3>{title} {ARROW}</h3></a>''' for i,(key,title,task,img) in enumerate(steps,1))
    bottom = ''.join(f'''<a data-go="{key}"><div class="step"><em>0{i}</em>{task}</div>
                      <h3>{title} {ARROW}</h3><p>{body}</p></a>''' for i,(key,title,task,body) in enumerate(more,5))
    return Page('industry','Industry','산업 데이터 솔루션',f'''<section id="industry" class="Industry">
      {header('Industry','솔루션 7종')}
      <main><h1>설비 신호에서 생산 지표까지</h1>
      <p>가상 PLC에서 수집한 신호와 작업지시를 바탕으로 설비종합효율(OEE)을 계산합니다.</p>
      <div class="flow">{top}</div><div class="more">{bottom}</div></main>
      {footer(SITE+'Industry/','전체 구성 보기','제품명을 선택하면 기능과 검증 결과를 볼 수 있습니다.')}</section>''')


def strip(items, cls=''):
    return f'<div class="strip {cls}">' + ''.join(
        f'<div><small>{k}</small><b>{v}</b></div>' for k,v in items) + '</div>'


def industry_cases():
    def shot(name):
        return photo('Industry',name)

    yield item('PLC_Simulation','Industry','PLC Simulator','가상 설비 제어',
        '비상 정지를 풀면<br>모터가 다시 돌까요?',
        [('정상 운전 중에는', '가상 컨베이어에 자기 유지 회로를 구성해 기동 버튼에서 손을 떼도 모터가 계속 돌도록 했습니다.'),
         ('비상 정지 후에는', '비상 정지 신호가 들어오면 자기 유지가 풀립니다. 비상 정지를 해제한 뒤 기동 버튼을 다시 눌러야 모터가 움직입니다.')],
        ('35개 항목 모두 통과', '래더 로직, 신호 매핑, 시나리오, 호스트 검사'),
        f'''<div class="plc">{shot('plc-cell')}<div class="signal">
          <svg viewBox="0 0 500 46"><path d="M16 5H294V39H494" fill="none" stroke="#65D5F4" stroke-width="4"/>
          <circle cx="16" cy="5" r="5"/><circle cx="152" cy="5" r="5"/><circle cx="294" cy="39" r="5"/><circle cx="454" cy="39" r="5"/></svg>
          <div><span>기동</span><span>버튼 놓음</span><span>비상 정지</span><span>비상 정지 해제</span></div></div></div>''',
        '모터 출력 변화 · 위쪽은 운전 상태, 아래쪽은 정지 상태',
        '래더 제어 · 가상 PLC &nbsp; / &nbsp; 2026년 12월 로컬 환경에서 검증')
    yield item('IIoT.Gateway.Solution','Industry','IIoT Gateway','설비 신호 수집',
        '통신이 끊겨도 측정값을<br>0으로 기록하지 않습니다.',
        [('장치별 신호 변환', '가상 PLC에서 Modbus로 읽은 값을 공통 태그로 변환해 OPC UA로 전달합니다.'),
         ('값과 함께 기록하는 정보', '측정값의 품질과 측정 시각, 수신 시각을 남깁니다. 연결이 끊기면 마지막 값과 현재 연결 상태를 따로 표시합니다.')],
        ('ForgeTwin 연동 확인', '태그의 값과 품질, 측정 시각과 수신 시각을 확인했습니다.'),
        f'''<div class="gateway"><h4>Modbus 채널 설정</h4>{shot("gateway-channel")}
         <div class="protocol"><b>가상 PLC</b><span>Modbus</span><b>Gateway</b><span>OPC UA</span><b>ForgeTwin</b></div>
         {strip([('정상 수신 · Good','64.5 °C'),('연결 끊김','새 측정값 없음')])}</div>''',
        '예제 채널을 등록한 화면과 온도 태그의 수신 상태 비교',
        'Modbus · OPC UA &nbsp; / &nbsp; 2026년 10월 가상 PLC 연동 시험')
    yield item('TwinForge','Industry','ForgeTwin','3D 공장 모니터링',
        '3D 공장에서 설비를 고르면<br>작업지시가 보입니다.',
        [('조립 라인 배치', '로봇과 이송 장치, 검사 센서를 격자에 맞춰 배치합니다. 설비를 선택하면 카메라가 해당 위치로 이동합니다.'),
         ('설비별 작업 확인', '설비 태그에 작업지시를 연결해 생산 계획과 실적을 비교합니다. 값이 들어오지 않은 구간에는 미수신 상태를 표시합니다.')],
        ('편집과 모니터링 분리', '화면에서 설비를 옮겨도 제어 명령은 전송되지 않습니다.'),
        f'''<div class="twin"><div class="mesh">{shot("assembly-floor")}</div>
        <div class="two">{shot("twin-monitor")}{shot("twin-orders")}</div></div>''',
        '자동차 조립 라인의 전체 배치와 설비 확대 화면, 작업지시 목록',
        '3D 공간 편집 · 설비 모니터링 &nbsp; / &nbsp; 2026년 12월 프런트엔드 예제')
    yield item('OEEAnalyzer','Industry','OEEAnalyzer','설비종합효율 분석',
        '생산이 멈춘 시간과<br>기록이 빠진 시간을 구분합니다.',
        [('작업지시별 효율 계산', 'Gateway의 설비 상태와 생산 수량에 ForgeTwin의 작업지시를 연결합니다. 가동률과 성능률, 양품률을 곱해 설비 효율을 구합니다.'),
         ('중복과 누락 처리', '같은 기록을 다시 받아도 생산 수량은 한 번만 더합니다. 계산에 필요한 자료가 없으면 결과를 비워 둡니다.')],
        ('무작위 400개 구간에서 결과 일치', '계산 방식 변경 전후의 결과를 비교했습니다.'),
        f'''<div class="oee"><div class="formula"><h4>설비종합효율 계산 예시</h4>
        <div class="meter"><svg viewBox="0 0 180 180"><circle cx="90" cy="90" r="78" fill="none" stroke="#d3e1f1" stroke-width="15"/>
        <circle cx="90" cy="90" r="78" fill="none" stroke="currentColor" stroke-width="15" pathLength="100" stroke-dasharray="85.5 100" transform="rotate(-90 90 90)"/></svg>
        <b>85.5<small>%</small></b></div>
        {strip([('가동률','100%'),('성능률','88.7%'),('양품률','96.4%')])}</div>{shot("oee-window")}</div>''',
        '시뮬레이터의 한 생산 구간을 계산한 예시와 실제 분석 화면',
        '생산 이력 · OEE &nbsp; / &nbsp; 2026년 11월 계산 결과 비교')
    yield item('DataNexus-Analytics','Industry','DataNexus Analytics','시계열 분석과 보고서',
        '측정값이 바뀐 시점을 찾고<br>분석 결과를 보고서로 남깁니다.',
        [('원본을 보존하는 데이터 탐색', 'CSV, 데이터베이스, 실시간 스트림에서 필요한 항목만 골라 시각별 변화량을 비교합니다.'),
         ('분석 결과 공유', '선택한 데이터를 CSV로 내보내고 Markdown 보고서에서 표와 목록이 어떻게 보이는지 확인합니다.')],
        ('데이터 재처리 검증', '중복 집계 여부와 빈 구간에 이전 값이 남는지 확인했습니다.'),
        f'''<div class="data"><h4>관측 시각별 측정값</h4>
        <svg viewBox="0 0 506 192"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#82bcff" stop-opacity=".45"/><stop offset="1" stop-color="#82bcff" stop-opacity="0"/></linearGradient></defs>
        <path d="M42 133L253 42L464 93V153H42Z" fill="url(#area)"/>
        <path d="M42 133L253 42L464 93" fill="none" stroke="currentColor" stroke-width="3"/>
        {''.join(f'<circle cx="{x}" cy="{y}" r="6"/><text x="{x}" y="{y-17}">{v}</text><text class="time" x="{x}" y="181">{t}</text>' for x,y,v,t in [(42,133,'72.50','09:00'),(253,42,'74.10','09:01'),(464,93,'73.20','09:02')])}
        </svg><div class="delta">09:01 &nbsp; +1.60 <i></i> 09:02 &nbsp; -0.90</div>{shot('data-grid')}</div>''',
        '교육용 예제의 측정값 변화와 온도 항목을 검색한 화면',
        'CSV · 데이터베이스 · Markdown &nbsp; / &nbsp; 2026년 11월 회귀 테스트')
    yield item('Industrial.AssetHub','Industry','Industrial AssetHub','설비 정보 관리',
        '태그 이름은 진동 속도인데<br>원본 키는 압력을 가리킵니다.',
        [('이름과 원본 키를 함께 확인', '설비 태그의 표시명과 원본 키가 서로 다른 물리량을 가리킬 때는 두 후보의 근거와 허용 단위를 나란히 보여 줍니다.'),
         ('검토 기준', '검토자는 측정 위치와 단위를 대조한 뒤 후보를 선택합니다. 해당 계측 지점이 지정한 설비에 속하는지도 확인합니다.')],
        ('잘못된 입력 차단', '단위가 맞지 않거나 측정 위치가 비어 있으면 저장을 막습니다.'),
        f'''<div class="asset">{shot('asset-studio')}
        <h4>‘3호기 진동 속도’의 후보 비교</h4>
        <div class="compare"><b>진동 속도</b><span>표시명 일치</span><strong>mm/s, m/s</strong></div>
        <div class="compare"><b>압력</b><span>원본 키 일치</span><strong>kPa, Pa, bar</strong></div></div>''',
        '로컬 편집기에서 예제 태그의 의미와 허용 단위를 검토하는 과정',
        '설비 온톨로지 · 태그 매핑 &nbsp; / &nbsp; 로컬 환경에서 초안 검토')
    yield item('industrial-ai-assistant','Industry','Industrial AI Assistant','설비 정보 조회',
        '알람이 없었는지, 이력을<br>읽지 못했는지 구분합니다.',
        [('근거가 남는 답변', '질문에서 설비와 조회할 기록을 구분합니다. 답변 옆에는 어떤 자료를 언제 관측했는지 표시합니다.'),
         ('기록이 일부만 도착한 경우', '설비 상태만 읽었다면 알람 이력이 빠졌다고 알립니다. 자료가 전혀 없을 때는 설비와 조회 시간을 다시 확인하도록 안내합니다.')],
        ('읽기 전용으로 설계', '모의 대화와 가상 PLC 조회를 각각 시험했습니다.'),
        f'''<div class="assistant">{shot('assistant-query')}
        <div class="compare"><b>일부 확인</b><span>설비 상태 확인 · 알람 이력 미수신</span></div>
        <div class="compare"><b>기록 없음</b><span>조회할 설비와 기간 재확인</span></div></div>''',
        '모의 알람 이력을 바탕으로 구성한 예제 답변과 자료 누락 시 안내',
        '개인 연구용 프로토타입 &nbsp; / &nbsp; 2026년 10월 로컬 환경에서 검증')


def teams():
    def shot(name):
        return photo('TeamProject',name)

    yield item('SORIBIT','TeamProject','소리빛','영상 접근성 · 3인 팀',
        '차가 지나가는 방향을 따라<br>화면 가장자리에 파형이 뜹니다.',
        [('담당 업무 · 소리 분석과 플레이어 개발', '소리의 세기와 방향을 분석해 재생 시점에 맞춰 파형과 진동을 연결했습니다. 웹과 Android에서 대사와 효과음 자막을 따로 켤 수 있게 했습니다.'),
         ('농인 3명과 진행한 시제품 체험', '참여자 두 명은 소리 크기를 보여 주는 막대 길이가 유용하다고 답했습니다. 색의 의미는 세 명 모두 알아보기 어려워했습니다.')],
        ('체험 의견을 반영한 화면', '기본 파형은 한 색으로 두고, 색상은 직접 고를 수 있게 했습니다.'),
        f'''<div class="soribit">{shot("soribit-shot-06")}<div class="two">{shot("soribit-shot-09")}{shot("soribit-shot-10")}</div></div>''',
        '최종 시연 영상 중 소리의 세기와 방향, 자막 위치, 휴대폰 진동 설정',
        '2026년 10월~12월 &nbsp; / &nbsp; 웹 · Android 시제품 &nbsp; / &nbsp; 팀원은 접근성 조사와 영상 제작 담당')
    yield item('smart-farm','TeamProject','Smart Grow','스마트팜 · 3인 팀 · 경기도지사상',
        '가상 온실에서 장비를 고르면<br>웹 제어 창이 열립니다.',
        [('담당 업무 · 웹과 3D 온실 연동', 'Blazor에서 Unity WebGL을 열고 장비 목록과 제어 창을 연결했습니다. 팀원은 Raspberry Pi에서 장비를 찾고 메시지를 중계하는 서버를 맡았습니다.'),
         ('센서와 구동 장치 제어', 'Arduino로 온습도 센서와 서보 모터를 시험하고, MQTT 메시지로 LED를 켜고 끄는 예제를 만들었습니다.')],
        ('2026년 9월 개인 후속 개발', '샘플 센서값으로 차트 갱신과 장비 등록을 확인했습니다.'),
        f'''<div class="farm"><div>{shot("greenhouse")}{shot("farm-hardware")}</div>
        <div>{shot("farm-visual")}{shot("farm-dashboard")}</div></div>''',
        '팀 전시용 모형 온실과 배선, 가상 온실의 장비 목록과 센서 차트',
        '2024년 4월~10월 &nbsp; / &nbsp; 모형 온실과 웹 대시보드 전시')


def games():
    def shot(name):
        return photo('Game',name)

    def triple(main, sub, detail):
        return f'<div class="triple">{shot(main)}<div class="two">{shot(sub)}{shot(detail)}</div></div>'

    def portrait(names, labels):
        return ('<div class="phones">'+''.join(f'<div>{shot(n)}<b>{k}</b></div>'
                                                for n,k in zip(names,labels))+'</div>')

    yield item('Dokebi-Punch-Fight','Game','도깨비 펀치','대전 격투 · 개발 중',
        '상대의 자세를 읽고<br>공격을 막거나 잡기를 피합니다.',
        [('공격과 방어의 선택', '서서 막기와 하단 방어를 구분했습니다. 상대가 잡기를 시도하면 점프로 피하고, 빈틈이 보이면 4단 연속기로 반격할 수 있습니다.'),
         ('입력 방식에 따른 조작', '키보드와 게임패드, 터치로 같은 기술을 씁니다. Galaxy A16에서 캐릭터 선택부터 대화, 터치 대전까지 확인했습니다.')],
        ('수호자 10명 · 대전 무대 10곳', '대화는 일러스트로, 전투 동작은 픽셀 그래픽으로 표현했습니다.'),
        triple('fight-battle','fight-roster','fight-dialogue'),
        'Galaxy A16에서 실행한 대전, 수호자 선택, 대화 화면',
        'Windows · Android &nbsp; / &nbsp; 수호자와 배경에 개발용 AI 생성 이미지 사용','wide fight')
    yield item('dokebi-punch-aos','Game','도깨비 펀치 AOS','팀 전략 · 프로토타입',
        '세 갈래 공격로를 따라<br>상대 진영의 코어를 공략합니다.',
        [('영웅에 따라 달라지는 위치', '수문장은 앞에서 공격을 받아 내고 남문사수는 뒤에서 지원합니다. 전장에는 서울의 명소 아홉 곳을 담았습니다.'),
         ('전투 상태와 입력 처리', '마우스로 이동과 기본 공격을 구분하고, 기술을 고른 뒤 방향이나 대상을 지정합니다. 기절, 속박, 침묵에 따라 가능한 행동이 달라집니다.')],
        ('5 대 5 연습 대전', '플레이어 한 명과 AI 아홉 명이 한 PC에서 대결합니다.'),
        triple('aos-tutorial','aos-pick','aos-gate'),
        'Windows에서 실행한 조작 연습, 영웅 선택, 모드 선택 화면',
        'Windows · 로컬 AI 연습 &nbsp; / &nbsp; 영웅과 전장에 개발용 AI 생성 이미지 사용','wide aos')
    yield item('Rythm2D_Game','Game','리듬 서울','리듬 액션 · 개발 중',
        '박자에 맞춰 누르는 순간과<br>손을 떼는 순간을 판정합니다.',
        [('음악 재생 시간을 기준으로', '탭, 길게 누르기, 옆 레인으로 잇기, 두 번 누르기, 손 떼기를 구분합니다. 각 입력의 시점을 곡의 재생 시간과 비교합니다.'),
         ('키보드와 터치 패드', '레인 수에 따라 3개, 5개, 7개의 키를 사용합니다. 길이가 다른 곡도 같은 기준으로 달성도를 비교할 수 있습니다.')],
        ('106곡 · 채보 318개', '오리지널 6곡과 추가 100곡에 세 가지 난이도를 적용했습니다.'),
        portrait(['rhythm-library','rhythm-five','rhythm-seven'],['선곡','5레인','7레인']),
        '곡 선택 화면과 5레인, 7레인 연주 화면 · 2026년 11월 기준',
        'Windows · Android &nbsp; / &nbsp; 캐릭터와 무대에 개발용 AI 생성 이미지 사용','rhythm')
    yield item('MoonlitYut','Game','윷놀이 연대기','전통 보드게임 · 개발 중',
        '모서리를 지나치면<br>지름길을 놓칩니다.',
        [('지나갈 때와 멈출 때', '말이 모서리를 지나친 경우와 그 자리에 도착한 경우를 구분합니다. 모서리에 멈추면 다음 차례에 안쪽 길로 갈 수 있습니다.'),
         ('말을 업고 잡는 규칙', '같은 편 말이 만나면 함께 이동합니다. 상대가 그 말을 잡으면 업힌 말까지 모두 출발점으로 돌아갑니다.')],
        ('1 대 1 대국 · 한 기기에서 2~4인', '혼자 연습할 때는 AI와 번갈아 윷을 던집니다.'),
        portrait(['yut-board','yut-guide','yut-story'],['대국','규칙 안내','인물 이야기']),
        '대국 결과에 따른 인물의 반응, 규칙 안내와 인물별 이야기',
        'Windows · Android &nbsp; / &nbsp; 인물 일러스트에 개발용 AI 생성 이미지 사용','yut')
    yield item('CYBERMENTICS','Game','CYBERMENTICS','아케이드 슈팅 · 프로토타입',
        '적의 탄환을 광선검으로 쳐내는<br>세로형 슈팅 게임입니다.',
        [('거리에 따라 바뀌는 전투', '이동하며 사격하다가 탄환이 가까워지면 광선검으로 베거나 반사합니다. 대시로 탄막을 벗어나 다음 사격 위치를 잡습니다.'),
         ('PC와 모바일 조작', 'PC에서는 키보드로, Android에서는 화면의 버튼으로 조작합니다. 도입부 이야기는 일곱 컷으로 구성했습니다.')],
        ('난이도 선택부터 전투와 재도전까지', '후반 일부 구간은 초반 전투를 재사용한 시제품입니다.'),
        triple('cyber-mantis','cyber-seoul','cyber-still-8'),
        '첫 스테이지의 도입부 원화 중 MANTIS와 서울 야경, 경보가 울리는 순간',
        'PC 웹 · Android &nbsp; / &nbsp; 게임에 수록된 스토리 원화','wide cyber')


def films():
    winners = [
        ('nodong','5j6w0GYeLEo','빛으로 깨어난 노동당사','최우수상','0:50','세로 새로운 철원노동당사 AI 쇼츠 공모전',
         '해가 진 뒤 철원 노동당사에 불이 들어옵니다. 건물의 윤곽을 따라 번지는 빛으로 국가유산을 소개한 세로 영상입니다.','쇼츠 · 1인 제작'),
        ('seongnam','xgYSuaictrI','나를 안아준 도시, 성남','우수상','2:58','성남시 AI 활용 중독예방콘텐츠 제작 공모전',
         '중독 예방을 주제로 성남의 이야기를 노래와 그림에 담았습니다. 음악과 이미지는 생성형 AI로 제작했습니다.','뮤직비디오 · 1인 제작'),
        ('wanju','HBDcEvUrSuc','완주의 의미','장려상','3:06','경기북부발전 AI 콘텐츠 제작 캠프',
         '소년의 낡은 로봇이 DMZ 마라톤을 완주하는 이야기입니다. 나흘간 혼자 기획하고 제작했습니다.','뮤직비디오'),
        ('bam','2xLjKCv-nOA','도깨비 밤마당','장려상','1:00','게임인재단 한국전통놀이 창작 콘텐츠 공모전',
         '밤마당에 모인 도깨비들이 노는 모습을 통해 한국의 전통놀이를 소개한 뮤직비디오입니다.','뮤직비디오'),
        ('sandwich','_Rl8mwK6S80','세계에서 제일 맛있는 샌드위치는?','장려상','1:00','제3회 퀴즈노스 영상 콘테스트 AI 부문',
         '샌드위치를 소재로 노래와 영상을 AI로 제작해 1분짜리 세로 영상으로 완성했습니다.','쇼츠 · 1인 제작'),
    ]
    other = [
        ('W2KmuAVP2u4','호랑이 형제의 포옹','단편 영화','백두호랑이와 벵골호랑이로 그린 한국과 인도의 만남','1:01'),
        ('8eI5-Sr8kmI','Layer Land','게임 예고편','용과 골렘, 하늘고래가 등장하는 판타지 세계','2:00'),
        ('RfR4I4LewQY','수호신의 모자','단편 애니메이션','음악과 목소리, 효과음으로 들려주는 상주 이야기','3:51'),
        ('7Qjc_HtdqlY','춤춰라 사천아','지역 홍보 영상','2025 사천 방문의 해를 기념한 공모전 출품작','1:30'),
        ('yopyi3lc0ks','Fairy Tale Library at Night','음악 영상','밤의 도서관을 상상하며 듣는 독서용 음악','2:50:00'),
    ]
    def movie(row):
        img,code,title,prize,time,contest,desc,genre = row
        return f'''<a href="https://www.youtube.com/watch?v={code}">
        <div class="poster">{photo("Vedio","award-"+img)}<span>{PLAY}{time}</span></div>
        <div class="prize">{prize}<i></i>{contest}</div><h3 data-fit>{title}</h3>
        <p>{desc}</p><b class="genre">{genre}</b></a>'''
    yield Page('awards','Vedio','영상 공모전 수상작',f'''<section id="awards" class="Vedio">
      {header("Vedio","RAK · 2025년 수상작")}
      <main><h1>영상 공모전 수상작</h1><div class="feature">{''.join(movie(r) for r in winners[:2])}</div></main>
      {footer(CHANNEL,'RAK 채널 보기','수상작 5편 &nbsp; / &nbsp; 작품을 선택하면 YouTube에서 재생됩니다.')}</section>''')
    rows = ''.join(f'''<a href="https://www.youtube.com/watch?v={code}">{PLAY}<b>{title}</b>
                     <span>{genre}</span><p>{desc}</p><strong>{time}</strong></a>'''
                   for code,title,genre,desc,time in other)
    yield Page('films','Vedio','장려상 수상작과 그 외 영상',f'''<section id="films" class="Vedio">
      {header("Vedio","RAK · 수상작과 그 외 영상")}
      <main><div class="feature">{''.join(movie(r) for r in winners[2:])}</div>
      <div class="playlist"><h2>그 외 영상</h2>{rows}</div></main>
      {footer(CHANNEL,'RAK 채널 보기','2025년 공모전 장려상 수상작 3편 &nbsp; / &nbsp; 작품을 누르면 YouTube에서 재생됩니다.')}</section>''')


def pages():
    return [cover(), industry(), *industry_cases(), *teams(), *games(), *films()]

