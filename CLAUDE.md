# 스윙노트 (swingnote)

## 무엇
- 연습장(QED 30fps · GDR 120fps · UDR) 스윙 영상을 불러와 단계 6장 자동 추출 → 자동 측정 → 2탭 캐스팅 → 베스트 비교 → AI 코칭 → 드릴 카드·스윙 키 메모로 잇는 개인용 PWA.
- 다른 앱(마이라이프·바디·머니트레일)과 **합치지 않은 별도 앱**(2026-12-06 결정). 이 저장소만 열고 작업한다.
- 파일: `index.html`(조립 결과물) · `sw.js` · `manifest.json` · 아이콘. **원본은 `src/app.html` + `src/calc.js`**, `python3 src/build.py`로 `index.html`을 만든다(index.html을 직접 고치지 않는다).
- 서버: `gas/Code.gs`(구글 시트 '스윙노트'에 붙은 Apps Script 웹앱) — AI 코칭(Gemini)·스크린샷 숫자 읽기·시트 백업('스윙노트 백업' 탭, 4만 자 조각)·원본 드라이브 보관('스윙노트 원본' 폴더, 2026-12-10a부터 드라이브 권한 필요).
- 버전: 앱 `APP_BUILD`(src/app.html), 서버 `CODE_VERSION`(gas/Code.gs), `sw.js`의 `CACHE_NAME`. 고칠 때마다 올리고 "Code.gs ○○와 짝"을 적는다. 변경 내용은 `APP_LOG`에 한 줄로 맨 위에 넣고 3개만 남긴다(설정 화면에 그대로 보임).
- 호스팅: GitHub Pages(main). 디자인: 머니트레일과 같은 글꼴·색·버튼(DECISIONS.md).

## 자동으로 돌아가는 것
- **PR 자동 검사**(`.github/workflows/pr-check.yml`): 문법·DOM id·버전 올림·토큰 노출 + 계산 기준값(`.github/pr-check/golden.mjs` → `test/calc.test.js` + `test/gas.test.js`). 문법 오류·기준값 불일치면 ❌(병합하지 않음).
- **반영 확인 알림**(`.github/workflows/deploy-watch.yml`): main 병합 뒤 Pages·서버 반영을 확인해 텔레그램으로 알림. 저장소 Secrets `TELEGRAM_BOT_TOKEN`·`TELEGRAM_CHAT_ID`가 없으면 조용히 건너뜀. 2026-12-06 넣음·전송 확인(문서(.md)만 바뀐 병합은 알림 없음이 정상. 채팅 ID는 @userinfobot 숫자 — 이 봇은 웹훅을 써서 getUpdates로는 못 찾음).
- **서버 자동 배포**: main에 병합된 `gas/Code.gs`를 "Claude 배포기"(moneytrail 저장소 `tools/gas-deployer/`)가 5분 안에 Apps Script에 반영(웹앱 주소 유지, 백업·되돌리기 있음). 배포기 등록 완료(2026-12-06, 정희님) · 첫 자동 반영 확인 완료(2026-12-06, 서버 2026-12-06d). 반영 확인: 앱 설정 → 연결 확인에 '서버 ○○ (최신)'(앱의 `SERVER_EXPECT`와 비교) — 서버 고칠 때 `SERVER_EXPECT`도 같이 올린다.
- `check.mjs`·`watch.mjs`·두 workflow는 세 앱 저장소 공통 파일을 복사한 것. 세 앱 쪽이 바뀌면 같이 맞춘다(스윙노트는 shared.json 지문 대조에는 안 들어감). `watch.mjs`에는 스윙노트에만 있는 두 줄기(배포기 status에 앱이 없으면 바로 안내 · 텔레그램 15초 제한, 2026-12-25)가 있으니 공통본을 다시 복사할 때 남긴다.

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
- 캐스팅 진단(2026-12-06-q): `GC.castNums`(P6 손 높이·임팩트 앞손 ±2프레임) → `computeMetrics`가 `m.p6Hand·impHand·impSpread·castV`, `GC.castReport`(기준 `GC.CAST_T` 임시) (r: '톱→P6 손실'은 판정 제외 — 정면 톱은 원근으로 각이 작게 찍힘. 대신 `p6Deg` = P6 2탭 각, `p6DegOk`일 때만) → 원인 hinge/early/flip → `CAST_DRILL`(움직이는 그림 `figSvg`·`cdTick`). P6 손 높이는 `p6Ok`(단계 확인·P6 직접 고침·2탭 수평)일 때만 판정(자동 P6는 손 높이 74%로 정해 순환). 단계 PNG는 `docs/drills/`(s에서 GIF 대체).
- 드릴 그림·각도(2026-12-06-s): `CAST_DRILL[id].seq` 단계 = ◀ ▶ (`Cd[id]` 상태, `cdNav`·`cdBox`·`cdFrame`), [▶ 재생]만 자동. 그림 각도는 `annSvg`(초록 = `GC.CAST_T` 목표, 빨강 = `myCastOf`/`myCast` 판정된 정면 값만)·글은 `angTxt`. 기준 자세 그림 좌표를 바꾸면 그림 각이 목표와 맞는지 확인(P6 108°). 찍어치기 카드 = 레슨 카드 `LYJ_L`(아래 레슨 카드 항목). docs/drills PNG는 앱 함수로 그린 것.
- 레슨 카드(2026-12-06-t): 유튜브 → Gemini(`LESSON_PROMPT`, 사본 `docs/gemini-lesson-prompt.md` — 고치면 둘 다) → JSON(`swn-lesson/v1`) → 드릴 탭 [📺 레슨 붙여넣기] → `GC.lessonText`·`GC.normLesson`(calc.js, 테스트 20번: errors는 저장 막음·warns는 표시만, 근거 `src` = "V1 05:25"·"V1"·"보충"·"") → `CFG.lessons`(백업·동기화). 진도 `CFG.lessonDone[id]`, 자가 점검 오늘만(`swn_drillchk_v1`의 `ls:id`), 확인 `CFG.lessonOk[id]`. 기본 레슨 `LYJ_SRC`→`LYJ_L`(id `lyj`, 예전 `CFG.lyjDone`·`lyj` 칸 그대로). 같은 영상 id(`ls_영상ID들`)로 다시 붙여넣으면 덮어씀(진도 유지). 캐스팅 진단 원인과 `troubles[].castCause`가 같으면 ⭐·맨 위. 화면 글은 전부 `esc`. e2e: `test/e2e_lesson.playwright.js`.
- 드릴/레슨 탭(2026-12-07-u): `#dr-seg` = `drView`('drill'|'lesson'), 레슨 탭은 `lessonsBlock`(목록 `lsHere` = 이 증상+기타, 정렬 보류 맨 아래·`pinned` 먼저·`importedAt||summarizedAt` 최신순, `LS_FIRST` 5개 + `LsMore`) → `lsOpenSheet`(공용 `openSheet(html,'lsm')`, 700px 이상은 CSS로 가운데 창) → `lessonCard(L,{sheet:true})`. 시트 안 체크·상태는 `lsRefreshSheet`로 스크롤 유지. 선택 칸은 `lsStat`·`lsPin`으로만 읽고 `lsSetMeta`로 씀(기본 레슨은 사본). 기본 레슨 삭제 금지(`lsBuiltin`). 레슨 탭에선 아래 타이머 버튼 숨김. e2e: `test/e2e_lesson.playwright.js`(0·3·30개, 390·360·412·900).
- 캐스팅 판정 하나로(2026-12-09-v): `GC.castSig(castReport 결과)` → `m.castSig`(앱 `judgeMetrics`) → `judge`의 casting(🔴 1·🟡 0.25). 가이드 신호등(`gdDiag`)·③(`gdCastView`)·⑦(P6 각 `p6DegOk`만)·스윙 키 메모(`p6Deg`, `MEMO_LAB`)가 같은 기준. `castLoss`는 참고 표시만(판정에 다시 넣지 않음). P6 각이 확인 전(st 'u')이면 숫자·🟢를 안 보임.
- 시트 백업 3세대(2026-12-09-v, 서버 2026-12-09a): `syncUp_`이 '스윙노트 백업' → '(이전1)' → '(이전2)'로 밀고 씀(같은 내용이면 안 밂), `syncDown_(gen)`·`syncList_`, 불러오기도 잠금. 앱 [이전 백업으로 되돌리기] = `syncRestore`(파일 먼저 내려받기 → `GC.restoreItems`·`restoreCfg`로 u=now·지움 표시 → `syncUp`). 가이드 비동기 화면은 `GdGen`/`gdOld(g)`로 늦게 끝난 지난 화면 무시. `analyzeOnce`는 영상 확인 뒤에 `AnBusy` 잠금.
- 서버 스크립트는 시트에 붙지 않은 단독 프로젝트(2026-12-25 확인): `book_`은 `SHEET_ID` → 붙은 시트 → 없으면 '스윙노트' 시트를 만들고 `SHEET_ID` 저장. 드라이브 권한은 웹앱 주소 열기로는 허용 화면이 안 뜰 수 있어(doGet이 오류를 잡음) 편집기 `driveAuthorize` 실행이 확실.
- 원본 드라이브 보관(2026-12-10-w, 서버 2026-12-10a): 서버 `driveUp_`·`driveList_`·`driveGet_`(종류 `DRIVE_KINDS` video·poses·ball·imgs, 파일 이름 `종류.001of003`, 첫 조각 올릴 때 옛 조각 휴지통, 폴더 id는 스크립트 속성 `DRIVE_FOLDER_ID`), `doGet`이 드라이브 연결 확인(브라우저로 열면 권한 허용 화면), 편집기용 `driveAuthorize`. 앱 `drvUpAll`·`drvDownAll`(5MB `DRV_PART`, `rec.drive[종류] = {size,total,at}`, 크기 같으면 건너뜀, `DrvBusy`), `CFG.driveOn`이면 `syncUp` 뒤 자동(되돌리기 중 `Rst`면 생략). 원본 지우기(`cleanVideos`)는 드라이브에 없는 것 경고.
- 캐스팅 각도는 정면(FO) 영상만 믿는다. 뒤쪽(DTL)은 짝 정면 값을 쓴다. 짝: QED는 파일 이름 시각, GDR은 불러올 때 체크.
- 앞/뒤(FO/DTL) 판별(2026-12-06-h): 불러올 때는 파일 순서로 임시 지정 → 분석 때 `GC.viewScore`(어깨·골반 가로 폭 ÷ 몸통)로 `autoView`가 다시 정함(짝은 비교, 혼자는 0.6/0.35). 직접 고르면 `viewSet`이라 덮지 않음. (r) `fixViews()`가 앱 열 때·분석 뒤 자세와 반대인 기록을 바로잡음(`viewSet`이어도 `viewByPose().strong` = 짝 차이 ≥0.3·혼자 ≥0.55/≤0.2면), 자세와 반대로 손으로 고르면 confirm → `viewForce`. 혼자 기준 0.5/0.35. 같은 영상(이름·크기) 또 불러오면 confirm.
- 3D 골퍼(2026-12-27-z): 원본 `src/g3d/`(swing.js 스윙 10단계·잘못 3가지, poses.js 드릴 자세, scene.js 사람·배경, main.js `G3D.draw`) → `tools/g3d_build.sh`로 `g3d/g3d.js`. **g3d 파일을 바꾸면 앱 `G3_V`와 sw.js `G3_CACHE` 번호를 같이 올린다**(저장본 먼저라 안 올리면 옛 그림). WebGL 화면은 하나를 나눠 씀 — 그림마다 새로 만들지 말 것. 드릴 = `CAST_DRILL`+`DRILL3`(seq 5번째 칸 = [볼 곳, 표시 글]), 증상 `SYM_DRILL`, 레슨 단계 `LESSON3`(영상 id + 단계 이름의 낱말이 맞을 때만)·`KEY3`(새 레슨 낱말 찾기), 비교·연습 순서 보충 `LESSON_NOTE`(저장 안 함). 고칠 곳 = `FX`·`fxBox`, 영상 위 표시 = `GC.fixTarget`·`#stage-fix`(판정된 값·정면·그 장면만, 저장 사진·AI에는 안 들어감). 붉은 자세 크기는 `fxK`가 내 각도에 맞춤. 자동 추출 중(`AnBusy`)엔 안 그림. 막대 그림 `figSvg`는 3D 불가 때 대체라 지우지 말 것. e2e `test/e2e_3d.playwright.js`(0·1·2·x로 나눠 돌림).
- AI 응답은 `normAi`(앱)·`normCoach_`(서버) 두 곳에서 모양을 정리. 측정값과 어긋나면 "판단 보류".
- 저장 키 접두사 `swn_`(이름 바꾸면 이전 코드 필수), IndexedDB `swingnote`(videos·poses·imgs·ball). 병합은 `GC.mergeById`(id + u + del).
- 가이드 모드(2026-12-06-g): 코드 블록 `/* ===== 가이드 모드` (함수·id·CSS 모두 `gd` 접두사). 분석·2탭·숫자 읽기·AI는 기존 함수를 그대로 부르고, 2탭 때는 `#stage`를 가이드 안으로 잠시 옮겼다 되돌림(`GdStage`). 진행 `swn_guide_v1`(오늘 날짜만), 처음 안내 `swn_guide_tips_v1`, 드릴 결과는 처음 스윙 기록의 `practice` 칸, 세트 수·소리는 `CFG.gdSets`·`CFG.gdVoice`. e2e: `test/e2e_guide.playwright.js`(가짜 자세 인식), 확정 시연본 `docs/guide-demo.html`.
- 연습 흐름(2026-12-28-b): 홈 `gdHome` = [▶ 바로 연습 시작](`gdPracticeStart`, 조언 = `gdLastAdvice`: `rec.advice`·`practice.key`) / 영상 넣고 정리하기(`gdReview`). 단계 `GD_STEPS` 분석·각도·사진·결과(내부 step 1~6, 5 = 결과 한 화면, 6 = 연습). 확인 화면(6장면·앞뒤 보기·③ 캐스팅·처음 vs 마지막 `gd7`)은 없음. `rec.advice={sym,key,at}`, 지난 조언으로 연습하면 그 기록의 `practiceLog`(최근 30). 끝난 기록을 누르면 `gdPast`(저장 안 함) → [자세히 보기]. 디자인 = 머니트레일 155dv(강조색 `--violet` 파랑, 번짐·두 색 섞기 없음, 아래 메뉴 선 아이콘 `.ux-i`).
- 2026-12-22-x 점검 수정(e2e `test/e2e_fix1222.playwright.js`, 인수: 앱 폴더·스크린샷 폴더, `FFMPEG` 환경변수): 추출 중(`AnBusy`) `openDetail`이 다른 기록을 막음(`busyBlock`) · 가이드 P6 2탭에 ◀▶, 옮긴 장면에서 재면 P6 저장, 지금 P6 2탭이 수평 ±20° 밖이면 `p6Ok` 아님 · AI에 보내는 값은 `GC.aiMetrics`(castLoss 제외) · 증상 none·왼쪽 옆스핀 hook(전용 드릴 없음) · 베스트 후보는 P6 각·`castSig` · 날짜는 `GC.ymd`·`GC.localStamp`만(`toISOString().slice` 금지) · 지난번 대비 `prevSameView` · 객체 URL은 다시 그릴 때 해제.
- 자동 백업(2026-12-22): `autoBackup` = 가이드 끝낼 때 + 앱 열 때(`GC.needBackup` 24시간 + 바뀐 것). `syncPush`는 시트 내용을 먼저 합치고 올림(수동 [지금 백업]과 같음), 원본 영상은 안 올림, 실패 표시 `swn_autobk_v1`. 합친 뒤 `relinkDet()`. e2e에서 가짜 서버를 시나리오마다 비울 것(앞 시나리오 기록이 새 기기에 합쳐짐).
- 움직임·그래프(2027-01-02-a): 코드 블록 `MV`(화면을 MutationObserver로 지켜보며 꾸밈만)·`CH`(눈금 띠·막대·추이선·고리, `data-mvk` = 움직임용 자리 이름). 그래프 값은 화면의 값 그대로(새 계산·저장 없음), 눈금은 `CFG.targets`·`GC.CAST_T`. 새 그래프 칸은 `MV.init`의 지켜보는 id에 넣기. CSS는 `/* ===== 2027-01-02` 블록, 끝의 `prefers-reduced-motion`은 맨 아래 유지.
- `hidden` 속성은 전역 `[hidden]{display:none!important}`로 동작(.btn이 display를 가져서 생긴 문제, 2026-12-06-e).

## 작업 규칙 (모든 앱 공통)
- 코드 수정: `solo-app-code-edit` 스킬, 새 기능: `solo-app-new-build`, 정희님 화면 조작 안내: `gas-nondev-walkthrough`.
- 검증(전달 전 필수): `node test/calc.test.js` · `node test/gas.test.js` · `node .github/pr-check/check.mjs`(문법·DOM·기준값) · 원본 대비 diff · Playwright로 열어 콘솔 오류 없음(폭 360·412, 다크). 문서(.md)만 바꾼 PR은 화면 확인·버전 올림을 생략하고 자동 검사 ✅만 본다.
- 화면을 바꾸는 요청(2026-12-26 정희님 승인): 시안을 먼저 보여 드리고 거기서 끝까지 정한다. 하루 뒤 정희님이 확정하면 한 번에 반영한다(나눠서 반영하지 않음). 오류 수정은 시안 없이 바로 한다.
- 폰 확인(2026-12-26 정희님 승인): 단순 화면 확인은 7일 동안 말씀이 없으면 정상으로 보고 지운다 — 채팅에 한 줄로 알리고 이 파일 '남은 일'에 `(말씀 없으면 YYYY-MM-DD 삭제)`로 한 줄만 적는다. 날짜가 지난 줄은 다음에 그 목록을 고칠 때 지운다. [사용자] 할 일은 돈·기록 삭제·마감이 걸린 것과 정희님 답이 필요한 것만, 저장소마다 최대 5개. 금액과 저장이 걸린 확인은 자동으로 지우지 않고, Claude가 시트·기록으로 먼저 대조한 뒤 맞으면 지운다.
- 병합 규칙은 아래 '세션 운영 규칙'. 올리기 전에 그 브랜치의 PR이 이미 병합됐는지 확인하고, 병합됐으면 main에서 새 브랜치.
- Apps Script에서 정희님이 "선택해서 실행"할 함수 이름은 `_`로 끝나지 않게.
- 앱 화면에서 할 수 있게 만든다(편집기에서 함수 실행시키지 않기).
- 공개 저장소 문서: CLAUDE.md·ROADMAP.md·DECISIONS.md·README·docs에 시트·드라이브 파일 번호, 웹앱 주소, Claude 대화·예약 번호, 메일 주소, 기기 이름을 적지 않고 이름만 적는다. git 이력의 옛 내용은 지우지 않는다.
- 공개 저장소 코드·테스트·docs에 실제 기록(좌표 원본·개인 수치)을 견본으로 넣지 않는다(정답 자료는 주의점의 `series_<이름>.json` 형식만).

## 사용자
- 비개발자 1인 운영. 한국어 존댓말, 결론 먼저, 할 일은 번호 단계(어느 화면 → 어떤 버튼 → 성공하면 보이는 것 → 안 될 때). 어려운 말은 괄호로 풀이(병합 = 앱에 합치는 버튼).
- 저장소 코드는 PR로 반영(서버도 배포기가 자동) → 붙여넣기를 시키지 않는다. 저장소 밖 코드를 붙여넣게 할 때만 채팅에 전체 코드를 준다.

## 세션 운영 규칙
- 시작 점검: ① ▶ 칸·남은 일을 읽고 첫 답 맨 앞에 1~2줄로 알린다 ② PR로 대조: `gh api "repos/keizokoo/swingnote/pulls?state=all&sort=updated&direction=desc&per_page=5" --jq '.[]|"#\(.number) \(.state) \(.merged_at) \(.title)"'`(`gh pr list`는 GraphQL이라 막힘). ▶ 칸 '갱신' 뒤에 병합된 PR은 그 '조건 있음'(병합 대기)을 채워진 것으로 보고, 칸에 없는 열린 PR은 첫 답에 함께 알리며 그 PR이 하던 작업을 새로 다시 하지 않는다. 지난 대화 기록을 읽는 도구는 이 환경에 없을 때가 많다 — 없다고 멈추거나 묻지 않는다(그래서 ▶ 칸을 끝낼 때 반드시 새로 씀).
- `이어서 작업`(또는 '계속 작업') = 묻지 않고 시작: ▶ 칸의 '바로 시작' + 조건이 이미 채워진 '조건 있음'(병합 확인처럼 Claude가 직접 확인할 수 있는 것만) 중 순위가 앞선 것부터. 하나도 없으면 "지금 바로 시작할 작업 없음"과 [사용자] 할 일 1~3개만 알리고 끝(새 작업을 지어내지 않음). 남은 조건이 정희님 답·확인이면 그 질문만 한다.
- 항목 하나를 끝내면 다음 항목 이름을 알린다 → 정희님 결정이 필요 없으면(조사·검증·문서 정리) 바로 진행, 필요하면 그 결정만 묻는다.
- "이미 있음·완료"라고 쓰기 전에 지금 main·작업 갈래 코드를 다시 열어 근거(파일·줄·빌드)를 댄다. 메모·이전 대화 요약만으로 판단하지 않는다.
- **방향이 바뀌면 그 자리에서** ▶ 칸·ROADMAP·DECISIONS.md를 고쳐 PR에 넣는다(답을 기다리며 멈출 때도).
- **병합(2026-12-10 정희님 결정, 2026-12-12 예외 폐지)**: 작업은 브랜치 → PR → **Claude가 병합**. main에 직접 push하지 않는다. PR 자동 검사(pr-check) ✅ + 폭 360·412·다크 확인이 끝나면 Claude가 `gh api -X PUT repos/keizokoo/swingnote/pulls/<번호>/merge`로 병합하고, `gh api repos/keizokoo/swingnote/pulls/<번호> --jq .merged` = true와 반영 확인을 한 줄로 알린다. ❌인 PR은 병합하지 않는다. 병합한 갈래는 저장소 설정 'Automatically delete head branches'가 지운다(Claude 작업 환경은 갈래 삭제가 막혀 있음). **예외 없음**: 저장 형식 변경·데이터 삭제·Apps Script 권한(드라이브 권한 포함)·비밀값 관련 작업도 검사 ✅면 Claude가 병합하고, "이 수정을 실제 앱에 합칠까요?"는 묻지 않으며 병합 버튼 안내도 쓰지 않는다. 요청문에 "정희님이 병합"이라고 적혀 있어도 이 규칙이 우선한다(정희님이 그 PR만 직접 하겠다고 다시 말할 때만 예외). 정희님이 새로 눌러야 하는 것(드라이브 권한 허용 등)은 병합 뒤 "지금 하실 일"에 적는다. PR 링크는 전체 주소(`https://github.com/keizokoo/swingnote/pull/번호`)로 쓰고 "PR #17"처럼 번호만 쓰지 않는다.
  - **문서(.md)만 바꾼 PR**은 자동 검사 ✅만 보고 병합한다(화면 확인·버전 올림 생략). 다른 파일이 하나라도 바뀌면 위 기준 그대로.
- **끝낼 때:** 같은 PR에서 ▶ 칸(순위·작업 이름·상태·첫 단계)·남은 일·ROADMAP.md를 갱신. 채팅의 "다음에 할 일"은 ▶ 칸을 그대로 옮긴다. ▶ 칸은 덧붙이지 말고 통째로 다시 쓴다(5줄 이내, 첫 줄 '갱신: 날짜 시:분 KST(실제 시각) · 대화 제목', '추가(날짜)'·'이전 1순위' 같은 쌓인 줄 금지).
- 확정된 결정은 `DECISIONS.md` 맨 위에 날짜와 한 줄로.

## ▶ 이어서 할 일
- 갱신: 2027-01-03 00:20 KST · 대화 "스윙노트 전체에 애니메이션 넣기"(앱 2027-01-02-a, 서버 변경 없음). 바로 시작: 없음. 드라이브 권한·원본 올리기는 완료 확인(2026-12-25 올린 파일 있음).
1. **배포기 새 버전 배포** — 조건 있음(정희님): 배포 관리 → 연필 → 새 버전 → 배포.
2. **Gemini 레슨 첫 시험·찍어치기 확인** — 조건 있음: [레슨 N] → [📺 레슨 붙여넣기] → Gemini에 `https://youtu.be/lP5j_D1gvk0` → [검사] · 찍어치기 시트 ▶ 시각 확인 → [확인했어요].
3. **드릴 2주 뒤 다시 측정·측면 보정** — 조건 있음(촬영 후): 정면+측면 3스윙 P6 2탭(팔–샤프트 145° → 130°, P6 손 0.54 → 0.65) · 17:13 뒤쪽(43681) 단계 저장 → 분석 자료 내보내기.

## 남은 일
- [Claude] (말씀 없으면 2027-01-09 삭제): 폰에서 움직임·그래프(01-02-a)
- [Claude] 말씀 없으면 2027-01-03 삭제: 폰(접힘·펼침)에서 새 연습 흐름·새 모양(12/28-b)
- [Claude] 말씀 없으면 2027-01-03 삭제: 폰 홈 화면 아이콘이 파란 깃발로 바뀌는지(12/28-a)
- [Claude] (나중) 점수가 거의 같고 둘 다 낮은 짝 영상은 `fixViews`가 부를 때마다 앞/뒤를 맞바꿀 수 있음(2026-12-22 e2e 조사 중 발견, 실제 영상은 점수 차가 커서 해당 없음)
- [Claude] 말씀 없으면 2027-01-03 삭제: 폰에서 3D 그림이 부드럽게 움직이는지(12/27-z, 실제 폰은 시험 못 함)
- [Claude] (나중) 왼쪽 휨(hook) 전용 드릴 만들기
- [Claude] (나중) 기록 삭제 때 드라이브 원본도 지우기 · 드라이브 사용량 표시
- [사용자] (선택) [드라이브에서 원본 받기] 한 번 확인
- [사용자] "Claude 배포기" 웹앱 새 버전 배포(▶ 1)
- [사용자] 17:13 중복 기록 1개 삭제(기록 삭제라 정희님이 직접)
- [사용자] 할 때만: Gemini 레슨 첫 시험(▶ 2) · 2주 연습 뒤 촬영과 측면 17:13 단계 저장(▶ 3)
- [Claude] Gemini 시험 결과를 받으면 `LESSON_PROMPT`·`GC.normLesson`·`LYJ_SRC` 고침 · 측면 자료를 받으면 `series_gdr1713_dtl.json` + 테스트
- [Claude] 새 레슨의 '기존 드릴과 비교·연습 순서'(카드 [📋 JSON 복사]를 주면 `appNotes` 채움) · AI 드릴 사진·영상 · 중복 기록 정리 · 가이드 모드 폰 확인 · 판정 기준값 재조정(실제 영상 10개 이상)
