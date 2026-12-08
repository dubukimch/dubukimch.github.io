# dubukimch 포트폴리오

산업 데이터 솔루션 7종, 팀 프로젝트 2종, 게임 5편과 RAKI의 영상 작업을 둘러보는 정적 사이트다.

| 페이지 | 내용 |
| --- | --- |
| `/` | My Ability City. 화면 전체를 채운 도심과 상단 바로가기에서 네 분야와 개별 작품으로 입장한다. 낮·노을·밤·새벽이 자동으로 바뀌며, 도시 시각 옆에서 시간대를 고를 수 있다. |
| `/Industry/` | 7개 제품 화면과 데이터 흐름을 잇는 관계도, 솔루션별 제품 소개와 조작 시연 |
| `/TeamProject/` | 두 팀의 포스터 릴, 소리빛 최종 시연, Smart Grow의 온실·측정·제어 과정과 역할 기록 |
| `/Game/` | 게임 카트리지 다섯 개와 기기별 작품 선택, 게임별 플레이 안내 |
| `/Vedio/` | RAKI 채널 영상 6편과 YouTube 플레이어 |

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

각 경로의 `index.html`을 직접 편집한다. 메인의 스타일·WebGL과 정적 대체 이미지는 `assets/studio/`에, 분야별 스타일·스크립트·선별 이미지는 해당 분야 폴더에 있다. 분야와 작품 경로의 기준은 `scripts/build-portfolio.py`의 `COLLECTIONS`다. 게임·산업·팀 프로젝트를 추가하면 해당 분야 목록에도 링크한다. 근거와 공개 자료 편집 기준은 [콘텐츠 가이드](CONTENT_GUIDE.md)에 있다.

빌드는 등록된 페이지와 실제 참조하는 공개 자산을 `.local-preview/public/`에 조립한다. Docker는 이 디렉터리 하나를 읽기 전용으로 서비스한다. GitHub Pages로 공개할 때도 이 폴더의 **내용만** 배포 대상으로 사용한다. 저장소에는 과거 자료, 로컬 경로를 기록한 매니페스트와 추적된 브라우저 작업 파일이 함께 있다. `sitemap.xml`, 이전 주소용 이동 페이지와 글꼴 라이선스는 빌드에 포함된다. Linux에서 빌드하면 대소문자만 다른 구형 게임 주소용 이동 페이지도 생성된다. Windows 미리보기는 Caddy가 같은 경로를 처리한다.

로컬 브라우저 검사는 실행 중인 Docker에 대해 `node scripts/capture-portfolio.mjs`로 수행한다. Node 22 이상과 설치된 Chrome 또는 Edge를 사용한다. 데스크톱·모바일 캡처와 결과는 `.local-preview/screens/`에 저장된다.

이전 판 산업 매뉴얼·통합 PDF 및 생성 원본은 저장소에 보관되어 있다. 이번 판의 소스와 실행 방법은 위의 경로를 따른다.
