# 스윙노트 (swingnote)

## 무엇
- 연습장(QED 30fps · GDR 120fps · UDR) 스윙 영상을 불러와 단계 6장 자동 추출 → 자동 측정 → 2탭 캐스팅 → 베스트 비교 → AI 코칭 → 드릴 카드·스윙 키 메모로 잇는 개인용 PWA.
- 다른 앱(마이라이프·바디·머니트레일)과 **합치지 않은 별도 앱**(2026-12-06 결정). 이 저장소만 열고 작업한다.
- 파일: `index.html`(조립 결과물) · `sw.js` · `manifest.json` · 아이콘. **원본은 `src/app.html` + `src/calc.js`**, `python3 src/build.py`로 `index.html`을 만든다(index.html을 직접 고치지 않는다).
- 서버: `gas/Code.gs`(구글 시트 '스윙노트'에 붙은 Apps Script 웹앱) — AI 코칭(Gemini)·스크린샷 숫자 읽기·시트 백업('스윙노트 백업' 탭, 4만 자 조각).
- 버전: 앱 `APP_BUILD`(src/app.html), 서버 `CODE_VERSION`(gas/Code.gs), `sw.js`의 `CACHE_NAME`. 고칠 때마다 올리고 "Code.gs ○○와 짝"을 적는다.
- 호스팅: GitHub Pages(main). 디자인: 머니트레일과 같은 글꼴·색·버튼(DECISIONS.md).

## 자동으로 돌아가는 것
- **PR 자동 검사**(`.github/workflows/pr-check.yml`): 문법·DOM id·버전 올림·토큰 노출 + 계산 기준값(`.github/pr-check/golden.mjs` → `test/calc.test.js` 101개 + `test/gas.test.js` 18개). 문법 오류·기준값 불일치면 ❌(병합하지 않음).
- **반영 확인 알림**(`.github/workflows/deploy-watch.yml`): main 병합 뒤 Pages·서버 반영을 확인해 텔레그램으로 알림. 저장소 Secrets `TELEGRAM_BOT_TOKEN`·`TELEGRAM_CHAT_ID`가 없으면 조용히 건너뜀. 2026-12-06 넣음·전송 확인(문서(.md)만 바뀐 병합은 알림 없음이 정상. 채팅 ID는 @userinfobot 숫자 — 이 봇은 웹훅을 써서 getUpdates로는 못 찾음).
- **서버 자동 배포**: main에 병합된 `gas/Code.gs`를 "Claude 배포기"(moneytrail 저장소 `tools/gas-deployer/`)가 5분 안에 Apps Script에 반영(웹앱 주소 유지, 백업·되돌리기 있음). 배포기 등록 완료(2026-12-06, 정희님) · 첫 자동 반영 확인 완료(2026-12-06, 서버 2026-12-06d). 반영 확인: 앱 설정 → 연결 확인에 '서버 ○○ (최신)'(앱의 `SERVER_EXPECT`와 비교) — 서버 고칠 때 `SERVER_EXPECT`도 같이 올린다.
- `check.mjs`·`watch.mjs`·두 workflow는 세 앱 저장소 공통 파일을 복사한 것. 세 앱 쪽이 바뀌면 같이 맞춘다(스윙노트는 shared.json 지문 대조에는 안 들어감).

## 이 앱만의 주의점
- 비밀값(Gemini 키·APP_TOKEN)은 **스크립트 속성에만**. 이 저장소는 공개 — 코드·문서·테스트에 실제 키·웹앱 주소·시트 번호·메일 주소를 쓰지 않는다. 앱의 서버 주소·비밀번호는 `swn_server_v1`(이 기기에만, 백업·내보내기 제외).
- 실제 fps 확인(2026-12-06-o): `analyzeOnce` 정밀 구간 뒤 `GC.repeatFactor` ≥ 2면 `rec._redoFps` → `analyzeFps`가 `rec.fps`를 낮추고(`fpsAuto`) 다시 분석. `detectPhases`는 임팩트 손 복귀율 < `opt.impRet`(0.75)이면 issues에 '임팩트 확인'.
- P5·P6 규칙(2026-12-06-o): 톱→임팩트 손 높이 변화의 47%·74%에 가장 가까운 프레임(`opt.p5Frac`·`p6Frac`). 허벅지 기준(`p6Thigh`)은 점검만. 새 정답 자료가 오면 `test/fixtures/series_<이름>.json`(손목·골반·무릎 높이·움직임량만, 좌표 원본은 올리지 않음) + 테스트 추가.
- 단계 순서·신뢰도(2026-12-06-i): `detectPhases`가 순서 강제(P5↔P6 최소 간격 `CFG.phaseGap` 30fps 1·120fps 3)·`issues`(중복·역전·인식 불확실)를 돌려주고, 앱 `kfState`가 매번 `GC.phaseIssues`로 다시 점검 → ⚠ 수동 확인 배지. [단계 확인했어요] = `rec.phaseOk`. 판정은 `headInfo`(A: 🟢🟡🔴⚪, 목표 `CFG.targets`)·`refState`(B 2D 참고치)·`castInfo/castTrends`(캐스팅: 5회부터 내 평균 대비, P6 샤프트 ±`CFG.p6Tol`). 신뢰도와 목표 판정은 따로. AI 일치 판정(`judge`)은 그대로.
- 단계 저장(2026-12-06-n): "이 프레임 = …" → `Det.draft`(저장 전, 사진 줄 ✏️·`#ph-save` 칸·아래 [💾 저장 N]) → `saveDraft()`가 `rec.phases`·키프레임 사진·측정 반영. `phNow(r)` = 저장값+draft(화면 표시용). `draftGuard()`가 뒤로·탭 이동·짝·비교 전에 확인. 가이드 모드는 `setPhaseHere(true)`(바로 저장). 2탭 점 끌기는 `Det.dragOn`([✋ 찍은 점 옮기기]) 켰을 때만 — 그때만 stage `touch-action:none`.
- 자동 추출 잠금(2026-12-06-n): `analyze` 동안 `AnBusy` = 기록 id → `busyStop()`이 ◀▶·이 프레임 =·단계 사진·기준 그림·2탭·다른 영상/짝 열기를 막고 안내. 직접 고친 단계(`auto`와 다름)가 있으면 다시 추출 전에 confirm. 분석과 화면이 `#vid` 하나를 같이 쓰므로 새 기능도 추출 중 영상 이동 금지.
- 기준 자세 카드(2026-12-06-m): 단계 사진 아래 `#ph-guide` = `PH_POSE`(막대 그림 좌표, 왼손이면 좌우 반전)·`phText`·`renderPhGuide`(drawFrame마다 갱신) + `GC.poseLook`(손 높이·P5 앞팔 수평 ±20°·P6 뒤 골반~허벅지·임팩트 어드레스 손 자리 몸통 20% 이내). 참고용, 단계 자동 추출에는 안 씀.
- 골퍼 고르기(2026-12-06-k): `Pose`는 `numPoses: 3`, `analyze`의 `raw`(사람별)를 `resolve()`가 `GC.pickPerson`으로 골퍼만 `frames`에 넣음. 스윙 구간 놓친 비율 `rec.lost` > 0.2면 issues에 추가.
- 단계 추출 규칙(`detectPhases`)·판정 기준값(castLoss 15°, 사이드스핀 500, 머리 4/5cm, 손 12cm)을 바꾸면 `test/calc.test.js` 기댓값도 같은 PR에서. 판정 기준값은 임시값(실제 영상 10개 이상 모이면 재조정).
- 실제 영상 기준 프레임: GDR 7I 17:13(FO, 정희님이 고친 정답 `test/fixtures/series_gdr1713.json`) 어드레스 125·톱 211·P5 228·P6 235·임팩트 241·피니시 340 / QED A 톱 70·P6 77·임팩트 79·피니시 110 / GDR 1 톱≈208·임팩트 241·피니시≈297 / GDR 2 톱≈208·임팩트 242·피니시≈320 (docs/verify_phases_*.jpg). 120fps는 ±8프레임 = 30fps ±2.
- 캐스팅 각도는 정면(FO) 영상만 믿는다. 뒤쪽(DTL)은 짝 정면 값을 쓴다. 짝: QED는 파일 이름 시각, GDR은 불러올 때 체크.
- 앞/뒤(FO/DTL) 판별(2026-12-06-h): 불러올 때는 파일 순서로 임시 지정 → 분석 때 `GC.viewScore`(어깨·골반 가로 폭 ÷ 몸통)로 `autoView`가 다시 정함(짝은 비교, 혼자는 0.6/0.35). 직접 고르면 `viewSet`이라 덮지 않음.
- AI 응답은 `normAi`(앱)·`normCoach_`(서버) 두 곳에서 모양을 정리. 측정값과 어긋나면 "판단 보류".
- 저장 키 접두사 `swn_`(이름 바꾸면 이전 코드 필수), IndexedDB `swingnote`(videos·poses·imgs·ball). 병합은 `GC.mergeById`(id + u + del).
- 가이드 모드(2026-12-06-g): 코드 블록 `/* ===== 가이드 모드` (함수·id·CSS 모두 `gd` 접두사). 분석·2탭·숫자 읽기·AI는 기존 함수를 그대로 부르고, 2탭 때는 `#stage`를 가이드 안으로 잠시 옮겼다 되돌림(`GdStage`). 진행 `swn_guide_v1`(오늘 날짜만), 처음 안내 `swn_guide_tips_v1`, 드릴 결과는 처음 스윙 기록의 `practice` 칸, 세트 수·소리는 `CFG.gdSets`·`CFG.gdVoice`. e2e: `test/e2e_guide.playwright.js`(가짜 자세 인식), 확정 시연본 `docs/guide-demo.html`.
- `hidden` 속성은 전역 `[hidden]{display:none!important}`로 동작(.btn이 display를 가져서 생긴 문제, 2026-12-06-e).

## 작업 규칙 (모든 앱 공통)
- 코드 수정: `solo-app-code-edit` 스킬, 새 기능: `solo-app-new-build`, 정희님 화면 조작 안내: `gas-nondev-walkthrough`.
- 검증(전달 전 필수): `node test/calc.test.js` · `node test/gas.test.js` · `node .github/pr-check/check.mjs`(문법·DOM·기준값) · 원본 대비 diff · Playwright로 열어 콘솔 오류 없음(폭 360·412, 다크).
- 작업은 브랜치 → PR → 정희님 병합. main에 직접 push 금지. 올리기 전에 그 브랜치의 PR이 이미 병합됐는지 확인하고, 병합됐으면 main에서 새 브랜치.
- 서버 코드는 FULL본. Apps Script에서 정희님이 "선택해서 실행"할 함수 이름은 `_`로 끝나지 않게.
- 앱 화면에서 할 수 있게 만든다(편집기에서 함수 실행시키지 않기).

## 사용자
- 비개발자 1인 운영. 한국어 존댓말, 결론 먼저, 할 일은 번호 단계(어느 화면 → 어떤 버튼 → 성공하면 보이는 것 → 안 될 때). 어려운 말은 괄호로 풀이(병합 = 앱에 합치는 버튼).
- 코드를 붙여넣게 할 때는 경로만 말하지 말고 채팅에 전체 코드 또는 GitHub "Copy raw file" 버튼 위치까지 안내.

## 세션 운영 규칙
- **시작할 때:** 아래 "▶ 이어서 할 일"과 "남은 일"을 먼저 읽고 첫 답변 맨 앞에 한두 줄로 알린다. "이어서 작업"이라고만 하면 ▶ 칸의 '바로 시작' 1순위를 묻지 않고 시작한다.
- **방향이 바뀌면 그 자리에서** ▶ 칸·ROADMAP·DECISIONS.md를 고쳐 PR에 넣는다(답을 기다리며 멈출 때도).
- **끝낼 때:** 같은 PR에서 ▶ 칸(순위·작업 이름·상태·첫 단계)·남은 일·ROADMAP.md를 갱신. 채팅의 "다음에 할 일"은 ▶ 칸을 그대로 옮긴다. 마지막 안내 끝에: "새 대화에서 이어 하기: ① claude.ai/code 새 대화 ② 저장소 **swingnote만** 선택 ③ `이어서 작업`".
- 확정된 결정은 `DECISIONS.md` 맨 위에 날짜와 한 줄로.

## ▶ 이어서 할 일
- 갱신: 2026-12-06 · 갱신한 대화: "P5/P6 추출 검증 …" 이어서 — 정희님 분석 자료 3개: 17:13(같은 영상 DTL·FO 표시 2번, 정답 있음) → P5·P6 규칙 수정, 6단계 모두 ±1프레임. 16:27은 고친 단계 없이 내보냄(자동 값 그대로) — 대신 '실제 30fps 영상을 120fps로 읽은 것'과 '임팩트 흐림'을 찾아 고침(o)
1. **16:27 다시 확인 + 정답 자료** — 조건 있음(PR #13 "2026-12-06-o"는 병합 완료): 정희님이 앱 완전히 닫고 다시 열기(설정 버전 `2026-12-06-o`) → 16:27 GDR 7I 열기 → [🔄 다시 자동 추출](30fps로 다시 분석된다는 안내가 나와야 정상) → 기준 자세 카드 보며 틀린 단계 고침 → **[💾 변경 저장]** → 개발자 모드 [📤 분석 자료 내보내기] → 첨부. 받으면: 업로드 파일을 scratchpad에 복사 → `node tools/diag_check.js <파일>`(재계산 vs 정답·손 높이 비율·반복 프레임·고친 단계 유무) → 고친 단계가 '없음'이면 저장 후 다시 내보내 달라고 요청 → 있으면 `series_gdr1627.json`(높이·움직임량만, 17:13 만든 방식) + `test/calc.test.js` 18-2처럼 정답 테스트 → 임팩트 흐림 구간 규칙(지금은 ⚠ 경고만, 손 복귀율 < 0.75) 다듬기 → 17:13·QED A·GDR 1·2 함께 통과 확인.
2. **가이드 모드 폰 확인** — 조건 있음: [▶ 오늘 연습 시작]으로 ①~⑦ 한 번 끝까지(사진 위 스크롤·[💾 변경 저장]도 폰에서 확인).
3. **판정 기준값 재조정** — 조건 있음: 실제 영상 10개 이상.

## 남은 일
- [사용자] PR #13 반영 뒤 16:27 다시 추출 → 단계 고치고 [💾 변경 저장] → 분석 자료 내보내기 → 첨부
- [사용자] 폰에 설치(앱 첫 화면 "📲 폰에 설치" 카드)
- [사용자] UDR 영상 1개 보내기(fps·각도 확인)
- [Claude] 위 ▶ 칸 1~2
