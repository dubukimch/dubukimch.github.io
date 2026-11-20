# dubukimch Portfolio

`https://dubukimch.github.io/`의 정적 포트폴리오다. 2026-11-20부터 산업 소프트웨어 7종, Unity 게임 3종, 팀 프로젝트 2종을 하나의 사이트로 묶는다.

## 통합 포트폴리오 구조 · 2026-11-20

| 경로 | 성격 |
|---|---|
| `/` | 전체 작업을 한눈에 보는 전시형 홈 |
| `/Game/`, `/Industry/`, `/side-project/` | 분야별 서브 메인(전시) |
| `/Game/<저장소명>/` 3개, `/Industry/<저장소명>/` 7개, `/side-project/SORIBIT/`, `/side-project/smart-farm/` | 프로젝트별 소개·안내 페이지 |

GitHub Pages는 경로 대소문자를 구분한다. 폴더 이름은 `content/portfolio/site.json`의 `slug`와 각 저장소 이름을 그대로 쓴다.

- 원본 데이터: `content/portfolio/site.json`(홈·서브 메인·내비게이션·기존 URL 리다이렉트), `content/portfolio/<Game|Industry|side-project>/<저장소명>.json`(프로젝트별 제목·요약·사실·블록·테마·미확인 항목)
- 이미지: `content/portfolio/image-sources.json`(원본 경로·자르기·최대 폭) → `assets/portfolio/**.webp`와 `content/portfolio/image-manifest.json`
- 디자인·동작: `assets/css/portfolio.css`, 생성된 `assets/css/portfolio-themes.css`, `assets/js/portfolio.js`, `assets/js/portfolio-boot.js`
- 디자인 컨셉 "Ink & Signal"(2026-11-20 전면 개편): 먹색 바탕 위에 페이지마다 다른 강조색으로 물드는 WebGL 잉크 셰이더 배경(직접 작성한 GLSL, 라이브러리 없음), 대형 가변 폰트 타이포, 필름 그레인. 모션은 글자 단위 등장, 클립 리빌, 패럴랙스, 스크롤 속도에 반응하는 마키, 3D 틸트 인 프레임, 커서 추적 미리보기, 스포트라이트 카드, 마그네틱 버튼, View Transitions 페이지 전환이다. 프레임워크·번들러·외부 요청 없이 동작하고 `prefers-reduced-motion`에서는 모션을 끈다.
- 기존 매뉴얼·기술 문서 페이지(`styles.css`, `manuals.css`)는 `assets/css/legacy-ink.css`를 마지막에 불러 같은 색 체계로 맞춘다(빌드가 `<head>`에 주입, 레이아웃·내용은 그대로).
- 생성기: `scripts/build-portfolio.py`(Python 표준 라이브러리만 사용, 생성된 HTML을 커밋)
- 기존 URL `plc-simulation.html` 등 7개는 새 경로로 이동하는 리다이렉트 페이지다. `manuals.html`, `manual-*.html`, `technical.html`, `presentation.html`과 `assets/docs`의 PDF·PPTX는 그대로 두고 새 구조로 링크를 연결한다.
- 외부 자산과 라이선스: `LICENSES.md`

### 다른 저장소의 결과로 갱신하는 순서

1. 해당 프로젝트 JSON의 문구·사실·갤러리 항목을 고친다. 수치는 날짜와 범위를 함께 적고, 확인하지 못한 것은 `pending`에 남긴다.
2. 새 스크린샷은 `image-sources.json`에 항목을 추가한다(`@ws/<저장소>/<경로>`는 작업공간의 형제 저장소를 읽기만 한다).
   움직이는 캡처(GIF)는 `"animate": true` 항목으로 애니메이션 WebP를, 같은 원본에 `"frame": n` 항목으로 정지 프레임을 만든다. 프로젝트 JSON의 이미지 항목에 `"image"`(정지)와 `"anim"`(움직임)을 함께 적으면 `prefers-reduced-motion`에서 정지 프레임을 보여 준다.
3. 아래 명령을 차례로 실행한다. 이미지 변환에는 Pillow가 필요하며 페이지 생성에는 필요 없다.

```powershell
python scripts/optimize-portfolio-images.py
python scripts/build-portfolio.py
python scripts/verify-portfolio.py
python scripts/serve-local.py --port 5190
node scripts/capture-portfolio.mjs
```

`verify-portfolio.py`는 모든 HTML의 로컬 링크·이미지·앵커를 대소문자까지 검사한다. `capture-portfolio.mjs`는 설치된 Chrome/Edge를 DevTools 프로토콜로 띄워 데스크톱 1440px·모바일 390px 전체 페이지를 `.local-preview/2026-11-20/`에 캡처하고 콘솔 오류·실패 요청·깨진 이미지·가로 넘침을 `report.json`으로 남긴다. 로컬 서버는 GitHub Pages처럼 없는 경로에 `404.html`을 돌려준다.

`scripts/build-current-site.py`는 이제 `index.html`과 기존 상세 URL 7개를 덮어쓰지 않는다. 매뉴얼을 다시 만든 뒤에는 `build-portfolio.py`를 실행해 링크를 새 구조로 다시 연결한다.

---

## 이전 판: Industrial Systems Portfolio (2026-10)


일곱 산업 소프트웨어의 화면, 역할과 설계 판단을 소개하는 정적 포트폴리오다. 제품 소개와 포트폴리오 PDF는 **2026-10-23**, 통합·솔루션별 사용 매뉴얼은 **2026-10-25 이미지 호환성 복구판**이다. 공개 주소는 `https://dubukimch.github.io/`다.

## 웹 디자인 · 2026-10-26

따뜻한 오프화이트·포리스트·세이지 색상과 `dubukimch` 워드마크를 사용한다. 홈은 TwinForge의 실제 화면을 대표 이미지로 제공하고, 일곱 프로젝트에 역할별 Lucide 아이콘과 상세·매뉴얼 링크를 배치한다. 18페이지가 같은 헤더·타이포그래피·버튼·모바일 스타일을 공유한다. `DESIGN_VERSION`은 웹 스타일 캐시 버전이며 캡처와 PDF의 근거 날짜는 그대로 유지한다.

2026-10-27부터 Pretendard Variable v1.3.9를 같은 사이트에서 제공한다. 제목의 굵기·자간을 완화하고 본문·메뉴·입력 요소까지 통일했다. 원본 글꼴과 SIL OFL 1.1 라이선스는 `assets/fonts/pretendard/`에 함께 보관하며 폰트 CDN에는 접속하지 않는다. 새 패키지 의존성과 이미지 생성은 사용하지 않는다.

OEEAnalyzer의 홈 카드·상세 대표 화면은 2026-09-16의 실제 Final 분석 캡처다. 상세에는 Data Sources·Processing Rules·Window Ledger·TwinForge External OEE와 2026-10-23 로그인 화면을 추가했다. `content/oee-screens.json`에 설명·원본 경로·각 캡처 날짜를 보관한다. 과거 캡처를 새 실행으로 표현하지 않으며 TwinForge의 Provisional 결과와 Final 조회 결과를 구분한다. 10월 사용 매뉴얼·PDF의 실행 검증 범위와 원본은 그대로 보존한다.

## 현재 원본

- `content/projects.json`: 일곱 제품의 문제·구현·역할·검증 범위와 남은 개선
- `content/screenshots.json`: 로컬 캡처 경로·엔드포인트·설명 manifest
- `content/oee-screens.json`: OEE 상세의 실제 동작 화면·설명·촬영일과 출처
- `assets/screenshots/2026-10-23/`: 직접 실행한 로컬 UI 7개
- `assets/css/styles.css`, `assets/js/main.js`: 반응형 디자인·검색·역할 필터·키보드 갤러리
- `scripts/build-current-site.py`: 홈·상세 7개·아키텍처·문서 안내·매뉴얼 모음·솔루션별 웹 매뉴얼 7개, 총 18페이지 생성
- `scripts/build-current-pdf.py`: 같은 원본으로 가로형 A4 11쪽 PDF 생성
- `assets/docs/industrial-platform-portfolio-2026-10-23.pdf`: 현재 제출본
- `assets/docs/manuals/`: 통합 PDF·PPTX와 `solutions/`의 솔루션별 PDF·PPTX 14개, 총 16개 문서. 예전 2026-10-24 통합 URL도 복구판 바이트로 연결한다.
- `content/manual-publication.json`: 16개 문서의 SHA·파일 크기·슬라이드 수·솔루션별 실제 동작 페이지와 새 캡처 근거
- `content/manuals.json`, `content/manual-assets.json`: 41개 동작과 PDF 페이지·원본 캡처·공개 자산 SHA 기록
- `manuals.html`, `manual-*.html`: 검색 가능한 매뉴얼 모음과 실제 캡처 38장을 담은 솔루션별 안내
- `scripts/sync-manual-content.py`, `scripts/manual_pages.py`: 확정된 매뉴얼의 공개 자산 동기화와 웹 렌더링
- `assets/css/manuals.css`, `assets/js/manuals.js`: 반응형 읽기 화면·동작 목차·매뉴얼 검색

정적 페이지는 설비나 AI 서비스에 접속하지 않는다. 제품별 로컬 작업 공간 링크는 loopback에서 미리 볼 때만 표시한다. 필터·검색은 브라우저에서만 처리하며 사용자 입력을 외부로 보내지 않는다. JavaScript가 없으면 모든 프로젝트와 내비게이션을 볼 수 있다.

## 로컬 실행과 확인

저장소 루트에서 실행한다. 정적 서버는 Python 표준 라이브러리만 필요하며, 문서 검증에는 기존 번들 런타임의 pypdf·Pillow를 사용한다.

```powershell
python scripts/serve-local.py --port 5190
```

미리보기는 `http://127.0.0.1:5190/`다. 서버는 loopback에 바인딩하고 숨김 경로를 GET/HEAD 모두 404로 처리한다. 미리보기 보안 헤더가 GitHub Pages에 자동 적용되는 것은 아니다.

```powershell
python scripts/verify-current-site.py --port 5190
python scripts/verify-manual-site.py
node --check assets/js/main.js
node --check assets/js/manuals.js
python scripts/serve-local.py --port 5190 --stop
```

검사는 로컬 링크·리소스·앵커, 7개 캡처 manifest, 제출 PDF와 사이트 PDF의 SHA256, 상위 `포트폴리오` 미러의 HTML/CSS/JS/이미지/PDF 일치를 확인한다. 외부 GitHub와 로컬 제품 링크는 요청하지 않는다. 검색·필터·갤러리·모바일 메뉴와 반응형 레이아웃은 브라우저에서 별도로 확인한다.

## 재생성

```powershell
python scripts/build-current-site.py
python scripts/build-current-pdf.py
python scripts/build-current-site.py
```

사이트 생성기는 기존 캡처를 덮어쓰지 않는다. `assets/screenshots/{date}/{id}.jpg`와 `suite.jpg`를 준비한 뒤 실행한다. PDF 생성기는 현재 프로젝트 7개 캡처가 모두 준비되지 않으면 중단하며 과거 이미지를 새 캡처로 복사하지 않는다. 마지막 사이트 생성은 현재 PDF·캡처까지 상위 `포트폴리오` 폴더에 동기화한다. 과거 자산과 PDF는 이력으로 보존한다.

기존 상세 절차 원문과 38개 원본 캡처는 상위 `솔루션_사용매뉴얼/2026-10-24`에 동결 보존한다. 새 문서와 재촬영의 정식 원본은 `솔루션_사용매뉴얼/2026-10-25/publication-manifest.json`이다. 사이트 생성기는 이 manifest의 16개 문서 해시를 확인해 ASCII 다운로드 경로로 복사하며, `captureOverrides`의 실제 새 캡처와 실행 근거를 웹 안내·공개 Markdown에 반영한다. 원문 절차나 과거 증거 파일은 변경하지 않는다. 원본 폴더가 없는 공개 체크아웃에서는 함께 제공된 `content/manuals.json`과 공개 자산으로 재생성한다. 임시 검수본은 `python scripts/build-current-site.py --publication-manifest <manifest 경로>`로 지정할 수 있다.

각 제품 상세 페이지의 ‘직접 사용하는 순서’에서 **해당 솔루션의 PDF·PPTX**를 먼저 제공하고, 웹 매뉴얼·Markdown·통합본 해당 장도 연결한다. 웹의 각 동작은 솔루션 전용 PDF의 정확한 로컬 페이지로 이동하며 통합본 페이지도 함께 안내한다. 통합본 장 시작은 PLC 6 / Gateway 12 / Twin 17 / OEE 24 / Data 31 / Assistant 37 / AssetHub 45쪽이다. 사이트와 상위 `포트폴리오` 미러의 모든 문서는 동일하다.

복구판은 잘못된 SVG 대체 이미지에 의존하지 않고 실제 PNG 아이콘을 PPTX에 내장한다. 검증기는 8개 PPTX의 모든 래스터 이미지 디코딩, 8개 PDF의 페이지 수, 문서 해시와 동작별 페이지를 검사한다. DataNexus의 파일 수집·그리드·보고서는 대비 보정 후 2026-10-25 다시 촬영했다. 보고서 생성·Preview·Copy MD·Download .md와 복사/저장 내용 일치를 확인했으며 실제 저장 파일도 실습 자료에 포함한다. OEE 인증 이후 3개 절차는 미실행 상태로 유지한다.

웹 생성에는 Python 표준 라이브러리, PDF에는 기존 ReportLab·Pillow·pypdf와 `C:/Windows/Fonts/malgun.ttf`, `malgunbd.ttf`를 사용한다. OS/2 임베딩 플래그가 허용값 0 또는 8일 때만 PDF에 부분 임베딩한다. Windows 글꼴 파일 자체는 사이트에 복사하지 않는다. PDF는 전 페이지를 렌더링해 시각 확인한다. 새 패키지·외부 AI API는 사용하지 않는다.

## 검증 근거의 날짜와 범위

- **2026-10-23**: AssetHub 기반·Host 75개, Assistant C# 52개와 결정적 채팅 smoke PASS. 현재 Assistant는 PLC/Twin HTTP adapter를 구성하고 나머지 네 출처를 Mock으로 유지한다. 답변·지식·음성은 Fake다. Suite는 일곱 고정 로컬 경로의 HTTP 응답을 관측하며 데이터 전송 성공과 구분한다.
- **2026-10-09**: 격리 Docker fixture 29개 PASS, Assistant C# 계약 51개 PASS. PLC → Gateway Modbus → Twin OPC UA의 값·품질·원본/수신 시각과 다섯 제품의 제한된 로그 → Fake 답변 출처를 확인했다.
- **2026-10-05**: 실제 MySQL 인증 25개, OEE .NET 35개, Twin .NET 45개 PASS. 각기 다른 fixture의 과거 검증 기록이다.
- **현재 화면**: 일곱 로컬 UI의 캡처와 역할 설명. 화면에서 확인한 서비스 상태와 과거 통합 검증을 혼합하지 않는다.

OEE sample/context가 없는 NoData와 DataNexus Kafka 미연결은 전체 생산 흐름 성공을 의미하지 않는다. AssetHub는 로컬 자산·의미·관계 초안 구현 단계이며 운영 승인 API·원장·표준 AAS runtime·외부 Assistant 연동은 미완료다. 실장비·실제 외부 LLM 답변 품질·표준 적합성·운영 배포 승인은 별도 범위다.

GitHub 원격 반영이나 게시 완료는 로컬 파일 생성과 별개다. 기존 `capture-industrial-portfolio.mjs`, `build-portfolio-pdfs.py`와 2026-10-05 자산은 보존 자료이며 현재판 재생성 도구가 아니다.
