// 참고용: 작업 환경 경로(S = 영상·MediaPipe 파일 폴더) 기준. 실행: node test/e2e_gdr.playwright.js (http://localhost:8765 에 앱을 띄운 상태)
// 2026-12-06-d e2e: GDR 120fps 짝 영상 → 빠른 분석 → 볼 스크린샷 숫자 읽기 → AI(진짜 Code.gs + 가짜 Gemini) → 시트 백업 왕복
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), vm = require('vm');
const S = __dirname, MP = S + '/mp/node_modules/@mediapipe/tasks-vision', OUT = S + '/shots5';
const SRV_URL = 'https://script.google.com/macros/s/TESTDEPLOYID_abc123/exec';
const errors = [], log = (...a) => console.log(...a);
// --- 가짜 Apps Script: gas/Code.gs를 그대로 실행, Gemini만 가짜 ---
const cells = {}, gemCalls = [];
const range = (r, c, nr, nc) => ({ setValues(v){ v.forEach((row, i) => row.forEach((x, j) => { cells[(r + i) + ',' + (c + j)] = x; })); }, getValues(){ const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cells[(r + i) + ',' + (c + j)] ?? ''); o.push(row); } return o; }, getValue(){ return cells[r + ',' + c] ?? ''; }, clearContent(){ Object.keys(cells).forEach(k => delete cells[k]); }, setNumberFormat(){} });
const sh = { getRange(a, b, c, d){ if (typeof a === 'string') { if (a === 'A:B') return range(1, 1, 0, 0); return range(+a.slice(1), a.charCodeAt(0) - 64, 1, 1); } return range(a, b, c, d); } };
const G = { PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ GEMINI_API_KEY: 'fake', APP_TOKEN: 'pw1234' })[k] ?? null }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ text: t }) }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sh, insertSheet: () => sh }), flush(){} },
  LockService: { getScriptLock: () => ({ waitLock(){}, releaseLock(){} }) },
  UrlFetchApp: { fetch(url, o){ const b = JSON.parse(o.payload), t = b.contents[0].parts[0].text; gemCalls.push({ url, n: b.contents[0].parts.length, kb: Math.round(o.payload.length / 1024) });
    const ans = /결과 화면/.test(t) ? { ball: { speed: 46.3, launch: 16.8, hla: -0.7, backSpin: 5897, sideSpin: 360, carry: 123, total: 134, offline: 3.5, apex: 18.6 } }
      : { symptom: 'slice', cause: ['사이드스핀 R360으로 공이 오른쪽으로 휨', '임팩트 때 골반이 덜 열림', '팔로만 내려와 페이스가 열림'], key: '오른발 차고 왼쪽 벽', drill: '스플릿 그립 드릴', confidence: 0.7 };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ans) }] } }] }) }; } } };
vm.createContext(G); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas', 'Code.gs'), 'utf8'), G);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => { const u = new URL(r.request().url()).pathname; const f = u.includes('/wasm/') ? MP + '/wasm/' + path.basename(u) : MP + '/' + path.basename(u); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }); });
  await ctx.route('https://storage.googleapis.com/mediapipe-models/**', r => r.fulfill({ body: fs.readFileSync(S + '/mp/pose_full.task'), contentType: 'application/octet-stream' }));
  await ctx.route('https://cdn.jsdelivr.net/gh/**', r => r.abort());
  let srvHits = 0;
  await ctx.route('https://script.google.com/**', async r => { srvHits++; const req = r.request(); const ct = req.headers()['content-type'];
    if (req.method() !== 'POST' || !/^text\/plain/.test(ct)) return r.fulfill({ status: 400, body: 'bad ' + ct });
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: G.doPost({ postData: { contents: req.postData() } }).text }); });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/XNNPACK|TensorFlow Lite/.test(m.text())) errors.push(m.text()); });
  p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  const recs = () => p.evaluate(() => JSON.parse(localStorage.getItem('swn_analyses_v1')).items);
  const waitDone = n => p.waitForFunction(n => JSON.parse(localStorage.getItem('swn_analyses_v1') || '{"items":[]}').items.filter(x => x.status === 'done' && !x.del).length >= n, n, { timeout: 300000, polling: 500 });

  // ① 설정: 서버 주소·비밀번호 → 연결 확인
  await p.click('#tabbar [data-tab="st"]'); await p.fill('#st-srv-url', 'http://evil.example/exec'); await p.click('#st-srv-save'); await p.waitForTimeout(300);
  log('엉뚱한 주소 거절:', !(await p.evaluate(() => JSON.parse(localStorage.getItem('swn_server_v1') || '{}').url)));
  await p.fill('#st-srv-url', SRV_URL); await p.fill('#st-srv-token', 'wrong'); await p.click('#st-srv-save'); await p.click('#st-srv-test'); await p.waitForTimeout(800);
  log('비밀번호 틀림 →', await p.textContent('#st-srv-msg'));
  await p.fill('#st-srv-token', 'pw1234'); await p.click('#st-srv-test'); await p.waitForTimeout(800);
  log('연결 확인 →', await p.textContent('#st-srv-msg'));
  await p.locator('#st-srv-url').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/01-settings-server-412-dark.png' });
  log('내보내기 JSON에 비밀번호 없음:', !(await p.evaluate(() => JSON.stringify({ cfg: CFG, a: AN, k: KY }).includes('pw1234'))));

  // ② GDR 두 영상(이름에 시각 없음) 불러오기 → 짝 자동 체크, 출처 GDR
  await p.click('#tabbar [data-tab="an"]');
  const files = [['gdr_a.mp4', 'g1.mp4'], ['gdr_b.mp4', 'g2.mp4']].map(([name, f]) => ({ name, mimeType: 'video/mp4', buffer: fs.readFileSync(S + '/' + f) }));
  await p.setInputFiles('#vid-file', files); await p.waitForSelector('#imp-ok');
  await p.selectOption('#imp-src', 'GDR'); await p.waitForTimeout(200);
  log('짝 체크:', await p.isChecked('#imp-pair'), '각도:', JSON.stringify(await p.$$eval('[data-impview]', e => e.map(x => x.value))), '|', await p.textContent('#imp-src-hint'));
  await p.screenshot({ path: OUT + '/02-import-gdr-412-dark.png' });
  await p.selectOption('[data-impview="0"]', 'FO'); await p.selectOption('[data-impview="1"]', 'DTL'); // g1 = 정면, g2 = 뒤쪽
  const t0 = Date.now(); await p.click('#imp-ok'); await waitDone(1); const sec1 = (Date.now() - t0) / 1000; await p.waitForTimeout(800);
  let R = await recs(); const A = R.find(x => x.name === 'gdr_a.mp4');
  log('GDR 1 (정면) 단계', JSON.stringify(A.phases), 'fps', A.fps, `분석 ${sec1.toFixed(0)}초`, '| 기준 톱≈208 임팩트 241 피니시≈297');
  log('짝 묶임(stamp 같음):', R[0].stamp && R[0].stamp === R[1].stamp, R[0].stamp);
  const nDet = await p.evaluate(() => Det.poses.filter(Boolean).length); log('인식한 프레임 수', nDet, '/', A.nFrames);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: OUT + '/03-gdr-detail-412-dark.png' });
  await p.click('#an-pair'); await waitDone(2); await p.waitForTimeout(800);
  R = await recs(); const B = R.find(x => x.name === 'gdr_b.mp4'); log('GDR 2 (뒤쪽) 단계', JSON.stringify(B.phases), '| 기준 톱≈208 임팩트 242 피니시≈320');

  // ③ 볼 스크린샷(GDR) → 숫자 읽기
  await p.setInputFiles('#ball-file', S + '/in/gdr_ball.jpg'); await p.waitForTimeout(500);
  await p.click('#ball-read-btn'); await p.waitForFunction(() => /채웠어요|실패/.test(document.getElementById('ball-read-hint').textContent), null, { timeout: 20000 });
  log('숫자 읽기 →', await p.textContent('#ball-read-hint'), JSON.stringify((await recs()).find(x => x.name === 'gdr_b.mp4').ball));
  await p.locator('#card-ball').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/04-ball-read-412-dark.png' });

  // ④ AI 코칭(진짜 서버 경로)
  log('AI 칩', await p.textContent('#ai-state-chip'), '| 어긋난 응답 시험 버튼 숨김', await p.isHidden('#ai-run-bad'));
  await p.click('#ai-run'); await p.waitForFunction(() => Det.rec.ai && !Det.rec.ai.mock, null, { timeout: 20000 }).catch(() => {});
  const ai = await p.evaluate(() => Det.rec.ai); log('AI 결과', JSON.stringify(ai && { mock: ai.mock, model: ai.model, symptom: ai.res.symptom, key: ai.res.key, kb: ai.sentKB }), '| Gemini 호출', JSON.stringify(gemCalls));
  await p.locator('#card-ai').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/05-ai-real-412-dark.png' });

  // ⑤ 시트 백업 → 기록 지우고 → 불러와 합치기
  await p.click('#tabbar [data-tab="st"]'); await p.click('#st-sync-up'); await p.waitForFunction(() => /백업함|실패/.test(document.getElementById('st-srv-msg').textContent), null, { timeout: 20000 });
  log('백업 →', await p.textContent('#st-srv-msg'), '| 시트 칸', Object.keys(cells).length);
  await p.evaluate(() => { localStorage.setItem('swn_analyses_v1', JSON.stringify({ items: [], del: {} })); AN = { items: [], del: {} }; });
  await p.click('#st-sync-down'); await p.waitForFunction(() => /합쳤어요|실패/.test(document.getElementById('st-srv-msg').textContent), null, { timeout: 20000 });
  log('불러오기 →', await p.textContent('#st-srv-msg'), '| 영상 표시 유지(hasVideo)', JSON.stringify((await recs()).map(x => x.hasVideo)));
  log('시트에 비밀번호·키 없음:', !JSON.stringify(cells).includes('pw1234') && !JSON.stringify(cells).includes('fake'));

  // ⑥ 360 / 412 화면 넘침
  for (const w of [360, 412]) { await p.setViewportSize({ width: w, height: 860 });
    for (const t of ['an', 'dr', 'ky', 'st']) { await p.click(`#tabbar [data-tab="${t}"]`); await p.waitForTimeout(250); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errors.push(`${w}px ${t} 가로 넘침 ${o}`); } }
  await p.setViewportSize({ width: 360, height: 860 }); await p.click('#tabbar [data-tab="st"]'); await p.locator('#st-srv-url').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/06-settings-360-dark.png' });
  await p.click('#tabbar [data-tab="an"]'); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: OUT + '/07-list-360-dark.png' });
  log('서버 요청 수', srvHits, '| 콘솔 오류', errors.length ? errors : '없음');
  await b.close();
})().catch(e => { console.error('E2E 실패', e); process.exit(1); });
