// 레슨 e2e (2026-12-06-t 레슨 카드 → 2026-12-07-u [드릴]/[레슨 N] 탭 + 접힌 목록 + 상세 시트)
// 실행: python3 -m http.server 8765 (저장소 맨 위) 를 띄운 뒤  node test/e2e_lesson.playwright.js <스크린샷 폴더>
//  - 레슨 0개(슬라이스)·3개(뒤땅)·30개(탑볼) 화면 · 예전 저장 데이터(status·pinned 없음)로 새로고침 · 붙여넣기 뒤 탭 숫자 +1
//  - 정렬(적용중 → 최신순, 보류 맨 아래) · 처음 5개 + 더보기 · 시트 열기/닫기/스크롤 · 기본 레슨 진도 이어짐 · 글 속 태그 실행 안 됨
const { chromium } = require('playwright'); const OUT = process.argv[2] || '.';
const mk = (vid, title, sym, day, extra) => Object.assign({ schema: 'swn-lesson/v1', lesson: { title, coach: '코치 ' + vid.slice(0, 3), channel: '채널 ' + vid.slice(0, 3), symptom: sym, club: '7I', summarizedAt: day },
  videos: [{ vid, title: title + ' 영상', kind: 'main', uploadDate: null, length: '08:00', chapters: [{ t: '01:10', label: '셋업' }] }],
  onePoint: title + ' 원포인트 — 아주 긴 문장이면 말줄임표로 잘려야 해요 아주 길게 길게 길게', cues: [{ tag: '세팅', text: '세팅', src: 'V1 01:10' }, { tag: '동작', text: '동작', src: 'V1' }, { tag: '주의', text: '주의', src: '보충' }],
  principles: [], vs: [], steps: Array.from({ length: 4 }, (_, i) => ({ no: i + 1, name: '단계 ' + (i + 1), srcLabel: '', reps: '5회', items: Array.from({ length: 4 }, (_, k) => ({ id: `s${i}${k}`, label: `항목 ${i + 1}-${k + 1}`, detail: '설명 '.repeat(20), src: 'V1 02:00' })) })),
  selfCheck: [{ id: 'c1', label: '점검', detail: '', src: '' }], troubles: [], cautions: [], unsure: [], appNotes: {} }, extra || {});
const vid = n => ('v' + String(n).padStart(10, '0')).slice(0, 11);
const sample = mk('lP5j_D1gvk0', '붙여넣은 <script>alert(1)</script> 레슨', 'fat', '2026-12-07');
(async () => {
  const b = await chromium.launch(), errors = [], fail = [], ok = (name, c, v) => { console.log((c ? '✅ ' : '❌ ') + name + (v !== undefined ? ' → ' + v : '')); if (!c) fail.push(name); };
  for (const [W, H] of [[390, 844], [360, 800], [412, 915], [900, 1000]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'dark' });
    await ctx.route(/cdn\.jsdelivr|fonts\.g/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(W + ' pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(W + ': ' + m.text()); });
    p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(300);
    // 예전(2026-12-06-t) 형식 그대로 저장: status·pinned 칸 없음. 뒤땅 3개 · 탑볼 30개(1개는 보류, 1개는 고정)
    const lessons = await p.evaluate(([fat, top]) => fat.concat(top).map(j => Object.assign(GC.normLesson(j).lesson, { importedAt: j.lesson.summarizedAt })),
      [[1, 2, 3].map(i => mk(vid(i), '뒤땅 레슨 ' + i, 'fat', '2026-11-0' + i)), Array.from({ length: 30 }, (_, i) => mk(vid(100 + i), '탑볼 레슨 ' + (i + 1), 'top', '2026-10-' + String(i + 1).padStart(2, '0')))]);
    lessons[3 + 29].status = 'hold';      // 가장 최신(탑볼 30) → 보류: 맨 아래로
    lessons[3 + 0].pinned = true;        // 가장 오래된(탑볼 1) → 고정: 맨 위로
    await p.evaluate(ls => { localStorage.clear(); localStorage.setItem('swn_cfg_v1', JSON.stringify({ lyjDone: { '1': '2026-12-01', '3': '2026-12-02' }, lessons: ls })); localStorage.setItem('swn_theme_v1', 'dark'); }, lessons);
    await p.reload(); await p.waitForTimeout(600);
    await p.click('button[data-tab="dr"]'); await p.waitForTimeout(300);
    const seg = () => p.evaluate(() => document.getElementById('dr-seg').innerText.replace(/\n/g, ' | '));
    const bodyH = () => p.evaluate(() => Math.round(document.getElementById('dr-body').getBoundingClientRect().height));
    ok(W + ' 기본 = 드릴 탭, 레슨 카드 없음', await p.evaluate(() => drView === 'drill' && !document.querySelector('#dr-body .lsrow, #dr-body .lyj')), await seg());
    // 칩별 레슨 수
    for (const [sym, n] of [['slice', 0], ['fat', 3], ['top', 30], ['casting', 1]]) {
      await p.click(`[data-dr="${sym}"]`); await p.waitForTimeout(150);
      ok(`${W} ${sym} 탭 숫자 = 레슨 ${n}`, (await seg()).includes('레슨 ' + n), await seg());
    }
    // 드릴 탭 높이는 레슨 수와 무관: 같은 칩(탑볼)에서 레슨 30개 ↔ 0개
    await p.click('[data-dr="top"]'); await p.waitForTimeout(100); const h30 = await bodyH();
    const h0 = await p.evaluate(() => { const keep = CFG.lessons; CFG.lessons = []; renderDrills(); const h = Math.round(document.getElementById('dr-body').getBoundingClientRect().height); CFG.lessons = keep; renderDrills(); return h; });
    ok(W + ' 드릴 탭 높이: 레슨 30개 = 0개', h30 === h0, h30 + ' / ' + h0);
    // 레슨 탭: 0개
    await p.click('[data-dr="slice"]'); await p.click('[data-drv="lesson"]'); await p.waitForTimeout(150);
    ok(W + ' 레슨 탭에선 아래 타이머 버튼 숨김', await p.evaluate(() => !document.getElementById('actionbar').children.length));
    ok(W + ' 0개 = 안내 문구', await p.evaluate(() => /아직 레슨이 없어요/.test(document.getElementById('dr-body').innerText)));
    if (W === 390) await p.screenshot({ path: `${OUT}/u1-lesson0_${W}.png` });
    // 3개
    await p.click('[data-dr="fat"]'); await p.waitForTimeout(150);
    ok(W + ' 3개 = 3줄·더보기 없음·최신순', await p.evaluate(() => { const r = [...document.querySelectorAll('#dr-body .lsrow b')].map(x => x.innerText); return r.length === 3 && !document.querySelector('[data-lsmore]') && r[0].includes('3') && r[2].includes('1'); }));
    const row = await p.evaluate(() => { const e = document.querySelector('#dr-body .lsr1'); return e.scrollWidth > e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis'; });
    if (W < 700) ok(W + ' 핵심 포인트 한 줄 말줄임', row);
    ok(W + ' 출처 = 채널명', await p.evaluate(() => document.querySelector('#dr-body .lsr2').innerText.startsWith('채널')));
    if (W === 390) await p.screenshot({ path: `${OUT}/u2-lesson3_${W}.png` });
    // 30개
    await p.click('[data-dr="top"]'); await p.waitForTimeout(150);
    const h5 = await bodyH();
    const first = await p.evaluate(() => [...document.querySelectorAll('#dr-body .lsrow')].map(x => x.querySelector('b').innerText + '/' + x.querySelector('.lsbadge').innerText));
    ok(W + ' 30개 = 처음 5줄 · 고정 맨 위 · 다음은 최신순', first.length === 5 && first[0].includes('📌') && first[0].includes('레슨 1/') && first[1].includes('레슨 29/'), first.join(', '));
    ok(W + ' 레슨 탭 높이(5줄) 상한', h5 < 700, h5 + 'px');
    if (W === 390) await p.screenshot({ path: `${OUT}/u3-lesson30_${W}.png` });
    await p.click('[data-lsmore="1"]'); await p.waitForTimeout(150);
    const allRows = await p.evaluate(() => [...document.querySelectorAll('#dr-body .lsrow')].map(x => x.querySelector('.lsbadge').innerText));
    ok(W + ' 더보기 → 30줄, 보류는 맨 아래', allRows.length === 30 && allRows[29] === '보류' && allRows.slice(0, 29).every(x => x === '적용중'), allRows.length);
    await p.click('[data-lsmore="0"]'); await p.waitForTimeout(100);
    ok(W + ' 접기 → 5줄', (await p.$$('#dr-body .lsrow')).length === 5);
    // 시트 열기 · 스크롤 · 상태 바꾸기 · 닫기
    await p.click('#dr-body [data-lsopen="ls_' + 'v0000000127' + '"]'); await p.waitForTimeout(350); // 탑볼 레슨 28
    const sh = await p.evaluate(() => { const s = document.getElementById('sheet'), r = s.getBoundingClientRect(); return { on: s.classList.contains('on'), lsm: s.classList.contains('lsm'), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), sh: s.scrollHeight, yt: !!s.querySelector('a[target="_blank"][href*="youtube.com"]') }; });
    ok(`${W} 시트 열림(${W < 700 ? '아래에서' : '가운데 창'}) · 유튜브 새 탭 링크`, sh.on && sh.lsm && sh.yt && (W < 700 ? sh.bottom === H : sh.top > 0 && sh.bottom < H), JSON.stringify(sh));
    if (W === 390 || W === 900) await p.screenshot({ path: `${OUT}/u4-sheet_${W}.png` });
    await p.evaluate(() => { document.getElementById('sheet').scrollTop = 99999; }); await p.waitForTimeout(100);
    ok(W + ' 시트 안 스크롤 · 머리(닫기·상태)는 위에 고정', await p.evaluate(() => { const s = document.getElementById('sheet'), hd = s.querySelector('.lsshd').getBoundingClientRect(); return s.scrollTop > 0 && Math.abs(hd.top - s.getBoundingClientRect().top) < 2; }));
    if (W === 390) await p.screenshot({ path: `${OUT}/u5-sheet-scrolled_${W}.png` });
    await p.click('#sheet input[data-lsd]'); await p.waitForTimeout(150);
    ok(W + ' 시트 안 체크 → 저장·시트 그대로', await p.evaluate(() => document.getElementById('sheet').classList.contains('on') && Object.keys(CFG.lessonDone || {}).length === 1));
    await p.click('#sheet [data-lsst="hold"]'); await p.waitForTimeout(150);
    const t3 = await p.evaluate(() => [...document.querySelectorAll('#dr-body .lsrow b')].map(x => x.innerText).join(','));
    ok(W + ' 보류로 바꾸면 목록에서 빠져 아래로', !t3.includes('레슨 28'), t3);
    await p.click('#sheet [data-lsst="active"]'); await p.click('#sheet [data-lspin]'); await p.waitForTimeout(150);
    ok(W + ' 📌 고정 → 맨 위 쪽', await p.evaluate(() => [...document.querySelectorAll('#dr-body .lsrow b')].slice(0, 2).map(x => x.innerText).join(',').includes('레슨 28')));
    await p.click('#sheet [data-lsx]'); await p.waitForTimeout(300);
    ok(W + ' ✕ 닫기', await p.evaluate(() => !document.getElementById('sheet').classList.contains('on')));
    await p.click('#dr-body .lsrow'); await p.waitForTimeout(300); await p.mouse.click(W / 2, 30); await p.waitForTimeout(300);
    ok(W + ' 바깥(어두운 곳) 눌러 닫기', await p.evaluate(() => !document.getElementById('sheet').classList.contains('on')));
    // 기본 레슨(찍어치기): 진도 이어짐 · 삭제 버튼 없음
    await p.click('[data-dr="casting"]'); await p.waitForTimeout(150); await p.click('#dr-body [data-lsopen="lyj"]'); await p.waitForTimeout(300);
    ok(W + ' 기본 레슨 진도 이어짐 · 삭제 대신 보류 안내', await p.evaluate(() => /진도 2\//.test(document.querySelector('#sheet .lshead').innerText) && !document.querySelector('#sheet [data-lsdel]')));
    await p.click('#sheet [data-lsst="hold"]'); await p.waitForTimeout(150);
    ok(W + ' 기본 레슨 보류 → 사본 저장(진도 그대로)', await p.evaluate(() => (CFG.lessons.find(x => x.id === 'lyj') || {}).status === 'hold' && Object.keys(CFG.lyjDone).length === 2));
    await p.click('#sheet [data-lsx]'); await p.waitForTimeout(200);
    // 새로고침해도 상태 유지
    await p.reload(); await p.waitForTimeout(500); await p.click('button[data-tab="dr"]'); await p.click('[data-drv="lesson"]'); await p.click('[data-dr="casting"]'); await p.waitForTimeout(150);
    ok(W + ' 새로고침 뒤 기본 레슨 보류 유지', await p.evaluate(() => document.querySelector('#dr-body .lsbadge').innerText === '보류'));
    // 붙여넣기 → 뒤땅 탭 숫자 3 → 4, 같은 영상 다시 → 그대로 4(상태 유지)
    await p.click('[data-dr="fat"]'); await p.waitForTimeout(100);
    for (const [k, want] of [[1, 4], [2, 4]]) {
      await p.click('[data-lsimp]'); await p.fill('#ls-txt', '요약\n```json\n' + JSON.stringify(sample) + '\n```'); await p.click('#ls-check'); await p.waitForTimeout(150);
      await p.click('#ls-save'); await p.waitForTimeout(350);
      ok(`${W} 붙여넣기 ${k}번째 → 탭 '레슨 ${want}' · 상세 시트 열림`, (await seg()).includes('레슨 ' + want) && await p.evaluate(() => document.getElementById('sheet').classList.contains('on')), await seg());
      if (k === 1) { await p.click('#sheet [data-lsst="hold"]'); await p.waitForTimeout(100); }
      await p.click('#sheet [data-lsx]'); await p.waitForTimeout(200);
    }
    ok(W + ' 같은 영상 다시 붙여넣어도 보류 유지 · 태그 실행 안 됨', await p.evaluate(() => CFG.lessons.find(x => x.id === 'ls_lP5j_D1gvk0').status === 'hold' && !document.querySelector('#dr-body script, #sheet script')));
    // 삭제
    await p.click('#dr-body [data-lsopen="ls_lP5j_D1gvk0"]'); await p.waitForTimeout(300); await p.click('#sheet [data-lsdel]'); await p.waitForTimeout(300);
    ok(W + ' 삭제 → 시트 닫힘 · 탭 레슨 3', !(await p.evaluate(() => document.getElementById('sheet').classList.contains('on'))) && (await seg()).includes('레슨 3'), await seg());
    // 드릴 탭으로 돌아가면 기존 드릴 내용
    await p.click('[data-drv="drill"]'); await p.waitForTimeout(150);
    ok(W + ' 드릴 탭 = 드릴 카드·체크리스트·타이머', await p.evaluate(() => !!document.querySelector('#dr-body .dcard') && /세트 타이머/.test(document.getElementById('dr-body').innerText) && document.getElementById('ls-imp').hidden));
    await ctx.close();
  }
  console.log('콘솔 오류:', errors.length ? errors : '없음'); console.log(fail.length ? `❌ 실패 ${fail.length}개` : '✅ 모두 통과');
  await b.close(); if (fail.length || errors.length) process.exitCode = 1;
})();
