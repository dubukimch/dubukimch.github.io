# 사이트에 사용한 외부 자산과 라이선스

갱신 2026-11-20. 이 사이트는 GitHub Pages 정적 호스팅에서 동작하며, 외부 CDN·웹폰트 서비스·분석 스크립트·외부 API에 접속하지 않습니다. 유료 라이선스·유료 템플릿·스톡 이미지는 사용하지 않았습니다.

## 사이트에 포함된 외부 자산

| 자산 | 위치 | 라이선스 | 출처 |
|---|---|---|---|
| Pretendard Variable 1.3.9 (글꼴) | `assets/fonts/pretendard/` | SIL Open Font License 1.1 — `assets/fonts/pretendard/LICENSE.txt` | https://github.com/orioncactus/pretendard |
| Lucide 아이콘 (SVG 일부) | `assets/icons/lucide/` | ISC License — `assets/icons/lucide/LICENSE-Lucide.txt`, 출처 기록 `SOURCES.md` | https://lucide.dev |

## 빌드 도구 (사이트에 포함되지 않음)

| 도구 | 용도 | 라이선스 |
|---|---|---|
| Python 표준 라이브러리 | `scripts/build-portfolio.py`, `scripts/verify-portfolio.py`, `scripts/serve-local.py` | PSF License |
| Pillow | `scripts/optimize-portfolio-images.py`의 WebP 리사이즈·압축 (로컬 가상환경에서만 사용) | MIT-CMU (HPND) License |

자바스크립트(`assets/js/portfolio.js`)와 스타일(`assets/css/portfolio.css`)은 이 저장소에서 직접 작성했고 외부 라이브러리를 쓰지 않습니다.

## 이미지 출처

- `assets/portfolio/**` 의 모든 이미지는 작업공간의 각 프로젝트 저장소에 있는 실행 화면 캡처·아트를 웹용으로 줄인 것입니다. 원본 경로는 `content/portfolio/image-sources.json`에 기록되어 있습니다.
- 산업 제품 화면은 로컬 개발 환경에서 직접 캡처했습니다. 캡처 날짜는 각 페이지 캡션에 적었습니다.
- 게임 3종의 캐릭터·배경·UI 아트는 각 게임 저장소의 출처 기록대로 AI 이미지 생성 도구(ChatGPT/Codex 내장 이미지 생성, VARCO 3D 등)로 만든 프로토타입 에셋이며, 상용 배포 권리 확인을 뜻하지 않습니다. 게임 스크린샷에 렌더링된 서드파티 Unity 에셋(셰이더·환경·애니메이션)의 원본 파일은 배포하지 않습니다.
- 게임 효과음(Sonniss GDC 번들)과 음원 파일은 이 사이트에 포함하지 않았습니다.
- SORIBIT·스마트팜은 팀 프로젝트입니다. 화면 캡처와 슬라이드는 팀 저장소·프로젝트 자료에서 가져왔고, 팀원 실명·내부 서류·시험 영상 원본은 싣지 않았습니다.

## 기존 문서

`assets/docs/` 의 PDF·PPTX는 이전 판의 산업 포트폴리오·사용 매뉴얼·스마트팜 포트폴리오이며 그대로 보존했습니다. 매뉴얼 생성과 아이콘 출처는 `README.md`, `CONTENT_GUIDE.md`, `assets/icons/lucide/SOURCES.md`를 따릅니다.
