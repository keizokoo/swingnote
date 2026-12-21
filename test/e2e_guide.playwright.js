// 2026-12-06-g 가이드 모드 e2e: [▶ 오늘 연습 시작] → ①~⑦ 끝까지 → 이어서 하기 → 단계별 스크린샷(360·412, 다크)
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
  for (const [W, H] of [[412, 915], [360, 800]]) {
    readN = 0;
    Object.keys(cells).forEach(k => delete cells[k]); // 폭마다 빈 서버에서 시작(2026-12-22: 자동 백업이 앱 열 때 서버 기록을 합침)
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: 'dark' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.route('https://script.google.com/**', r => { const q = r.request(); r.fulfill({ status: 200, contentType: 'application/json', body: G.doPost({ postData: { contents: q.postData() } }).text }); });
    await ctx.addInitScript(fx => { window.__FX = JSON.parse(fx); }, FX);
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') errors.push(W + ': ' + m.text()); });
    p.on('pageerror', e => errors.push(W + ' pageerror: ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/');
    // 시드(한 번만): 서버 주소, 최근 30일 7I 기록 3개(거리 신호등 비교용)
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('swn_server_v1', JSON.stringify({ url: 'https://script.google.com/macros/s/TESTDEPLOYID_abc123/exec', token: 'pw1234' }));
      const d = k => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
      localStorage.setItem('swn_analyses_v1', JSON.stringify({ items: [129, 131, 130].map((c, i) => ({ id: 'seed' + i, name: 'seed' + i + '.mp4', source: 'QED', club: '7I', view: 'DTL', stamp: '', date: d(3 + i), time: '19:00', fps: 30, metrics: {}, ball: { carry: c }, status: 'done', hasVideo: false, u: new Date().toISOString() })), del: {} }));
    });
    await p.reload(); await p.waitForTimeout(600);
    const shot = async n => { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}_${W}.png` }); log(W, 'shot', n); };
    const main = () => p.click('#gd-main');
    const tap = async (nx, ny) => { const bb = await p.locator('#stage-cv').boundingBox(); await p.mouse.click(bb.x + nx * bb.width, bb.y + ny * bb.height); await p.waitForTimeout(450); };
    // 원하는 팔-클럽 각(°)이 나오게 그립·헤드 위치를 계산해서 탭(어깨 = 가짜 자세 인식의 왼어깨)
    const tapDeg = async (deg, gdx, gdy) => {
      const pts = await p.evaluate(([deg, gdx, gdy]) => { const sh = Det.poses[Det.frame].lm[11], W = 640, H = 720, g = [sh[0] + gdx, sh[1] + gdy];
        const v = [(sh[0] - g[0]) * W, (sh[1] - g[1]) * H], a = Math.atan2(v[1], v[0]) - deg * Math.PI / 180, L = 170;
        return [g, [g[0] + Math.cos(a) * L / W, g[1] + Math.sin(a) * L / H]]; }, [deg, gdx, gdy]);
      log('  탭 좌표', JSON.stringify(pts.map(q => q.map(x => +x.toFixed(3)))), '어깨', JSON.stringify(await p.evaluate(() => Det.poses[Det.frame].lm[11])));
      for (const q of pts) await tap(q[0], q[1]);
      log('  탭 뒤', JSON.stringify(await p.evaluate(() => ({ tap: Det.tap, ph: GD.tapPhase, wait: GD.tapWait, m: Object.keys(Det.rec.metrics) }))));
    };
    const sub = () => p.evaluate(() => GD && GD.step + ':' + GD.sub);
    await shot('0-home');
    await p.click('#gd-go');
    // ① 영상 넣기
    await p.setInputFiles('#gd-file', [IN + '/QED_20251022120747045_15753.mp4', IN + '/QED_20251022120747324_06819.mp4']);
    await p.waitForSelector('#gd-c-club'); await shot('1-video');
    log('① 자동: ', await p.evaluate(() => gdRecs('first').map(r => r.source + '/' + r.club + '/' + r.view + '/' + r.stamp).join(' | ')));
    await main();
    // ② 분석(가짜 자세 인식) → 신뢰 낮으면 톱·임팩트 확인
    await p.waitForFunction(() => GD.step === 2 && ['conf', 'ok', 'fail'].includes(GD.sub), null, { timeout: 120000, polling: 300 });
    log('② 결과', await sub(), await p.evaluate(() => JSON.stringify(gdRecs('first').map(r => [r.view, r.phases, r.conf]))));
    if (await p.evaluate(() => GD.sub === 'conf')) { await p.waitForTimeout(800); await p.click('#gd-fr'); await p.waitForTimeout(300); await p.click('#gd-fl'); await shot('2-analysis'); await main(); await p.waitForTimeout(800); if (await p.evaluate(() => GD.sub === 'conf')) await main(); }
    await p.waitForSelector('.gd-ph6'); if (!fs.existsSync(`${OUT}/2-analysis_${W}.png`)) await shot('2-analysis');
    // 신뢰가 낮을 때의 질문 화면도 확인(신뢰 값을 낮춰서 ② 결과를 다시 그림): 톱 → ▶ 한 칸 고쳐 맞아요 → 임팩트 맞아요
    await p.evaluate(() => { gdMainRec('first').conf = 0.3; GD.sub = ''; gdRender(); });
    await p.waitForSelector('#gd-fr', { timeout: 20000 }); await p.waitForTimeout(800); await p.click('#gd-fr'); await p.waitForTimeout(500); await shot('2b-confirm-top');
    const topBefore = await p.evaluate(() => gdMainRec('first').phases.top); await main(); await p.waitForTimeout(1200);
    log('② 톱 고침', topBefore, '→', await p.evaluate(() => gdMainRec('first').phases.top), '| 지금', await sub()); await main();
    await p.waitForSelector('.gd-ph6', { timeout: 20000 }); await main();
    // ③ 캐스팅 2탭 × 2장면
    await p.waitForSelector('#gd-stg #stage-cv'); await p.waitForTimeout(800);
    const pts = await p.evaluate(() => { const sh = Det.poses[Det.frame].lm[11]; return [sh[0] - 0.08, sh[1] - 0.13]; });
    await tap(pts[0], pts[1]); await shot('3-casting'); await p.click('#gd-tap-re'); await p.waitForTimeout(400); await tapDeg(88, -0.08, -0.13);
    await p.waitForFunction(() => GD.tapPhase === 'p6' && !GD.tapWait, null, { timeout: 8000 }); await p.waitForTimeout(500);
    await tapDeg(111, -0.12, 0.12);
    await p.waitForSelector('#gd-re3', { timeout: 8000 });
    log('③ 캐스팅', await p.evaluate(() => { const m = gdFO('first').metrics; return [m.tap_top.deg.toFixed(0), m.tap_p6.deg.toFixed(0), m.castLoss.toFixed(0)].join(' / '); }));
    await shot('3b-casting-result');
    // 2026-12-22: P6 샤프트가 수평이 아니면 큰 버튼 = 다시 재기, [이대로 다음]으로 넘어갈 수 있음
    if (await p.isVisible('#gd-p6next')) { log('③ 수평 벗어남 안내:', (await p.textContent('#gd .ai-box.hold')).trim(), '| 큰 버튼:', await p.textContent('#gd-main')); await p.click('#gd-p6next'); } else await main();
    // ④ 결과 사진 → 숫자 읽기(가짜 Gemini) → 맞아요
    await p.setInputFiles('#gd-ball-file', IN + '/ball.jpg');
    await p.waitForSelector('#gd-fix', { timeout: 30000 }); await shot('4-photo'); await main();
    // ⑤ 진단(AI 자동)
    await p.waitForSelector('.gd-lights', { timeout: 60000 }); await shot('5-diagnosis');
    log('⑤ 진단', await p.evaluate(() => [...document.querySelectorAll('.gd-light')].map(x => x.className.split(' ').pop() + ':' + x.textContent.trim()).join(' | ') + ' · ' + document.querySelector('.gd-one').textContent.trim().replace(/\s+/g, ' ')));
    await main();
    // ⑥ 드릴: 세트 수 1→2(저장되는지), 세트 끝 느낌 1탭 → 쉬는 시간 → 바로 시작 → 느낌 → 끝
    await p.click('#gd-s-up'); log('⑥ 세트 수 저장', await p.evaluate(() => JSON.parse(localStorage.getItem('swn_cfg_v1')).gdSets));
    await main(); await p.waitForSelector('[data-gdf]'); await p.waitForTimeout(1100); await shot('6-drill');
    await p.click('[data-gdf="ok"]'); await p.waitForSelector('.gd-ctr.rest'); await shot('6b-drill-rest'); await main();
    await p.click('[data-gdf="good"]'); await p.waitForSelector('#gd-bn'); await p.click('#gd-b-dn'); await shot('6c-drill-end');
    log('⑥ 기록', await p.evaluate(() => JSON.stringify(gdMainRec('first').practice)));
    // 이어서 하기 확인: 닫고 새로고침
    await p.click('#gd-close'); await p.reload(); await p.waitForTimeout(600);
    log('이어서 하기 버튼:', await p.textContent('#gd-go')); await p.click('#gd-go'); await p.waitForSelector('#gd-bn'); await main();
    // ⑦ 마지막 확인: GDR 짝(이름에 시각 없음, 찍힌 시각 2분 안) → 분석 → 2탭 → 사진 → 비교 → 별점·베스트 → 끝내기
    await main(); await p.setInputFiles('#gd-file', [IN + '/gdr_a.mp4', IN + '/gdr_b.mp4']);
    await p.waitForFunction(() => GD.step === 7 && GD.sub === 'tap' && document.querySelector('#gd-stg #stage-cv'), null, { timeout: 180000, polling: 300 }); await p.waitForTimeout(800);
    log('⑦ 짝', await p.evaluate(() => gdRecs('last').map(r => r.source + '/' + r.view + '/' + r.stamp.slice(0, 6) + '/' + r.status).join(' | ')));
    await tapDeg(90, -0.08, -0.13); await p.waitForFunction(() => GD.tapPhase === 'p6' && !GD.tapWait, null, { timeout: 8000 }); await p.waitForTimeout(500);
    await tapDeg(102, -0.12, 0.12);
    await p.waitForFunction(() => GD.sub === 'photo' || !!document.querySelector('#gd .ai-box.hold'), null, { timeout: 8000 });
    if (await p.evaluate(() => GD.sub !== 'photo')) { log('⑦ 수평 벗어남 안내 뜸'); await p.click('#gd-skip'); await p.waitForFunction(() => GD.sub === 'photo', null, { timeout: 8000 }); }
    await main(); await p.setInputFiles('#gd-ball-file', IN + '/ball.jpg');
    await p.waitForSelector('[data-gds]', { timeout: 30000 }); await p.click('[data-gds="4"]'); await p.click('#gd-best'); await p.waitForTimeout(2400); await shot('7-compare');
    log('⑦ 비교', await p.evaluate(() => JSON.stringify(GD.cmp)), '메모', await p.evaluate(() => JSON.stringify(KY.items.map(k => [k.feel, k.rating, k.symptom]))));
    await main(); await p.waitForTimeout(600); await shot('8-home-done');
    log('끝난 뒤', await p.evaluate(() => JSON.stringify({ fin: gdLoad().finished, best: anLive().filter(r => r.best).length, practice: !!gdMainRec('first').practice })));
    // 기존 화면 회귀: 자세히 보기(목록 → 상세) · 드릴 카드 탭 · 설정 탭
    await p.click('.vcard'); await p.waitForTimeout(1200); log('기존 상세 화면 열림:', await p.isVisible('#an-detail-view'), '| stage 제자리:', await p.evaluate(() => $('stage').parentNode.id === 'an-detail-view'));
    await p.click('#tabbar [data-tab="dr"]'); await p.waitForTimeout(300); await p.click('#tabbar [data-tab="st"]'); await p.waitForTimeout(300);
    await ctx.close();
  }
  // 시나리오 2(412): 서버 없음 + 뒤에서 찍은 영상 1개 → ③·④ 건너뛰기 안내, ⑤ 측정값 기준, ⑦ 비교 안 함으로 끝
  {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.addInitScript(fx => { window.__FX = JSON.parse(fx); }, FX);
    const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') errors.push('S2: ' + m.text()); }); p.on('pageerror', e => errors.push('S2 pageerror: ' + e.message));
    await p.goto('http://localhost:8765/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
    const main = () => p.click('#gd-main'), txt = () => p.evaluate(() => GD.step + ' ' + document.querySelector('#gd-body .gd-q').textContent.trim());
    await p.click('#gd-go'); await p.setInputFiles('#gd-file', [IN + '/QED_20251022120747045_15753.mp4']); await p.waitForSelector('#gd-c-club');
    log('S2 ①', await p.evaluate(() => document.querySelector('.gd-okl').textContent.replace(/\s+/g, ' ').trim())); await main();
    await p.waitForSelector('.gd-ph6', { timeout: 120000 }); await main();
    log('S2 ③', await txt()); await p.screenshot({ path: `${OUT}/s2-3-skip_412.png` }); await main();
    log('S2 ④', await txt()); await main();
    await p.waitForSelector('.gd-lights'); log('S2 ⑤', await p.evaluate(() => [...document.querySelectorAll('.gd-light')].map(x => x.textContent.trim()).join(' | ') + ' · ' + document.querySelector('.gd-one').textContent.replace(/\s+/g, ' ').trim()));
    await p.screenshot({ path: `${OUT}/s2-5-diagnosis_412.png` }); await main();
    if (await p.evaluate(() => GD.step === 6)) { await p.click('#gd-skip'); }
    log('S2 ⑦', await txt()); await p.click('#gd-skip'); await p.waitForTimeout(500);
    log('S2 끝', await p.evaluate(() => JSON.stringify({ fin: gdLoad().finished, skip: gdLoad().skip, gdHidden: $('gd').hidden })));
    await ctx.close();
  }
  await b.close();
  log(errors.length ? '콘솔 오류:\n' + errors.join('\n') : '콘솔 오류 없음');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
