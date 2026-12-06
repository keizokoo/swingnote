// 골프드릴 시연본 e2e: 샘플 영상 불러오기 → 자동 추출 → 2탭 → 볼 데이터 → AI(가짜) → 베스트 비교 → 메모 → 드릴 → 설정
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const S = __dirname, MP = S + '/mp/node_modules/@mediapipe/tasks-vision', OUT = S + '/shots4', IN = S + '/in';
const EXPECT = { top: 70, p5: 76, p6: 77, impact: 79, finish: 110 }; // 정희님이 확인한 값(P5~P6 ≈ f76~77)
const errors = [], log = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch();
  async function ctxFor(w, scheme){
    const ctx = await b.newContext({ viewport: { width: w, height: 860 }, deviceScaleFactor: 2, colorScheme: scheme || 'dark' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => { const u = new URL(r.request().url()).pathname; const f = u.includes('/wasm/') ? MP + '/wasm/' + path.basename(u) : MP + '/' + path.basename(u); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }); });
    await ctx.route('https://storage.googleapis.com/mediapipe-models/**', r => { const f = r.request().url().includes('lite') ? S + '/mp/pose_lite.task' : S + '/mp/pose_full.task'; r.fulfill({ body: fs.readFileSync(f), contentType: 'application/octet-stream' }); });
    await ctx.route('https://cdn.jsdelivr.net/gh/**', r => r.abort());
    return ctx;
  }
  const ctx = await ctxFor(412); const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/XNNPACK|TensorFlow Lite/.test(m.text())) errors.push(m.text()); });
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/01-list-empty-412-dark.png' });

  const waitDone = async (n) => p.waitForFunction(n => { const a = JSON.parse(localStorage.getItem('swn_analyses_v1') || '{"items":[]}'); return a.items.filter(x => x.status === 'done' && !x.del).length >= n; }, n, { timeout: 180000, polling: 500 });
  const recs = () => p.evaluate(() => JSON.parse(localStorage.getItem('swn_analyses_v1')).items);

  // ① 샘플 A(뒤쪽)+B(정면) 함께 불러오기 → 짝 영상으로 묶이는지, A 자동 분석
  await p.setInputFiles('#vid-file', [IN + '/QED_20251022120747045_15753.mp4', IN + '/QED_20251022120747324_06819.mp4']);
  await p.waitForSelector('#imp-ok'); log('불러오기 각도 기본값', JSON.stringify(await p.$$eval('[data-impview]', els => els.map(e => e.value))));
  await p.screenshot({ path: OUT + '/02-import-sheet.png' });
  await p.click('#imp-ok'); await waitDone(1); await p.waitForTimeout(800);
  let A = (await recs()).find(x => x.name.includes('15753'));
  log('A 자동 추출', JSON.stringify(A.phases), 'conf', A.conf, 'notes', A.notes);
  const diff = Object.keys(EXPECT).map(k => ({ k, got: A.phases[k], exp: EXPECT[k], d: A.phases[k] - EXPECT[k] }));
  log('기준 대비', JSON.stringify(diff), '모두 ±2 안:', diff.every(x => Math.abs(x.d) <= 2));
  log('A 측정', JSON.stringify(A.metrics, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v));
  log('짝 버튼 보임', await p.isVisible('#an-pair'));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: OUT + '/03-detail-top-412-dark.png' });
  await p.locator('#card-tap').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/04a-tap-warn-DTL-412-dark.png' });

  // ② 프레임 이동(피니시 선택 → ▶ → ◀)
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('[data-ph="finish"]'); await p.click('[data-act="next"]'); await p.waitForTimeout(300);
  log('▶ 후 프레임', await p.evaluate(() => Det.frame), '(피니시+1)'); await p.click('[data-act="prev"]');

  // ③ 짝 정면(B) 열기 → 자동 분석 → 2탭(톱·P6)
  const tap = async (nx, ny) => { const bb = await p.locator('#stage-cv').boundingBox(); await p.mouse.click(bb.x + nx * bb.width, bb.y + ny * bb.height); await p.waitForTimeout(250); };
  await p.click('#an-pair'); await waitDone(2); await p.waitForTimeout(800);
  let B = (await recs()).find(x => x.name.includes('06819'));
  log('B(정면) 자동 추출', JSON.stringify(B.phases), 'conf', B.conf, B.notes);
  await p.click('#tap-top-btn'); await p.waitForTimeout(1200); await tap(0.539, 0.153); await tap(0.703, 0.146);
  await p.click('#tap-p6-btn'); await p.waitForTimeout(1200); await tap(0.273, 0.285); await tap(0.316, 0.118); log('P6 탭 뒤 상태', JSON.stringify(await p.evaluate(() => ({ tap: Det.tap, frame: Det.frame, p6: Det.rec.phases.p6, hasLm: !!(Det.poses && Det.poses[Det.frame] && Det.poses[Det.frame].lm), scrollY })))); if (process.env.STOP) process.exit(0);
  await p.waitForTimeout(300); await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: OUT + '/04-tap-p6-FO-412-dark.png' });
  await p.locator('#card-tap').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/04b-tap-card-FO-412-dark.png' });
  B = (await recs()).find(x => x.id === B.id); log('2탭(정면) 톱', B.metrics.tap_top && B.metrics.tap_top.deg.toFixed(1), 'P6', B.metrics.tap_p6 && B.metrics.tap_p6.deg.toFixed(1), '캐스팅', B.metrics.castLoss && B.metrics.castLoss.toFixed(1));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.click('#an-pair'); await p.waitForTimeout(1500); // A로

  // ④ 볼 데이터(첨부한 QED 결과 화면 값) + 스크린샷 첨부
  for (const [id, v] of [['ball-speed', '45.9'], ['ball-launch', '20.49'], ['ball-back', '6288'], ['ball-side', '360.3'], ['ball-face', '2.15']]) { await p.fill('#' + id, v); await p.dispatchEvent('#' + id, 'change'); }
  await p.setInputFiles('#ball-file', IN + '/ball.jpg'); await p.waitForTimeout(400);
  await p.locator('#card-metrics').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/05-metrics-412-dark.png' });

  // ⑤ AI 코칭(가짜) — 정상 / 어긋난 응답 → 판단 보류
  await p.click('#ai-run'); await p.waitForTimeout(1200); await p.locator('#card-ai').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/06-ai-ok-412-dark.png' });
  log('측정 판정', await p.textContent('#ai-judge'));
  await p.evaluate(() => { setCfg('dev', true); renderAI(); }); // 2026-12-06-i: 시험 버튼은 개발자 모드에서만
  await p.click('#ai-payload-btn'); await p.waitForTimeout(800);
  const payloadTxt = await p.textContent('#ai-payload'); log('보낼 내용 첫 줄들:', payloadTxt.split('\n').slice(0, 2).join(' | '));
  await p.click('#ai-payload-btn');
  await p.click('#ai-run-bad'); await p.waitForTimeout(1200); await p.locator('#card-ai').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/07-ai-hold-412-dark.png' });
  log('보류 표시:', await p.locator('#ai-out .ai-box.hold').count() === 1);
  await p.click('#ai-run'); await p.waitForTimeout(1000);

  // ⑥ 베스트 지정 → 비교용으로 같은 영상을 다른 날짜 이름 + 빠름(lite) 모델로 한 번 더 분석
  await p.click('#an-best');
  await p.click('#tabbar [data-tab="st"]'); await p.selectOption('#st-model', 'lite');
  await p.click('#tabbar [data-tab="an"]'); await p.click('#tabbar [data-tab="an"]');
  await p.setInputFiles('#vid-file', IN + '/QED_20251015183012001_00001.mp4'); await p.waitForSelector('#imp-ok'); await p.click('#imp-ok'); await waitDone(3); await p.waitForTimeout(800);
  const B2 = (await recs()).find(x => x.name.includes('20251015')); log('복제본(lite) 단계', JSON.stringify(B2.phases));
  await p.click('[data-act="compare"]'); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + '/08-compare-side-412-dark.png' });
  await p.click('#cmp-seg [data-m="overlay"]'); await p.waitForTimeout(500); await p.click('[data-ovph="p6"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/09-compare-overlay-412-dark.png' });
  await p.click('#cmp-seg [data-m="table"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/10-compare-table-412-dark.png' });
  await p.click('[data-act="cmp-back"]');
  await p.click('#tabbar [data-tab="st"]'); await p.selectOption('#st-model', 'full'); await p.click('#tabbar [data-tab="an"]');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.click('#an-back'); await p.waitForTimeout(300);
  await p.click(`[data-open="${B.id}"]`); await p.waitForTimeout(1500); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: OUT + '/11-detail-FO-412-dark.png' });

  // ⑧ A로 돌아가 메모 저장 → 스윙 키 탭
  await p.click('#an-back'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/12-list-412-dark.png' });
  await p.click(`[data-open="${A.id}"]`); await p.waitForTimeout(1500);
  await p.click('#go-memo'); await p.waitForSelector('#mf-save'); await p.click('[data-star="4"]'); await p.screenshot({ path: OUT + '/13-memo-sheet-412-dark.png' }); await p.click('#mf-save');
  await p.click('#tabbar [data-tab="ky"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/14-keys-412-dark.png' });
  const ky = await p.evaluate(() => JSON.parse(localStorage.getItem('swn_keys_v1')).items[0]); log('메모 저장', JSON.stringify(ky));

  // ⑨ 분석 → 드릴 카드 이동 + 체크 + 세트 타이머
  await p.click(`#tabbar [data-tab="an"]`); await p.click(`#tabbar [data-tab="an"]`); await p.click(`[data-open="${A.id}"]`); await p.waitForTimeout(1500); await p.click(`#go-drill`); await p.waitForTimeout(300);
  log('드릴 이동 대상', await p.evaluate(() => drSel));
  await p.click('[data-chk="0"]'); await p.click('[data-act="t-start"]'); await p.click('[data-act="t-ball"]'); await p.click('[data-act="t-ball"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + '/15-drill-412-dark.png', fullPage: true });
  await p.click('[data-act="t-next"]'); await p.waitForTimeout(1200); log('휴식 남은 초', await p.evaluate(() => Timer.st.left)); await p.click('[data-act="t-stop"]');

  // ⑩ 설정 + 새로고침 뒤 유지 확인
  await p.click('#tabbar [data-tab="st"]'); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/16-settings-412-dark.png', fullPage: true });
  await p.reload(); await p.waitForTimeout(1000); log('새로고침 뒤 목록', await p.locator('.vcard').count(), '개');
  await p.click(`[data-open="${A.id}"]`); await p.waitForTimeout(1500);
  log('새로고침 뒤 A 단계', JSON.stringify((await recs()).find(x => x.id === A.id).phases), '포즈 로드', await p.evaluate(() => !!Det.poses));
  // 라이트 모드
  await p.click('#theme-btn'); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: OUT + '/17-detail-412-light.png' }); await p.click('#theme-btn');
  const state = await ctx.storageState(); await ctx.close();

  // ⑪ 폭 360 (같은 저장 상태: localStorage만 — IndexedDB 영상은 컨텍스트가 달라 안 옮겨짐 → 목록·드릴·키 화면 위주)
  const c2 = await ctxFor(360); const p2 = await c2.newPage(); p2.on('pageerror', e => errors.push('360 pageerror: ' + e.message));
  await p2.goto('http://localhost:8765/'); await p2.evaluate(s => { const o = s.origins.find(x => x.origin.includes('8765')); if (o) o.localStorage.forEach(kv => localStorage.setItem(kv.name, kv.value)); }, state); await p2.reload(); await p2.waitForTimeout(600);
  await p2.screenshot({ path: OUT + '/18-list-360-dark.png' });
  await p2.click('#tabbar [data-tab="dr"]'); await p2.screenshot({ path: OUT + '/19-drill-360-dark.png' });
  await p2.click('#tabbar [data-tab="ky"]'); await p2.screenshot({ path: OUT + '/20-keys-360-dark.png' });
  // 360에서 실제 분석 화면도: 영상 하나 불러와 자동 추출
  await p2.click('#tabbar [data-tab="an"]'); await p2.setInputFiles('#vid-file', IN + '/QED_20251022120747045_15753.mp4'); await p2.waitForSelector('#imp-ok'); await p2.click('#imp-ok');
  await p2.waitForFunction(() => Det.rec && Det.rec.status === 'done', null, { timeout: 180000 }); await p2.waitForTimeout(800);
  await p2.evaluate(() => window.scrollTo(0, 0)); await p2.screenshot({ path: OUT + '/21-detail-360-dark.png' });
  // 가로 넘침 검사
  for (const t of ['an', 'dr', 'ky', 'st']) { await p2.click(`#tabbar [data-tab="${t}"]`); await p2.waitForTimeout(200); const ov = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); log('360 가로 넘침', t, ov + 'px'); }
  await c2.close();
  log('콘솔 오류', errors.length ? errors : '없음');
  await b.close();
})().catch(e => { console.error('E2E 실패', e); process.exit(1); });
