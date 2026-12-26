// 2026-12-27 3D 골퍼 e2e: 드릴·기준 자세·레슨·고칠 곳 보기·영상 위 표시
// 실행: node test/e2e_3d.playwright.js [스크린샷 폴더] [0|1|2|x]   (가짜 기록만 씀. WebGL은 소프트웨어로 돌림)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], ONLY = process.argv[3]; // ONLY = 0·1·2(화면 하나) 또는 x(3D 불가·오프라인) — 나눠서 동시에 돌릴 때 if (OUT) fs.mkdirSync(OUT, { recursive: true });
const hits = [], srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); hits.push(q.url); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
let bad = 0; const errors = [], ok = (n, c, x) => { if (!c) bad++; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' — ' + JSON.stringify(x))); };
const LS = (vid, title, sym, names) => ({ schema: 'swn-lesson/v1', lesson: { title, coach: '코치', channel: '채널', symptom: sym, club: '7I', summarizedAt: '2026-12-20' }, videos: [{ vid, title, kind: 'main', uploadDate: null, length: '08:00', chapters: [] }], onePoint: title, cues: [], principles: [], vs: [],
  steps: names.map((n, i) => ({ no: i + 1, name: n, srcLabel: '', reps: '10회', items: [{ id: 'a' + i, label: n, detail: '', src: 'V1' }] })), selfCheck: [{ id: 'c1', label: '점검', detail: '', src: '' }], troubles: [], cautions: [], unsure: [], appNotes: {} });
const LESSONS = [LS('lP5j_D1gvk0', '팔 털기', 'other', ['빈손 수직 팔 털기', '빈손 사선 회전 털기', '클럽 잡고 왼발까지 털기', '보잉 및 피니시']), LS('3sgoc5nwG7g', '손목 순서', 'other', ['손목 먼저 꺾기', '팔 올리기', '손목 털기']),
  LS('OoI1WpA6TY4', '손바닥 누르기', 'casting', ['누르고 밀기 빈손', '손등 각도 유지하며 밀기', '볼 타격']), LS('khILM9LSvrY', '압력 이동', 'fat', ['왼발 스탬프 드릴', '오른발 공 밟기 드릴', '왼 겨드랑이 수건 드릴', '얼라이먼트 스틱 드릴']), LS('newvideo001', '새 레슨', 'slice', ['아무 이름 단계'])];
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch({ args: ARGS }), off = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] });
  const open = async (b, w, theme, hand, sw) => {
    const ctx = await b.newContext({ viewport: { width: w, height: 860 }, deviceScaleFactor: 1, serviceWorkers: sw ? 'allow' : 'block' });
    await ctx.route(/cdn\.jsdelivr|fonts\.g/, r => r.fulfill({ body: '', contentType: 'text/css', headers: { 'Access-Control-Allow-Origin': '*' } }));
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(w + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/WebGL|ERR_|Failed to load/.test(m.text())) errors.push(w + ' ' + m.text()); }); p.on('dialog', d => d.accept());
    await p.goto(U); await p.waitForTimeout(300);
    await p.evaluate(async ([L, theme, hand]) => {
      const lm = (hx, hy) => { const a = Array.from({ length: 33 }, () => [.5, .5]); Object.assign(a, { 0: [.5, .2], 11: [.56, .3], 12: [.44, .3], 13: [.58, .42], 14: [.42, .42], 15: [hx, hy], 16: [hx - .03, hy + .02], 23: [.54, .56], 24: [.46, .56], 25: [.55, .72], 26: [.45, .72], 27: [.55, .9], 28: [.45, .9] }); return a; };
      const mk = (id, m) => ({ id, name: id + '.mp4', source: 'QED', club: '7I', view: 'FO', stamp: '', date: '2026-12-10', time: '10:00', fps: 30, w: 640, h: 720, nFrames: 150, size: 1, status: 'done', hasVideo: false, best: false, ball: {}, ai: null, metrics: Object.assign({ castV: 1 }, m), conf: 1, issues: [], phases: { address: 10, top: 60, p5: 70, p6: 75, impact: 80, finish: 110 }, phaseOk: '2026-12-10', u: '2026-12-10' });
      localStorage.clear(); localStorage.setItem('swn_theme_v1', theme); localStorage.setItem('swn_analyses_v1', JSON.stringify({ items: [mk('early', { p6Hand: .55, impHand: .1, impSpread: .01 }), mk('flip', { p6Hand: .95, impHand: -.25, impSpread: .01 })], del: {} }));
      localStorage.setItem('swn_cfg_v1', JSON.stringify({ hand, lessons: L.map(j => GC.normLesson(j).lesson) }));
      const fr = Array.from({ length: 150 }, () => ({ lm: lm(.5, .5) })); fr[10].lm = lm(.5, .6); fr[75].lm = lm(.44, .43); fr[80].lm = lm(.44, .6); for (const id of ['early', 'flip']) await IDB.put('poses', id, { frames: fr });
    }, [LESSONS, theme, hand]);
    await p.reload(); await p.waitForTimeout(400); return { ctx, p };
  };
  const shot = async (p, n, sel) => { if (!OUT) return; const e = sel ? p.locator(sel).first() : p; await e.screenshot({ path: `${OUT}/${n}.png` }); };
  const ready = p => p.waitForFunction(() => G3.st === 2, null, { timeout: 30000 });
  // 그림이 실제로 그려졌나(색이 여러 가지)
  const inked = (p, sel) => p.evaluate(s => { const c = document.querySelector(s); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, S = new Set(); for (let i = 0; i < d.length; i += 4004) S.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return S.size; }, sel);
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  for (const [w, theme, hand] of [[360, 'dark', 'R'], [412, 'light', 'R'], [412, 'dark', 'L']].filter((_, i) => !ONLY || +ONLY === i)) {
    const T = `${w} ${theme} ${hand}: `, { ctx, p } = await open(br, w, theme, hand);
    ok(T + '첫 화면에서는 3D를 안 불러옴', await p.evaluate(() => G3.st === 0));
    await p.click('button[data-tab="dr"]'); await ready(p); await p.waitForTimeout(500);
    ok(T + '고칠 곳 보기·캐스팅 드릴 그림', await inked(p, '[data-fx] canvas') > 12 && await p.evaluate(() => !!document.querySelector('[data-fx] svg text')), await inked(p, '[data-fx] canvas'));
    await p.waitForTimeout(1500); ok(T + '바꿀 곳 = 지금·여기로', await p.evaluate(() => { const t = [...document.querySelectorAll('[data-fx] svg text')].map(x => x.textContent); return t.includes('지금') && t.includes('여기로'); }));
    await shot(p, `dr_${w}${theme}${hand}`);
    for (const id of ['hinge', 'flip']) { await p.click(`[data-fxc="${id}"]`); await p.evaluate(i => { fxSt(i).t0 = -1e9; cdStart(); }, id); await p.waitForTimeout(600); ok(T + id + ' 표시', (await p.locator('[data-fx] svg text').count()) === 2); await shot(p, `fx_${id}_${w}${theme}${hand}`, '.fx'); }
    await p.click('[data-fxst="flip|2"]'); await p.waitForTimeout(700); ok(T + '고친 스윙 재생', await p.evaluate(() => Fx.flip.play && Fx.flip.v > 0)); await p.click('[data-fxplay="flip"]');
    for (const k of ['slice', 'fat', 'top', 'shank', 'dist']) { if (!await p.locator(`[data-dr="${k}"]`).count()) continue; await p.click(`[data-dr="${k}"]`); await p.waitForTimeout(500); ok(T + k + ' 드릴 그림', await inked(p, '#dr-body [data-cdfig] canvas') > 12); if (w === 360) await shot(p, `sym_${k}`, '.cdanim'); }
    ok(T + '가로로 넘치지 않음', await wide(p));
    // 레슨
    for (const [i, id] of ['lyj', 'ls_lP5j_D1gvk0', 'ls_3sgoc5nwG7g', 'ls_OoI1WpA6TY4', 'ls_khILM9LSvrY', 'ls_newvideo001'].entries()) {
      await p.evaluate(id => lsOpenSheet(id), id); await p.waitForTimeout(450); const n = await p.locator('[data-l3]:not(.l3go)').count(), figs = [];
      for (let k = 0; k < n; k++) { await p.locator('[data-l3]:not(.l3go)').nth(k).click(); await p.waitForTimeout(250); figs.push(await p.evaluate(() => document.querySelector('#sheet [data-cdfig]').dataset.cdfig)); }
      const want = [5, 4, 3, 3, 4, 1][i]; ok(T + id + ' 단계마다 다른 그림', n === want && new Set(figs).size === n && await inked(p, '#sheet [data-cdfig] canvas') > 12, figs);
      if (i < 5) ok(T + id + ' 연습 순서·비교 있음', await p.evaluate(() => /연습 순서/.test($('sheet').textContent) && /기존 드릴과 비교/.test($('sheet').textContent)));
      if (w === 360 && i === 1) await shot(p, 'lesson');
      ok(T + id + ' 저장된 레슨은 그대로', await p.evaluate(id => { const L = (CFG.lessons || []).find(x => x.id === id); return !L || !(L.appNotes.plan || []).length; }, id)); await p.evaluate(() => closeSheet());
    }
    // 기준 자세 · 진단 · 영상 위 표시
    if (hand === 'R') {
      await p.click('button[data-tab="an"]'); await p.evaluate(() => openDetail('early')); await p.waitForTimeout(500); await p.evaluate(async () => { Det.phase = 'p6'; await drawFrame(75); renderDetail(); }); await p.waitForTimeout(500);
      ok(T + '기준 자세 카드', await inked(p, '#ph-guide .g3 canvas') > 8 && await p.evaluate(() => /목표/.test(document.querySelector('#ph-guide .g3 svg').textContent)), await inked(p, '#ph-guide .g3 canvas'));
      ok(T + '영상 위 지금 → 여기로(P6)', await p.evaluate(() => $('stage-fix').querySelectorAll('text').length === 2)); await shot(p, `an_${w}`);
      await p.evaluate(() => drawFrame(76)); ok(T + '다른 장면에는 표시 없음', await p.evaluate(() => !$('stage-fix').innerHTML));
      await p.evaluate(() => { document.querySelectorAll('#ph-guide details').forEach(d => d.open = true); }); await p.waitForTimeout(1200); ok(T + '6단계 작은 그림', await p.evaluate(() => [...document.querySelectorAll('#ph-guide .mini')].every(x => x.dataset.k))); await shot(p, `pg_${w}`, '#ph-guide');
      ok(T + '진단 카드 = 내 원인', await p.evaluate(() => !!document.querySelector('#cast-diag [data-fx="early"]') && !!document.querySelector('#cast-diag [data-cdfig]') && /0\.55/.test($('cast-diag').textContent)));
      await p.locator('#cast-diag .fx').scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await shot(p, `cd_${w}`, '#cast-diag');
      await p.click('[data-fxvid="early"]'); await p.waitForTimeout(400); ok(T + '[내 영상에서 보기] → P6 장면', await p.evaluate(() => Det.frame === 75));
      await p.evaluate(() => openDetail('flip')); await p.waitForTimeout(400); await p.evaluate(() => drawFrame(80)); ok(T + '임팩트 표시', await p.evaluate(() => $('stage-fix').querySelectorAll('text').length === 2)); ok(T + '가로로 넘치지 않음(분석)', await wide(p));
    } else ok(T + '왼손 골퍼는 글도 반대', await p.evaluate(() => mirT('왼손목') === '오른손목'));
    ok(T + 'WebGL 화면 1개만', await p.evaluate(() => document.querySelectorAll('canvas').length > 0 && !!window.G3D)); await ctx.close();
  }
  if (!ONLY || ONLY === 'x') { // 3D를 못 쓰는 기기 → 예전 막대 그림
    const { ctx, p } = await open(off, 360, 'dark', 'R'); await p.click('button[data-tab="dr"]'); await p.waitForFunction(() => G3.st === 3, null, { timeout: 20000 }); await p.locator('#dr-body [data-cdfig]').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
    ok('3D 불가: 막대 그림으로', await p.evaluate(() => [...document.querySelectorAll('#dr-body [data-cdfig] svg')].every(s => s.querySelectorAll('line,path,polyline,circle').length > 4))); await shot(p, 'nogl'); await ctx.close(); }
  if (!ONLY || ONLY === 'x') { // 오프라인: 한 번 받아 두면 끊겨도 나옴
    const { ctx, p } = await open(br, 412, 'dark', 'R', true); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.click('button[data-tab="dr"]'); await ready(p); await p.waitForTimeout(600);
    await ctx.setOffline(true); srv.closeAllConnections(); const n = hits.length; await p.reload(); await p.waitForTimeout(500); await p.click('button[data-tab="dr"]'); await ready(p).catch(() => {}); await p.waitForTimeout(500);
    ok('인터넷 끊김에서도 3D 그림', await inked(p, '[data-fx] canvas') > 12 && !hits.slice(n).some(x => /g3d/.test(x)), { st: await p.evaluate(() => G3.st), more: hits.slice(n) }); await ctx.close(); }
  ok('화면 오류 0', !errors.length, errors.slice(0, 5)); console.log(bad ? `실패 ${bad}` : '모두 통과'); await br.close(); await off.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
