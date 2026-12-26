# 스윙노트 — 2026-12-06-d (별도 앱 · 머니트레일 디자인)

연습장(QED 30fps·GDR 120fps·UDR) 스윙 영상을 불러와 **단계 6장 자동 추출 → 자동 측정 → 베스트 비교 → AI 코칭** 후 **드릴 카드·스윙 키 메모**로 잇는 단일파일 PWA.
AI·숫자 읽기·시트 백업은 구글 Apps Script 웹앱(`gas/Code.gs`) → Gemini. **API 키는 스크립트 속성에만**(이 저장소·앱 어디에도 없음). 서버 주소를 넣기 전에는 AI가 가짜 응답으로 동작.

## 파일
| 파일 | 내용 |
|---|---|
| `index.html` | 앱 본체(조립 결과물). 하단 설정 탭에 앱 버전 표시 |
| `sw.js` · `manifest.json` · `icon-192/512.png` | PWA(오프라인 화면 + MediaPipe 파일 저장) |
| `g3d/` · `src/g3d/` | 3D 골퍼(드릴·기준 자세·고칠 곳 그림). 앱에서 필요할 때만 불러옴. 원본 `src/g3d/*.js` → `tools/g3d_build.sh`, 출처는 `g3d/LICENSE.txt` |
| `src/app.html` · `src/calc.js` · `src/build.py` | 원본. `python3 src/build.py` → `index.html` (`// <CALC>` 블록을 끼워 넣음) |
| `test/calc.test.js` | CALC 손계산 + 실제 영상 4개(QED 2·GDR 2) 단계 기준값 대조 51개 — `node test/calc.test.js` |
| `test/gas.test.js` | `gas/Code.gs`를 가짜 Apps Script 환경에서 실행 39개 — `node test/gas.test.js` |
| `test/fixtures/series.json` | 실제 영상에서 뽑은 손목 높이·움직임량 |
| `gas/Code.gs` | 서버(FULL본): coach · readBall · syncUp/Down · ping |
| `test/e2e_fix1222.playwright.js` | 2026-12-22 점검 11건 재현·확인 e2e(`FFMPEG=… node test/e2e_fix1222.playwright.js`) |
| `test/e2e.playwright.js` | 샘플 영상 브라우저 e2e(작업 환경 경로 기준, 참고용) |
| `docs/verify_phases_A.jpg` | 샘플 A 자동 추출 결과(6장 + 손목 높이 곡선) |
| `docs/shots/` · `docs/screens_overview.jpg` | 폭 360/412, 다크·라이트 화면 |
| `docs/verify_phases_GDR1.jpg` · `GDR2.jpg` | GDR 120fps 톱·임팩트·피니시 후보 프레임(눈 확인용) |
| `docs/shots-d/` | 2026-12-06-d 화면: GDR 불러오기·숫자 읽기·AI 연결·서버 설정 |

## 저장 구조
- localStorage(동기화 대상): `swn_cfg_v1`(설정, 키별 수정시각 `uMap`) · `swn_analyses_v1`(측정값·단계·볼 데이터·AI 응답, `{items, del}`) · `swn_keys_v1`(스윙 키 메모 `{id, club, symptom, feel, link, metrics, videoRef, source, rating, u, del}`) · `swn_drillchk_v1`(오늘 체크, 14일 보관)
- IndexedDB `swingnote`(기기에만): `videos` 원본 · `poses` 프레임별 자세 · `imgs` 키프레임 6장(480px JPEG) · `ball` 결과 화면 스크린샷
- 병합: 마이라이프 `Shop.mergeById`(id + 수정시각 u + 삭제표시 del) 재사용 + 항목 안 `del` 지원, 설정은 키별 최신(`mergeCfg`)

## 단계 자동 추출 규칙(`detectPhases`)
손목 평균 높이 시계열(MediaPipe Pose Landmarker full, 기기 안에서 무료)
1. 손이 가장 빨리 내려오는 프레임 = 다운스윙
2. 그 뒤 0.27초 안 손이 가장 낮은 곳 = 임팩트 무렵
3. 그 앞 0.85초 안 최고점 근처(높이차 3% 안) 정지 구간의 3/4 지점 = 톱
4. 톱→임팩트 높이차 25% / 35% 지점 = P5 / P6
5. 손이 어드레스 높이를 벗어나기 직전 − 0.2초 = 어드레스
6. 임팩트 0.33초 뒤 몸이 멈춘 가장 긴 구간에서 멈춘 뒤 0.33초 = 피니시

고속 촬영(fps > 45, GDR 120fps): 창 크기를 fps/30배로 넓히고, 톱 정지 구간은 높이차 15%, 피니시는 '임팩트 뒤 손이 가장 높은 높이에 처음 도달 + 0.33초'(프레임마다 인식 흔들림 때문). 빠른 분석: 4프레임마다 1차 → 다운스윙 앞 0.9초~임팩트 뒤 0.15초만 전부 인식(480 → 약 216장).

## 서버 연결(플랜 A: Apps Script → Gemini)
- 스크립트 속성: `GEMINI_API_KEY`(필수) · `APP_TOKEN`(권장, 앱 설정의 '앱 비밀번호'와 같게) · `GEMINI_MODEL`(선택, 기본 `gemini-3.6-flash`) · `SHEET_ID`(선택 — 없고 붙은 시트도 없으면 '스윙노트' 시트를 자동으로 만듦)
- 앱 → 서버: `POST text/plain` JSON `{action, token, …}` (브라우저 사전 확인 없이 통과)
- 서버 주소·앱 비밀번호는 `swn_server_v1`(이 기기에만, 백업·내보내기에 안 들어감)
