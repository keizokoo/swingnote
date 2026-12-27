// 연습 흐름 e2e(2026-12-27-aa): 첫 정리(영상 → 각도 → 사진 → 결과) → 연습 → 다음 날처럼 [바로 연습] → 지난 결과 · 폭 360·416·933(접힘·펼침), 다크
// 실행: python3 -m http.server 8765 (저장소 맨 위) 를 띄운 뒤  node test/e2e_guide.playwright.js <영상 폴더> <스크린샷 폴더>
//  - 영상 폴더: QED_20251022120747045_15753.mp4(뒤쪽)·QED_20251022120747324_06819.mp4(정면)·gdr_a.mp4·gdr_b.mp4·ball.jpg
//  - 자세 인식(MediaPipe)은 가짜: 실제 영상에서 뽑은 손목 높이·움직임량(test/fixtures/series.json)으로 관절 좌표를 만들어 돌려줌
//    → 이 시험은 '가이드 흐름'을 확인한다(단계 추출 정확도는 calc.test.js가 확인).
//  - 서버는 gas/Code.gs를 그대로 실행하고 Gemini만 가짜.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), vm = require('vm');
const IN = process.argv[2], OUT = process.argv[3]; fs.mkdirSync(OUT, { recursive: true });
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'series.json'), 'utf8');
const SRV_URL = 'https://script.google.com/macros/s/TESTDEPLOYID_abc123/exec';
const errors = [], log = (...a) => console.log(...a);
// --- 가짜 MediaPipe: 영상 시각 → 프레임 번호 → fixture 값으로 관절 33개(좌우 이동 = 움직임량, 화면 안에서 왕복) ---
const FAKE_MP = `
const pick = () => { const n = (Det.rec && Det.rec.name) || ''; return /15753/.test(n) ? 'qedA' : /06819/.test(n) ? 'qedB' : /gdr_a/.test(n) ? 'gdr1' : 'gdr2'; };
const cum = {}; function cumOf(k){ if (cum[k]) return cum[k]; const s = window.__FX[k], c = [0]; for (let i = 1; i < s.en.length; i++) c.push(c[i - 1] + (s.en[i] || 0)); return (cum[k] = c); }
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const PoseLandmarker = { createFromOptions: async () => ({ detect(){
  const k = pick(), s = window.__FX[k], v = document.getElementById('vid'), i = Math.max(0, Math.min(s.wy.length - 1, Math.floor(v.currentTime * s.fps)));
  const cc = (cumOf(k)[i] || 0) % 0.16, dx = (cc < 0.08 ? cc : 0.16 - cc) - 0.04, wy = s.wy[i] == null ? 0.6 : s.wy[i];
  const base = { 0: [0.5, 0.2], 11: [0.56, 0.3], 12: [0.44, 0.3], 13: [0.6, 0.42], 14: [0.4, 0.42], 15: [0.53, wy], 16: [0.49, wy], 23: [0.54, 0.56], 24: [0.46, 0.56], 25: [0.55, 0.72], 26: [0.45, 0.72], 27: [0.55, 0.9], 28: [0.45, 0.9] };
  const lm = []; for (let j = 0; j < 33; j++) { const b = base[j] || [0.5, 0.5]; lm.push({ x: b[0] + dx, y: b[1], z: 0, visibility: 0.99 }); }
  return { landmarks: [lm], worldLandmarks: [lm.map(p => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0 }))] };
} }) };`;
// --- 가짜 Apps Script(진짜 Code.gs + 가짜 Gemini) ---
const cells = {};
const range = (r, c, nr, nc) => ({ setValues(v){ v.forEach((row, i) => row.forEach((x, j) => { cells[(r + i) + ',' + (c + j)] = x; })); }, getValues(){ const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cells[(r + i) + ',' + (c + j)] ?? ''); o.push(row); } return o; }, getValue(){ return cells[r + ',' + c] ?? ''; }, clearContent(){ Object.keys(cells).forEach(k => delete cells[k]); }, setNumberFormat(){} });
const sh = { getRange(a, b, c, d){ if (typeof a === 'string') { if (a === 'A:B') return range(1, 1, 0, 0); return range(+a.slice(1), a.charCodeAt(0) - 64, 1, 1); } return range(a, b, c, d); } };
let readN = 0;
const G = { PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ GEMINI_API_KEY: 'fake', APP_TOKEN: 'pw1234' })[k] ?? null }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ text: t }) }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sh, insertSheet: () => sh }), flush(){} },
  LockService: { getScriptLock: () => ({ waitLock(){}, releaseLock(){} }) },
  UrlFetchApp: { fetch(url, o){ const b = JSON.parse(o.payload), t = b.contents[0].parts[0].text;
    const ans = /결과 화면/.test(t) ? (readN++ === 0 ? { ball: { speed: 41.2, launch: 18.4, backSpin: 6100, sideSpin: 620, carry: 121, total: 130 } } : { ball: { speed: 42.0, launch: 17.1, backSpin: 5900, sideSpin: 340, carry: 127, total: 136 } })
      : { symptom: 'casting', cause: ['톱에서 만든 손목 각이 내려오는 중간 전에 풀림', '손이 먼저 움직여 헤드가 일찍 떨어짐', '골반이 먼저 돌아야 함'], key: '그립 끝으로 공 찌르기', drill: '펌프 드릴', confidence: 0.75 };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ans) }] } }] }) }; } } };
vm.createContext(G); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas', 'Code.gs'), 'utf8'), G);

(async () => {
  const b = await chromium.launch();
  for (const [W, H] of [[416, 720], [360, 800], [933, 704]]) {
    readN = 0;
    Object.keys(cells).forEach(k => delete cells[k]);
    const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: 'dark' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.route('https://script.google.com/**', r => { const q = r.request(); r.fulfill({ status: 200, contentType: 'application/json', body: G.doPost({ postData: { contents: q.postData() } }).text }); });
    await ctx.addInitScript(fx => { window.__FX = JSON.parse(fx); }, FX);
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') errors.push(W + ': ' + m.text()); });
    p.on('pageerror', e => errors.push(W + ' pageerror: ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('swn_server_v1', JSON.stringify({ url: 'https://script.google.com/macros/s/TESTDEPLOYID_abc123/exec', token: 'pw1234' })); });
    await p.reload(); await p.waitForTimeout(600);
    const shot = async n => { await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/${n}_${W}.png` }); };
    const main = () => p.click('#gd-main');
    const ok = (name, v, extra) => { log(W, v ? '✅' : '❌', name, v ? '' : JSON.stringify(extra || '')); if (!v) errors.push(W + ' 실패: ' + name); };
    const over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    // 영상 칸이 화면(위 막대 아래 ~ 아래 버튼 위) 안에 다 들어오는지
    const fits = () => p.evaluate(() => { const a = document.querySelector('#gd .gd-stg').getBoundingClientRect(), bd = document.getElementById('gd-body').getBoundingClientRect(); return { h: Math.round(a.height), room: Math.round(bd.height), ok: a.height <= bd.height + 1 }; });
    const tap = async (nx, ny) => { const bb = await p.locator('#stage-cv').boundingBox(); await p.mouse.click(bb.x + nx * bb.width, bb.y + ny * bb.height); await p.waitForTimeout(450); };
    const tapDeg = async (deg, gdx, gdy) => {
      const pts = await p.evaluate(([deg, gdx, gdy]) => { const sh = Det.poses[Det.frame].lm[11], W = 640, H = 720, g = [sh[0] + gdx, sh[1] + gdy];
        const v = [(sh[0] - g[0]) * W, (sh[1] - g[1]) * H], a = Math.atan2(v[1], v[0]) - deg * Math.PI / 180, L = 170;
        return [g, [g[0] + Math.cos(a) * L / W, g[1] + Math.sin(a) * L / H]]; }, [deg, gdx, gdy]);
      await p.locator('#stage-cv').scrollIntoViewIfNeeded();
      for (const q of pts) await tap(q[0], q[1]);
    };
    ok('처음: 바로 연습 없이 [영상 넣고 시작]', await p.isVisible('#gd-go') && !(await p.locator('#gd-practice').count()));
    ok('홈 가로 넘침 없음', await over() <= 0); await shot('0-home-first');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), p.click('#gd-go')]);
    ok('한 번 누르면 파일 고르기', !!chooser);
    await chooser.setFiles([IN + '/QED_20251022120747045_15753.mp4', IN + '/QED_20251022120747324_06819.mp4']);
    // ① 넣자마자 분석 → (헷갈릴 때만 질문) → ② 각도
    await p.waitForFunction(() => GD.step === 3 || GD.sub === 'conf' || GD.sub === 'fail', null, { timeout: 120000, polling: 200 });
    if (await p.evaluate(() => GD.sub === 'conf')) { await p.waitForTimeout(800); ok('톱 확인 화면 영상이 화면 안', (await fits()).ok, await fits()); await shot('1-conf'); await main(); await p.waitForTimeout(900); if (await p.evaluate(() => GD.sub === 'conf')) await main(); }
    await p.waitForSelector('#gd-stg #stage-cv'); await p.waitForTimeout(900);
    ok('각도 화면 영상이 화면 안', (await fits()).ok, await fits()); ok('각도 화면 넘침 없음', await over() <= 0); await shot('2-tap');
    await tapDeg(88, -0.08, -0.13);
    await p.waitForFunction(() => GD.tapPhase === 'p6' && !GD.tapWait, null, { timeout: 8000 }); await p.waitForTimeout(600);
    await tapDeg(111, -0.12, 0.12);
    // 수평이 아니면 다시 재기 안내, 맞으면 바로 사진 단계
    await p.waitForFunction(() => GD.step === 4 || !!document.querySelector('#gd-p6next'), null, { timeout: 10000 });
    if (await p.locator('#gd-p6next').count()) await p.click('#gd-p6next');
    await p.waitForFunction(() => GD.step === 4, null, { timeout: 8000 }); await shot('3-photo');
    await p.setInputFiles('#gd-ball-file', IN + '/ball.jpg');
    // ④ 결과: 숫자 확인 화면 없이 바로
    await p.waitForSelector('.gd-lights', { timeout: 90000 }); await p.waitForSelector('#gd-vid', { timeout: 10000 });
    ok('결과 화면에 내 영상 + 한 가지 + 신호등 3개', await p.evaluate(() => !!$('gd-vid') && document.querySelectorAll('.gd-light').length === 3 && !!document.querySelector('.gd-one .key').textContent));
    ok('결과가 다음 연습의 한 가지로 저장', await p.evaluate(() => !!(gdMainRec('first').advice || {}).key));
    ok('결과 넘침 없음', await over() <= 0);
    ok('내리지 않고 영상·한 가지가 보임', await p.evaluate(() => { const a = document.querySelector('.gd-one .key').getBoundingClientRect(), v = $('gd-media').getBoundingClientRect(), f = $('gd-foot').getBoundingClientRect(); return a.bottom <= f.top + 1 && v.bottom <= f.top + 1; })); await shot('4-result');
    await p.click('[data-gdm="fx"]'); await p.waitForTimeout(2500); ok('고칠 곳 3D 칸', await p.evaluate(() => !!document.querySelector('#gd-media .g3'))); await shot('4b-fix');
    await p.click('[data-gdm="v"]'); await p.waitForSelector('#gd-vid');
    // 숫자 고치기 → 다시 결과
    await p.click('.gd-det summary'); await p.click('#gd-fix'); await p.fill('[data-gdb="carry"]', '125'); await main(); await p.waitForSelector('.gd-lights', { timeout: 60000 });
    ok('숫자 고친 값 저장', await p.evaluate(() => gdMainRec('first').ball.carry === 125));
    // 연습: 바로 1세트 진행 → 느낌 1번 → 끝
    ok('큰 버튼 = 이걸로 연습 시작', /연습 시작/.test(await p.textContent('#gd-main'))); await main();
    await p.waitForSelector('[data-gdf]'); ok('드릴 설명 화면 없이 바로 세트', await p.evaluate(() => GD.step === 6 && GD.dr.mode === 'run'));
    ok('연습 화면: 큰 글씨 + 느낌 버튼, 넘침 없음', await p.isVisible('.gd-huge') && await over() <= 0); await shot('5-run');
    await p.click('[data-gdf="good"]'); await p.waitForSelector('#gd-bn'); await p.click('[data-gds="4"]'); await p.waitForTimeout(300); await shot('6-end');
    ok('연습 기록 + 스윙 키 메모', await p.evaluate(() => gdMainRec('first').practice.sets === 1 && KY.items.length === 1 && KY.items[0].rating === 4));
    await p.click('#gd-more'); await p.waitForSelector('[data-gdf]'); ok('한 세트 더 → 2/2', await p.evaluate(() => GD.dr.set === 2 && GD.dr.sets === 2));
    await p.click('#gd-close'); ok('닫으면 이어서 하기', /이어서/.test(await p.textContent('#gd-go')));
    await p.click('#gd-go'); await p.waitForSelector('[data-gdf]'); await p.click('[data-gdf="ok"]'); await p.waitForSelector('#gd-bn'); await p.click('#gd-skip'); await p.waitForTimeout(500);
    ok('끝나면 홈에 [바로 연습]과 지난번 고칠 것', await p.isVisible('#gd-practice') && await p.evaluate(() => $('gd-start').textContent.includes('지난번 고칠 것')));
    ok('홈 넘침 없음', await over() <= 0); await shot('7-home');
    // 다음 날처럼: 오늘 상태를 지우고 [바로 연습] → 영상 없이 1번 → 끝 → 영상 정리하기
    await p.evaluate(() => { localStorage.removeItem('swn_guide_v1'); gdHome(); });
    await p.click('#gd-practice'); await p.waitForSelector('[data-gdf]');
    ok('한 번 눌러 바로 1세트', await p.evaluate(() => GD.step === 6 && GD.dr.set === 1 && !!GD.key));
    await p.click('[data-gdf="bad"]'); await p.waitForSelector('#gd-bn');
    ok('영상 전에 친 기록도 남음', await p.evaluate(() => (gdLastAdvice().rec.practiceLog || []).length === 1));
    ok('끝 화면 = 영상 넣고 정리하기', /정리/.test(await p.textContent('#gd-main')));
    const [ch2] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), main()]); ok('정리하기 → 파일 고르기', !!ch2);
    await p.click('#gd-close');
    // 지난 기록 → 결과 화면(오늘 상태 안 건드림)
    const before = await p.evaluate(() => localStorage.getItem('swn_guide_v1'));
    await p.click('#tabbar [data-tab="an"]'); await p.click('.vcard >> nth=0'); await p.waitForSelector('.gd-lights', { timeout: 20000 });
    ok('지난 기록 = 결과 화면', await p.evaluate(() => $('gd-title').textContent === '지난 결과')); await shot('8-past');
    ok('지난 결과를 봐도 오늘 상태 그대로', before === await p.evaluate(() => localStorage.getItem('swn_guide_v1')));
    await p.click('#gd-det'); await p.waitForTimeout(800);
    ok('자세히 보기 → 기존 상세 화면, stage 제자리', await p.isVisible('#an-detail-view') && await p.evaluate(() => $('stage').parentNode.id === 'an-detail-view'));
    for (const t of ['dr', 'ky', 'st', 'an']) { await p.click(`#tabbar [data-tab="${t}"]`); await p.waitForTimeout(300); ok(t + ' 탭 넘침 없음', await over() <= 0); }
    await ctx.close();
  }
  // 서버 없음 + 뒤에서 찍은 영상 1개: 각도는 안내, 사진 단계 없이 결과
  {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'light' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.addInitScript(fx => { window.__FX = JSON.parse(fx); }, FX);
    const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') errors.push('S2: ' + m.text()); }); p.on('pageerror', e => errors.push('S2 pageerror: ' + e.message));
    await p.goto('http://localhost:8765/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('#gd-go')]); await ch.setFiles([IN + '/QED_20251022120747045_15753.mp4']);
    await p.waitForFunction(() => GD.step === 3 || GD.sub === 'conf', null, { timeout: 120000 });
    while (await p.evaluate(() => GD.sub === 'conf')) { await p.waitForTimeout(800); await p.click('#gd-main'); await p.waitForTimeout(800); }
    await p.waitForSelector('#gd-main'); log('S2 각도', await p.textContent('#gd-body .gd-q')); await p.click('#gd-main');
    await p.waitForSelector('.gd-lights', { timeout: 30000 }); await p.screenshot({ path: `${OUT}/s2-result_412.png` });
    await p.click('#gd-end'); await p.waitForTimeout(500);
    const fin = await p.evaluate(() => gdLoad().finished && $('gd').hidden); log('S2', fin ? '✅' : '❌', '저장만 하고 끝'); if (!fin) errors.push('S2 끝 실패');
    await ctx.close();
  }
  await b.close();
  log(errors.length ? '문제:\n' + errors.join('\n') : '콘솔 오류·실패 없음');
  if (errors.length) process.exit(1);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
