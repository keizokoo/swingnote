// 2026-12-22 점검 수정 e2e: 고치기 전 코드에서는 ❌, 고친 코드에서는 ✅
// 실행: node test/e2e_fix1222.playwright.js [앱 폴더(기본: 저장소 맨 위)] [스크린샷 폴더(선택)]
//  - 필요: playwright(chromium), ffmpeg(환경변수 FFMPEG 또는 PATH). 영상은 시험이 직접 만들고, 자세 인식·서버는 가짜.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..')), SHOTS = process.argv[3];
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'series.json'), 'utf8');
const SRV_URL = 'https://script.google.com/macros/s/TESTDEPLOYID_abc123/exec';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'swn-')); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const VIDEO = path.join(TMP, 'QED_20251022120747324_06819.mp4'), VIDEO2 = path.join(TMP, 'gdr_a.mp4');
execFileSync(process.env.FFMPEG || 'ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=360x404:rate=30:duration=5', '-c:v', 'libvpx', '-b:v', '300k', '-g', '10', '-f', 'webm', VIDEO]);
fs.copyFileSync(VIDEO, VIDEO2);
const FAKE_MP = `
const cum = {}; function cumOf(k){ if (cum[k]) return cum[k]; const s = window.__FX[k], c = [0]; for (let i = 1; i < s.en.length; i++) c.push(c[i - 1] + (s.en[i] || 0)); return (cum[k] = c); }
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const PoseLandmarker = { createFromOptions: async () => ({ detect(){
  if (window.__SLOW) { const t = performance.now(); while (performance.now() - t < window.__SLOW); }
  const s = window.__FX.qedB, v = document.getElementById('vid'), i = Math.max(0, Math.min(s.wy.length - 1, Math.floor(v.currentTime * s.fps)));
  const cc = (cumOf('qedB')[i] || 0) % 0.16, dx = (cc < 0.08 ? cc : 0.16 - cc) - 0.04, wy = s.wy[i] == null ? 0.6 : s.wy[i];
  const base = { 0: [0.5, 0.2], 11: [0.56, 0.3], 12: [0.44, 0.3], 13: [0.6, 0.42], 14: [0.4, 0.42], 15: [0.53, wy], 16: [0.49, wy], 23: [0.54, 0.56], 24: [0.46, 0.56], 25: [0.55, 0.72], 26: [0.45, 0.72], 27: [0.55, 0.9], 28: [0.45, 0.9] };
  const lm = []; for (let j = 0; j < 33; j++) { const b = base[j] || [0.5, 0.5]; lm.push({ x: b[0] + dx, y: b[1], z: 0, visibility: 0.99 }); }
  return { landmarks: [lm], worldLandmarks: [lm.map(p => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0 }))] };
} }) };`;
let STALL = 0; // 화면(index.html) 응답 지연(ms)
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'), f = path.join(ROOT, name);
  const send = () => { if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); };
  if (STALL && name === '/index.html') setTimeout(send, STALL); else send();
});
let pass = 0, fail = 0; const errors = [];
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? '✅ ' : '❌ ') + name + (cond ? '' : ' — ' + JSON.stringify(extra))); };
const sec = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('❌ ' + name + ' — 실행 실패: ' + String(e.message).split('\n')[0]); } };

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL_ = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  // 가짜 서버: 받은 요청을 calls에 적음
  async function open({ w = 412, scheme = 'dark', sw = false, tz = 'Asia/Seoul', srvFail = false, fontDelay = 0, clock, seed, wait = 'load' } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 860 }, colorScheme: scheme, timezoneId: tz, serviceWorkers: sw ? 'allow' : 'block', deviceScaleFactor: 1 });
    const calls = [];
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async r => { if (fontDelay) await new Promise(z => setTimeout(z, fontDelay)); r.fulfill({ body: '', contentType: 'text/css', headers: { 'Access-Control-Allow-Origin': '*' } }).catch(() => {}); });
    await ctx.route('https://script.google.com/**', r => { const q = JSON.parse(r.request().postData() || '{}'); calls.push(q);
      const ans = srvFail ? { ok: false, error: '시험용 서버 오류' } : q.action === 'syncDown' ? { ok: true, data: null } : q.action === 'syncUp' ? { ok: true, chars: 100, chunks: 1 } : { ok: true };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(ans) }); });
    await ctx.addInitScript(([fx, seed, url]) => {
      window.__FX = JSON.parse(fx);
      const live = new Set(), mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = b => { const u = mk(b); if (b && /^image/.test(b.type)) live.add(u); return u; }; URL.revokeObjectURL = u => { live.delete(u); rv(u); };
      window.__liveImg = () => live.size;
      if (seed && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear();
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v)); }
    }, [FX, seed || null, SRV_URL]);
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
    p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('dialog', d => d.accept());
    if (clock) await p.clock.setFixedTime(new Date(clock));
    await p.goto(URL_, { waitUntil: wait }); if (wait === 'load') await p.waitForTimeout(500);
    return { ctx, p, calls };
  }
  const rec = (id, o) => Object.assign({ id, name: id + '.mp4', source: 'QED', club: '7I', view: 'FO', stamp: '', date: '2026-12-10', time: '10:00', fps: 30, w: 640, h: 720, nFrames: 150, size: 1, status: 'done', hasVideo: false, best: false, ball: {}, ai: null, metrics: {}, conf: 1, issues: [], phases: { address: 10, top: 60, p5: 70, p6: 75, impact: 80, finish: 110 }, u: '2026-12-10T01:00:00Z' }, o, { auto: o.auto || Object.assign({}, o.phases || { address: 10, top: 60, p5: 70, p6: 75, impact: 80, finish: 110 }) });
  // P6 각 deg(샤프트 수평)로 찍은 2탭
  const tap6 = deg => { const g = [0.5, 0.6], head = [0.3, 0.6], a = Math.PI - deg * Math.PI / 180, sh = [0.5 + 150 * Math.cos(a) / 640, 0.6 - 150 * Math.sin(a) / 720]; return { deg, grip: g, head, sh, f: 75 }; };
  const AN = items => ({ swn_analyses_v1: { items, del: {} } });
  const SRV = { swn_server_v1: { url: SRV_URL, token: '' } };

  await sec('1) 분석 중 잠금', async () => {
    const { ctx, p } = await open({ seed: AN([rec('other', {})]) });
    await p.evaluate(() => { window.__SLOW = 40; });
    await p.setInputFiles('#vid-file', [VIDEO2]); await p.click('#imp-ok');
    await p.waitForFunction(() => AnBusy, null, { timeout: 30000 });
    const id = await p.evaluate(() => AnBusy);
    await p.evaluate(() => openDetail('other'));
    ok('1) 추출 중 다른 기록 열기 → 막힘', await p.evaluate(id => Det.rec.id === id, id), await p.evaluate(() => Det.rec.id));
    await p.evaluate(() => deleteRec('other'));
    ok('1) 추출 중 기록 삭제 → 중단', await p.evaluate(() => anLive().some(r => r.id === 'other')));
    await p.evaluate(() => gdOpen(gdFresh()));
    ok('1) 추출 중 가이드 시작 → 중단', await p.evaluate(() => $('gd').hidden));
    await p.evaluate(() => { closeSheet(); onFilesChosen([new File(['x'], 'z.mp4', { type: 'video/mp4' })]); });
    ok('1) 추출 중 불러오기 → 중단', await p.evaluate(() => !$('sheet').classList.contains('on')));
    ok('8) 이름에 시각 없는 영상은 찍힌 시각을 채움', /^\d\d:\d\d$/.test(await p.evaluate(id => getRec(id).time, id)), await p.evaluate(id => getRec(id).time, id));
    await p.evaluate(() => { window.__SLOW = 0; });
    await p.waitForFunction(id => getRec(id).status === 'done' && !AnBusy, id, { timeout: 60000 });
    await ctx.close();
  });

  for (const [w, scheme] of [[360, 'dark'], [412, 'light']]) await sec(`2) 가이드 P6 2탭(${w} ${scheme})`, async () => {
    const { ctx, p } = await open({ w, scheme });
    if (scheme === 'light') { await p.evaluate(() => { localStorage.setItem('swn_theme_v1', 'light'); applyTheme(); }); }
    await p.click('#gd-go'); await p.setInputFiles('#gd-file', [VIDEO]); await p.waitForSelector('#gd-c-club');
    if (await p.evaluate(() => gdRecs('first')[0].view !== 'FO')) await p.click('[data-gdv]');
    await p.click('#gd-main');
    await p.waitForFunction(() => ['conf', 'ok'].includes(GD.sub) && GD.step === 2, null, { timeout: 90000, polling: 200 });
    await p.evaluate(() => { GD.confQ = []; GD.sub = 'ok'; gdRender(); }); await p.waitForSelector('.gd-ph6'); await p.click('#gd-main');
    await p.waitForSelector('#gd-stg #stage-cv'); await p.waitForTimeout(700);
    const tap = async (nx, ny) => { await p.locator('#stage-cv').scrollIntoViewIfNeeded(); const bb = await p.locator('#stage-cv').boundingBox(); await p.mouse.click(bb.x + nx * bb.width, bb.y + ny * bb.height); await p.waitForTimeout(450); };
    await tap(0.5, 0.45); await tap(0.7, 0.3);
    await p.waitForFunction(() => GD.tapPhase === 'p6' && !GD.tapWait, null, { timeout: 8000 }); await p.waitForTimeout(500);
    const hasBtn = await p.locator('#gd-fr').isVisible().catch(() => false);
    ok(`2) P6 차례에 ◀▶ 와 안내(${w})`, hasBtn && /나란한/.test(await p.textContent('#gd-body')));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/p6-move_${w}_${scheme}.png` });
    const before = await p.evaluate(() => Det.frame);
    await p.click('#gd-fr'); await p.click('#gd-fr'); await p.waitForTimeout(500);
    const moved = await p.evaluate(() => Det.frame);
    await tap(0.5, 0.55); await tap(0.55, 0.85); // 샤프트가 거의 세로(수평 아님, 헤드 아래)
    await p.waitForSelector('#gd-re3', { timeout: 10000 }); await p.waitForTimeout(400);
    ok(`2) 옮긴 장면이 P6로 저장됨(${w})`, await p.evaluate(m => gdFO('first').phases.p6 === m && gdFO('first').metrics.tap_p6.f === m, moved), { before, moved, p6: await p.evaluate(() => gdFO('first').phases.p6) });
    ok(`2) 수평이 아니면 방향 안내 + 큰 [다시 재기](${w})`, /앞 장면/.test(await p.textContent('#gd-body .ai-box')) && /다시 재기/.test(await p.textContent('#gd-main')));
    ok(`2) 수평 아닌 장면은 P6 확인으로 안 침(${w})`, await p.evaluate(() => !p6Ok(gdFO('first'))));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/p6-off_${w}_${scheme}.png` });
    await p.click('#gd-main'); await p.waitForSelector('#gd-stg #stage-cv'); await p.waitForTimeout(800);
    await tap(0.5, 0.6); await tap(0.2, 0.6);
    await p.waitForSelector('#gd-re3', { timeout: 10000 });
    ok(`2) 수평으로 다시 재면 [다음](${w})`, (await p.textContent('#gd-main')).trim() === '다음' && await p.evaluate(() => p6DegOk(gdFO('first'))));
    // ⑦에서도 같은 점검 화면
    await p.evaluate(() => { const r = gdFO('first'); r.metrics.tap_p6 = { deg: 140, grip: [0.5, 0.55], head: [0.52, 0.85], sh: [0.56, 0.3], f: r.phases.p6 }; GD.last = { ids: GD.first.ids.slice(), times: [] }; GD.step = 7; GD.sub = 'tap'; gdRender(); });
    await p.waitForTimeout(500);
    ok(`2) ⑦에서도 다시 재기 안내(${w})`, /다시 재기/.test(await p.textContent('#gd-foot')));
    await ctx.close();
  });

  await sec('3) AI에 보내는 값', async () => {
    const { ctx, p } = await open({ seed: AN([rec('a', { metrics: { tap_p6: tap6(145), castLoss: 40, p6Hand: 0.65, impHand: -0.04, castV: 1 } })]) });
    const m = await p.evaluate(async () => (await buildPayload(getRec('a'))).metrics), j = JSON.stringify(m);
    ok('3) castLoss는 안 보냄', !j.includes('castLoss'), m);
    ok('3) P6 각(145°)과 진단 원인·상태·목표', !!(m.cast && m.cast.항목.p6Deg && m.cast.항목.p6Deg.값 === 145 && m.cast.원인 && m.cast.항목.p6Deg.목표), m);
    ok('3) P6 손 0.65 그대로 + 뜻·단위', !!(m.cast && m.cast.항목.p6Hand.값 === 0.65 && m.cast.항목.p6Hand.뜻 && m.cast.항목.p6Hand.단위), m);
    await ctx.close();
  });

  await sec('4·5) 진단', async () => {
    const { ctx, p } = await open({ seed: Object.assign(AN([rec('a', {}), rec('b', {})]), SRV, { swn_cfg_v1: { lastSync: '2099-01-01T00:00:00Z' } }) });
    const d5 = await p.evaluate(() => { GD = gdFresh(); const r = getRec('a'); r.ball = { sideSpin: -900 }; const d = gdDiag(r); return { pick: d.pick && d.pick.id, why: d.pick && d.pick.why, names: d.L.map(x => x.n + ':' + x.c) }; });
    ok('5) 왼쪽 옆스핀 −900 → 오늘의 한 가지 이유로 잡힘', !!d5.pick && /왼쪽/.test(d5.why), d5);
    ok('5) 신호등 이름 = 방향(옆스핀) 🔴', d5.names.includes('방향(옆스핀):r'), d5);
    const d4 = await p.evaluate(() => { const r = getRec('b'); r.ai = { at: nowIso(), mock: false, res: { symptom: 'slice', cause: ['x', '', ''], key: '팔꿈치', drill: '', confidence: 0.5 } }; const d = gdDiag(r); return { pick: d.pick && d.pick.id, ai: d.ai, ref: d.aiRef }; });
    ok('4) 측정 근거 약하면 AI 증상을 오늘의 한 가지로 안 씀(참고 한 줄)', !d4.pick && d4.ai === 'weak' && /슬라이스/.test(d4.ref || ''), d4);
    ok('4) normAi가 none을 받음', await p.evaluate(() => normAi({ symptom: 'none' }).symptom === 'none'));
    await p.evaluate(() => { $('gd').hidden = false; GD.first = { ids: ['a'] }; GD.step = 5; GD.sub = 'ok'; getRec('a').ai = { at: nowIso(), mock: false, res: { symptom: 'none', cause: ['', '', ''], key: '', drill: '', confidence: 0.4 } }; gdRender(); });
    await p.waitForSelector('.gd-lights');
    ok('5) 전용 드릴 없음 표시 + [마지막 확인으로]', /전용 드릴은 아직 없어요/.test(await p.textContent('.gd-one')) && /마지막 확인/.test(await p.textContent('#gd-main')), await p.textContent('.gd-one'));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/diag-left_412.png` });
    await ctx.close();
  });

  await sec('6) 베스트 후보', async () => {
    const m = deg => ({ tap_p6: tap6(deg), tap_top: { deg: 90, grip: [0.5, 0.3], head: [0.7, 0.3], sh: [0.5, 0.5], f: 60 }, castLoss: deg - 90, headDxCm: 1, headDyCm: 0, headVis: 1, castV: 1 });
    const { ctx, p } = await open({ seed: AN([rec('s150', { date: '2026-12-12', metrics: m(150) }), rec('s106', { date: '2026-12-11', metrics: m(106) }), rec('s130', { date: '2026-12-10', metrics: m(130) })]) });
    const got = await p.evaluate(() => (bestCand('7I') || {}).r.id);
    ok('6) P6 106°를 150°보다 먼저 추천', got === 's106', got);
    ok('6) 추천 이유가 P6 각', /P6 팔–샤프트 각 106°/.test(await p.textContent('#an-cand')), await p.textContent('#an-cand'));
    await ctx.close();
  });

  await sec('7) 날짜', async () => {
    const { ctx, p } = await open({ clock: '2026-12-21T23:05:00Z', seed: Object.assign(SRV, { swn_cfg_v1: { lastSync: '2026-12-21T23:05:00Z' } }) });
    await p.click('#tabbar [data-tab="dr"]'); await p.click('#dr-body [data-chk="0"]');
    const keys = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('swn_drillchk_v1'))));
    ok('7) 오전 8시(한국)의 드릴 체크는 오늘(12-22)', keys.join() === '2026-12-22', keys);
    await p.click('#tabbar [data-tab="st"]'); await p.waitForTimeout(300);
    ok('7) 마지막 백업 시각 = 08:05', /2026-12-22 08:05/.test(await p.textContent('#st-srv-msg')), await p.textContent('#st-srv-msg'));
    await ctx.close();
  });

  await sec('8) 지난번 대비', async () => {
    const { ctx, p } = await open({ seed: AN([rec('now', { date: '2026-12-12' }), rec('dtl', { view: 'DTL', date: '2026-12-11' }), rec('fo', { date: '2026-12-10' })]) });
    await p.evaluate(() => openDetail('now')); await p.waitForTimeout(400);
    ok('8) 정면 영상은 지난 정면과 비교', /2026-12-10/.test(await p.textContent('#m-cmp-label')), await p.textContent('#m-cmp-label'));
    await ctx.close();
  });

  await sec('9) 글꼴 지연', async () => {
    const t0 = Date.now(); const { ctx, p } = await open({ fontDelay: 12000, wait: 'commit' });
    await p.waitForSelector('#an-list .empty', { timeout: 30000 });
    ok('9) 글꼴 서버가 12초 늦어도 앱이 바로 열림', Date.now() - t0 < 7000, (Date.now() - t0) + 'ms');
    await ctx.close();
  });
  await sec('9) 화면 응답 지연', async () => {
    const { ctx, p } = await open({ sw: true });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(800);
    STALL = 12000; const t0 = Date.now();
    try { await p.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }); ok('9) 화면 응답이 12초 늦으면 3초 뒤 저장본', Date.now() - t0 < 7000, (Date.now() - t0) + 'ms'); } finally { STALL = 0; }
    await ctx.close();
  });

  await sec('10) 합친 뒤 고친 값', async () => {
    const { ctx, p } = await open({ seed: AN([rec('a', {})]) });
    await p.evaluate(() => openDetail('a')); await p.waitForTimeout(400);
    await p.evaluate(async () => { const n = Object.assign(JSON.parse(JSON.stringify(getRec('a'))), { u: '2027-01-01T00:00:00Z' }); await importJson(new File([JSON.stringify({ app: 'swingnote', analyses: { items: [n], del: {} } })], 'b.json')); });
    await p.evaluate(() => { $('ball-carry').value = '123'; onBallInput(); });
    const v = await p.evaluate(() => (JSON.parse(localStorage.getItem('swn_analyses_v1')).items[0].ball || {}).carry);
    ok('10) 합친 뒤 그 화면에서 고친 값이 저장됨', v === 123, v);
    await p.evaluate(async () => { await importJson(new File([JSON.stringify({ app: 'swingnote', analyses: { items: [], del: { a: '2027-02-01T00:00:00Z' } } })], 'c.json')); });
    ok('10) 지워진 기록이 열려 있으면 목록으로', await p.evaluate(() => !Det.rec && anView === 'list'));
    await ctx.close();
  });

  await sec('11) 주소 해제', async () => {
    const { ctx, p } = await open({ seed: AN([rec('a', {}), rec('b', {}), rec('c', {})]) });
    await p.evaluate(async () => { const cv = document.createElement('canvas'); const b = await new Promise(r => cv.toBlob(r, 'image/jpeg')); for (const id of ['a', 'b', 'c']) await IDB.put('imgs', id + ':top', b); for (let i = 0; i < 10; i++) await renderAnalyze(); });
    const n = await p.evaluate(() => __liveImg());
    ok('11) 목록을 10번 그려도 썸네일 주소는 3개', n <= 3, n);
    await ctx.close();
  });

  await sec('12) 자동 백업', async () => {
    const seed = Object.assign(AN([rec('a', { u: '2026-12-20T00:00:00Z' })]), SRV, { swn_cfg_v1: { lastSync: '2026-12-01T00:00:00Z' } });
    let c = await open({ seed }); await c.p.waitForTimeout(900);
    const ups = c => c.calls.filter(x => x.action === 'syncUp').length;
    ok('12) 앱을 열면(24시간 지남 + 바뀜) 한 번 백업', ups(c) === 1, ups(c));
    await c.p.reload(); await c.p.waitForTimeout(900);
    ok('12) 방금 백업했으면 다시 안 함', ups(c) === 1, ups(c));
    await c.p.evaluate(() => { GD = gdFresh(); GD.step = 7; $('gd').hidden = false; gdFinish(); }); await c.p.waitForTimeout(900);
    ok('12) 가이드를 끝내면 백업', ups(c) === 2, ups(c));
    await c.ctx.close();
    c = await open({ seed, srvFail: true }); await c.p.waitForTimeout(900);
    const line = await c.p.textContent('#bk-fail').catch(() => null);
    ok('12) 실패하면 첫 화면에 한 줄', !!line && /자동 백업 실패/.test(line) && await c.p.isVisible('#bk-fail'), line);
    await c.p.click('#tabbar [data-tab="st"]'); await c.p.waitForTimeout(300);
    ok('12) 설정에도 한 줄', await c.p.isVisible('#st-bk-fail').catch(() => false));
    await c.ctx.close();
  });

  // 폭 360·412 × 다크·라이트: 주요 화면을 열어 콘솔 오류·가로 넘침 확인
  for (const w of [360, 412]) for (const scheme of ['dark', 'light']) await sec(`화면 ${w} ${scheme}`, async () => {
    const { ctx, p } = await open({ w, scheme, seed: Object.assign(AN([rec('a', { metrics: { tap_p6: tap6(120), castV: 1 }, ball: { sideSpin: -900, carry: 120 } })]), { swn_theme_v1: scheme }) });
    await p.evaluate(s => { localStorage.setItem('swn_theme_v1', s); applyTheme(); }, scheme);
    const wide = [];
    const check = async n => { await p.waitForTimeout(350); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) wide.push(n); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}_${w}_${scheme}.png` }); };
    await check('list'); await p.click('.vcard'); await check('detail');
    for (const t of ['dr', 'ky', 'st']) { await p.click(`#tabbar [data-tab="${t}"]`); await check(t); }
    ok(`화면 ${w} ${scheme}: 가로 넘침 없음`, !wide.length, wide);
    await ctx.close();
  });

  await browser.close(); server.close(); fs.rmSync(TMP, { recursive: true, force: true });
  ok('콘솔 오류 없음', !errors.length, errors.slice(0, 6));
  console.log(`\n${pass}개 통과 / ${fail}개 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
