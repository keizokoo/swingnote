# 스윙노트 — 작업 규칙

- 단일파일 PWA. **원본은 `src/app.html` + `src/calc.js`**, `python3 src/build.py`로 `index.html`을 만든다(index.html을 직접 고치지 않는다).
- 수정할 때마다: `APP_BUILD` 맨 앞에 새 빌드·변경 요약(이전은 "이전:"으로) → `sw.js`의 `CACHE_NAME`도 같은 빌드로.
- 검증(전달 전 필수): ① `node test/calc.test.js` ② `node test/gas.test.js` ③ script 블록 `node --check` ④ DOM id 대조(작은따옴표·`$('id')` 포함, 0건이면 실패) ⑤ 원본 대비 diff.
- 반영: 브랜치 → PR → 정희님 병합. main에 직접 push 금지.
- 서버: `gas/Code.gs`가 원본(FULL본으로 전달). **비밀값(Gemini 키·APP_TOKEN)은 스크립트 속성에만** — 이 저장소는 공개라 코드·문서·테스트에 실제 키·주소를 쓰지 않는다.
- 판정 기준값(castLoss 15°, 사이드스핀 500, 머리 4/5cm, 손 12cm)은 임시값. 바꾸면 테스트 기대값도 같이.
- 저장 키 접두사 `swn_`, IndexedDB `swingnote`. 동기화 병합은 `GC.mergeById`(id + u + del).
