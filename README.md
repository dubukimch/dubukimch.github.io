# dubukimch 포트폴리오

산업 데이터 솔루션 7종, 팀 프로젝트 2종, 게임 5편과 RAK의 수상 영상 5편을 비롯한 영상 작업을 둘러보는 정적 사이트다.

| 페이지 | 내용 |
| --- | --- |
| `/` | My Ability City. 개발 중인 신도시를 그린 픽셀아트 도시다. 네 구역의 간판은 분야 홈으로, 완공된 건물과 그 간판은 작품 19곳으로 이어지고, 사이의 필지는 공사 중이다. 상을 받은 작품의 간판에는 상의 등급에 맞는 메달이 걸려 있다. 도심 둘레는 중심에서 멀수록 개발이 덜 된 외곽으로 화면 끝까지 이어지며 링크가 아니다. 도시에서 누르면 터널을 지나 도착 페이지가 펼쳐진다. |
| `/Industry/` | 7개 제품 화면과 데이터 흐름을 잇는 관계도, 솔루션별 제품 소개와 조작 시연. 스크롤에 맞춰 장면이 이어진다. |
| `/TeamProject/` | 두 팀의 포스터 릴, 소리빛 최종 시연, Smart Grow의 온실·측정·제어 과정과 역할 기록 |
| `/Game/` | 게임 카트리지 다섯 개와 기기별 작품 선택, 게임별 플레이 안내 |
| `/Vedio/` | RAK 채널 영상 10편과 YouTube 플레이어. 수상작 다섯 편은 홈의 건물에서 `?film=` 주소로 바로 열린다. |

## 취업용 PDF

저장소 루트에서 PowerShell로 `./scripts/build-career-pdfs.ps1`을 실행하면 PDF 19개를 `output/pdf/`에 정리하고 `output/dubukimch_포트폴리오.zip`으로 묶습니다. 같은 이름의 결과 파일은 새로 만든 파일로 교체합니다. 웹사이트의 배포 파일은 바뀌지 않습니다.

| 폴더 | 내용 |
| --- | --- |
| `01_전체` | 네 분야를 모은 18쪽 포트폴리오 |
| `02_분야별` | 산업 데이터 솔루션, 팀 프로젝트, 게임 개발, 영상 제작 |
| `03_산업_솔루션별` | 솔루션 7종의 기능과 검증 결과 |
| `04_팀_프로젝트별` | 소리빛과 Smart Grow의 담당 업무와 성과 |
| `05_게임별` | 게임 5편의 플레이 방식과 개발 단계 |

인쇄용 원고와 이미지 선택은 `scripts/career-pdf/portfolio.py`, 디자인은 같은 폴더의 `layout.css`에서 수정합니다. 기존 작품의 설명을 바꾸면 PDF 원고에도 반영해 주세요. 생성 시 사이트맵, 영상 주소, 이미지, 글자 넘침, PDF 본문과 링크를 검사합니다.

백엔드·데이터 연계·AI 서비스 직무에 지원할 때 쓰는 12쪽 판은 `python scripts/career-pdf/jobfit.py`로 따로 만들며 `output/pdf/06_지원용/`에 저장합니다. 핵심 역량 표, 산업 솔루션 7종, 팀 프로젝트 2건을 담습니다. 쪽마다 사이트 화면을 안내 문구째 캡처해 싣고 짧은 항목만 덧붙이며, 자세한 내용은 사이트의 해당 페이지로 연결합니다. 사이트 화면이 바뀌면 `node scripts/career-pdf/capture.mjs`로 `scripts/career-pdf/captures/`의 캡처를 다시 만듭니다(공개 사이트를 읽으며, 이름 앞부분을 인자로 주면 그 캡처만 갱신). 문구는 `jobfit.py`, 디자인은 `jobfit.css`에 있고, 기술 표기는 각 솔루션 저장소의 현재 구성과 맞춰 둡니다. `--draft 파일.html`을 붙이면 인쇄용 HTML만 씁니다.

Node.js 22 이상, Chrome 또는 Edge, Python 3.10 이상과 ReportLab, pypdf가 필요합니다. PowerShell 스크립트는 설치된 Codex PDF 도구의 Python 또는 시스템 Python을 사용합니다. 준비된 Python에서 `python scripts/career-pdf/build.py`를 직접 실행해도 됩니다.

## Docker 미리보기

Python 3.10 이상과 Docker Compose를 사용한다. 저장소 루트에서 실행한다.

```powershell
python scripts/build-portfolio.py
python scripts/verify-portfolio.py
docker compose up -d --force-recreate
```

[로컬 포트폴리오 열기](http://127.0.0.1:5190/)

내용을 바꾼 후 같은 명령을 실행하면 새 결과로 교체된다. 포트를 변경하려면 Compose 실행 전에 `$env:PORTFOLIO_PORT`를 설정한다. 종료는 `docker compose down`이다. 기존 이미지로만 실행할 때는 `docker compose up -d --force-recreate --pull never`를 사용한다.

## 편집과 검증

각 경로의 `index.html`을 직접 편집한다. 메인의 스타일은 `assets/studio/park.css`, 도시는 `assets/studio/pixel-city/`에 있다. 도시는 Canvas 2D로 그리며, 건물은 층별 픽셀 조각을 로드할 때 한 번 쌓아 두고 움직이는 것만 다시 그린다. 기본 배율은 구역 간판, 건물, 작품명 간판이 모두 보이는 가장 큰 정수 배율로 정해지고, 이동과 줌은 그려 둔 범위 안에서만 된다. 외곽 배치는 `city.js`에 있다. 건물 간판의 그림은 `python -P scripts/build-pixel-city-art.py`가 각 작품의 대표 화면을 줄여 `billboards.png`로 만든다(Pillow 필요). 수상작은 홈의 작품 링크에 `data-award`(`bronze`·`silver`·`gold`·`grand`)를 달면 간판에 메달이 그려지고, 말풍선과 바로가기에는 `assets/studio/awards/`의 메달 그림을 쓴다. 가로 화면에서는 Vedio가 오른쪽 위, Team Project가 오른쪽 아래 구역이고 세로 화면에서는 메뉴 순서대로 놓인다. 분야별 스타일·스크립트·선별 이미지는 해당 분야 폴더에 있다.

분야 페이지의 스크롤 연출은 `assets/studio/scroll-scenes.js`와 `scroll-scenes.css`를 함께 쓴다. 등장, 고정 장면의 진행률, 단계 전환, 시차를 `data-` 속성으로 지정하며 사용법은 스크립트 머리말에 있다. 모션 감소 설정이나 스크립트가 없는 환경에서는 일반 문서로 읽힌다. 홈에서 다른 페이지로 넘어가는 터널 전환과 페이지 간 화면 전환은 빌드가 모든 페이지에 넣는 `assets/studio/navigation.js`와 `navigation.css`가 맡는다. 도시는 `CityWarp.go(주소, {x, y, color})`를 호출하고, 도착 페이지는 준비가 끝나면 터널을 연다. 분야와 작품 경로의 기준은 `scripts/build-portfolio.py`의 `COLLECTIONS`다. 게임·산업·팀 프로젝트를 추가하면 해당 분야 목록에도 링크한다. 근거와 공개 자료 편집 기준은 [콘텐츠 가이드](CONTENT_GUIDE.md)에 있다.

빌드는 등록된 페이지와 실제 참조하는 공개 자산을 `.local-preview/public/`에 조립한다. Docker는 이 디렉터리 하나를 읽기 전용으로 서비스한다. GitHub Pages로 공개할 때도 이 폴더의 **내용만** 배포 대상으로 사용한다. 저장소에는 과거 자료, 로컬 경로를 기록한 매니페스트와 추적된 브라우저 작업 파일이 함께 있다. `sitemap.xml`, 이전 주소용 이동 페이지와 글꼴 라이선스는 빌드에 포함된다. Linux에서 빌드하면 대소문자만 다른 구형 게임 주소용 이동 페이지도 생성된다. Windows 미리보기는 Caddy가 같은 경로를 처리한다.

빌드 없이 작업 중인 파일을 공개판과 같은 조건(내비게이션 주입, 같은 보안 정책)으로 보려면 `python scripts/serve-source.py --port 5205`를 쓴다. 스크롤 연출과 캔버스처럼 움직이는 화면은 `scripts/headless.mjs`로 설치된 Chrome을 구동해 확인한다. `node scripts/measure-frames.mjs http://127.0.0.1:5205/Game/`는 정지 상태와 스크롤 중의 프레임 간격을 CPU 1배·4배 조건에서 잰다.

새 분야나 작품 페이지에는 기존 페이지의 `fullscreen.css`, `fullscreen.js`, 웹 앱 매니페스트와 홈 화면 아이콘 링크를 함께 넣는다. iPhone에서는 Safari의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하고 ‘웹 앱으로 열기’가 표시되면 켠다. 추가한 아이콘으로 포트폴리오를 열면 주소창 없이 분야와 작품 페이지를 둘러볼 수 있다.

로컬 브라우저 검사는 실행 중인 Docker에 대해 `node scripts/capture-portfolio.mjs`로 수행한다. Node 22 이상과 설치된 Chrome 또는 Edge를 사용한다. 데스크톱·모바일 캡처와 결과는 `.local-preview/screens/`에 저장된다.

이전 판 산업 매뉴얼·통합 PDF 및 생성 원본은 저장소에 보관되어 있다. 이번 판의 소스와 실행 방법은 위의 경로를 따른다.
