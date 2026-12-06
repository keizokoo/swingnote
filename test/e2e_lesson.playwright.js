// 2026-12-06-t 레슨 카드 e2e. 실행: python3 -m http.server 8765 (저장소 맨 위) 를 띄운 뒤  node test/e2e_lesson.playwright.js <스크린샷 폴더>
//  - 기본 찍어치기 카드 진도 이어짐(lyjDone) · STEP 칸 → 체크리스트 · 붙여넣기 오류/검사/저장/확인/지우기 · 글 속 태그가 실행 안 됨
const { chromium } = require('playwright'); const OUT = process.argv[2];
const sample = { schema: 'swn-lesson/v1', lesson: { title: '시험 레슨', coach: '시험 코치', channel: 'c', symptom: 'slice', club: '7I', summarizedAt: '2026-12-06' },
  videos: [{ vid: 'https://youtu.be/lP5j_D1gvk0?si=Sfhw8Q2KScDLjAAt', title: '시험 영상', kind: 'main', uploadDate: null, length: '08:00', chapters: [{ t: '01:10', label: '셋업' }] }],
  onePoint: '시험 원포인트', cues: [{ tag: '세팅', text: '세팅 <script>alert(1)</script>', src: 'V1 01:10' }, { tag: '동작', text: '동작', src: 'V1' }, { tag: '주의', text: '주의', src: '보충' }],
  principles: [{ text: '원리', src: '' }], vs: [], steps: [{ no: 1, name: '한 단계', srcLabel: '영상 1단계', reps: '5회', items: [{ id: 's1a', label: '항목', detail: '설명', src: 'V1 02:00' }] }, { no: 2, name: '두 단계', srcLabel: '', reps: '3회', items: [{ id: 's2a', label: '항목2', detail: '', src: '' }] }],
  selfCheck: [{ id: 'c1', label: '점검', detail: '', src: '' }], troubles: [{ symptom: '슬라이스 재발', kind: 'bad', cause: '원인', fix: '처방', gotoStep: 1, castCause: null, src: '' }], cautions: [], unsure: ['잘 안 들림'], appNotes: {} };
(async () => {
  const b = await chromium.launch(), errors = [];
  for (const [W, H] of [[412, 915], [360, 800]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'dark' });
    await ctx.route(/cdn\.jsdelivr|fonts\.g/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(W + ' pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(W + ': ' + m.text()); });
    p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('swn_cfg_v1', JSON.stringify({ lyjDone: { '1': '2026-12-01', '3': '2026-12-02' } })); localStorage.setItem('swn_theme_v1', 'dark'); }); await p.reload(); await p.waitForTimeout(600);
    await p.click('button[data-tab="dr"]'); await p.waitForTimeout(300);
    console.log(W, '기본 찍어치기 진도(예전 값 이어짐):', await p.evaluate(() => document.querySelector('#ls-lyj .lshead').innerText.replace(/\n/g, ' ')));
    await p.screenshot({ path: `${OUT}/1-lyj_${W}.png`, fullPage: false });
    await p.evaluate(() => document.getElementById('ls-lyj').scrollIntoView()); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/2-lyj-top_${W}.png` });
    // STEP 칸 → 체크리스트로 이동, 체크
    await p.click('#ls-lyj [data-lsgo="ls-lyj-st2"]'); await p.waitForTimeout(500);
    await p.click('#ls-lyj input[data-lsd="lyj|5"]'); await p.waitForTimeout(200);
    console.log(W, '체크 뒤 lyjDone:', await p.evaluate(() => Object.keys(CFG.lyjDone).join(',')));
    await p.click('#ls-lyj input[data-lsc="lyj|10"]');
    console.log(W, '자가 점검 오늘:', await p.evaluate(() => JSON.stringify(Object.values(JSON.parse(localStorage.getItem('swn_drillchk_v1')))[0])));
    // 붙여넣기: 잘못된 것 → 오류
    await p.click('[data-lsimp]'); await p.fill('#ls-txt', '그냥 글'); await p.click('#ls-check');
    console.log(W, '잘못된 글:', await p.innerText('#ls-prev'));
    await p.fill('#ls-txt', '① 요약\n② 시각\n```json\n' + JSON.stringify(sample, null, 1) + '\n```'); await p.click('#ls-check'); await p.waitForTimeout(200);
    console.log(W, '검사:', (await p.innerText('#ls-prev')).split('\n').slice(0, 4).join(' / '));
    await p.evaluate(() => document.getElementById('ls-imp').scrollIntoView()); await p.screenshot({ path: `${OUT}/3-import_${W}.png` });
    await p.click('#ls-save'); await p.waitForTimeout(400);
    console.log(W, '저장 뒤 칩:', await p.evaluate(() => drSel), '| script 실행 안 됨:', await p.evaluate(() => !document.querySelector('#ls-ls_lP5j_D1gvk0 script')), '| 링크:', await p.evaluate(() => document.querySelector('#ls-ls_lP5j_D1gvk0 a.lstag').href));
    await p.screenshot({ path: `${OUT}/4-saved_${W}.png` });
    await p.click('#ls-ls_lP5j_D1gvk0 [data-lsok]'); await p.waitForTimeout(200);
    console.log(W, '확인 표시:', await p.evaluate(() => JSON.stringify(CFG.lessonOk)));
    await p.click('#ls-ls_lP5j_D1gvk0 [data-lsdel]'); await p.waitForTimeout(200);
    console.log(W, '지운 뒤 레슨 수:', await p.evaluate(() => (CFG.lessons || []).length));
    await ctx.close();
  }
  console.log('오류:', errors.length ? errors : '없음'); await b.close();
})();
