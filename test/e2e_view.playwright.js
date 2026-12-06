// 2026-12-06-h 앞/뒤 자동 판별 e2e. 실행: python3 -m http.server 8765 (저장소 맨 위) 를 띄운 뒤  node test/e2e_view.playwright.js <영상 폴더> <스크린샷 폴더>
//  - 영상 폴더: QED_20251022120747045_15753.mp4 · QED_20251022120747324_06819.mp4 (내용은 아무 영상이나, 자세 인식은 가짜)
//  - 앞/뒤 자동 판별 + ③ [뒤에서 찍은 거예요] 확인. 가짜 자세: 15753(이름순 첫째 → 기본 '뒤')를 일부러 어깨 넓게(앞처럼), 06819는 좁게(뒤처럼)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), IN = process.argv[2], OUT = process.argv[3];
const FX = fs.readFileSync(path.join(R, 'test/fixtures/series.json'), 'utf8');
const FAKE_MP = `
const pick = () => { const n = (Det.rec && Det.rec.name) || ''; return /15753/.test(n) ? 'qedA' : 'qedB'; };
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const PoseLandmarker = { createFromOptions: async () => ({ detect(){
  const k = pick(), s = window.__FX[k], v = document.getElementById('vid'), i = Math.max(0, Math.min(s.wy.length - 1, Math.floor(v.currentTime * s.fps)));
  const wy = s.wy[i] == null ? 0.6 : s.wy[i], w = k === 'qedA' ? 0.10 : 0.02, dx = ((i % 8) - 4) * 0.003;
  const base = { 0: [0.5, 0.2], 11: [0.5 + w, 0.3], 12: [0.5 - w, 0.3], 13: [0.6, 0.42], 14: [0.4, 0.42], 15: [0.53, wy], 16: [0.49, wy], 23: [0.5 + w * 0.7, 0.56], 24: [0.5 - w * 0.7, 0.56] };
  const lm = []; for (let j = 0; j < 33; j++) { const b = base[j] || [0.5, 0.5]; lm.push({ x: b[0] + dx, y: b[1], z: 0, visibility: 0.99 }); }
  return { landmarks: [lm], worldLandmarks: [lm.map(p => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0 }))] };
} }) };`;
(async () => {
  const b = await chromium.launch(), errors = [];
  for (const [W, H] of [[412, 915], [360, 800]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'dark' });
    await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/**', r => r.fulfill({ body: FAKE_MP, contentType: 'text/javascript' }));
    await ctx.addInitScript(fx => { window.__FX = JSON.parse(fx); }, FX);
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') errors.push(W + ': ' + m.text()); }); p.on('pageerror', e => errors.push(W + ' pageerror: ' + e.message));
    await p.goto('http://localhost:8765/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
    await p.click('#gd-go');
    await p.setInputFiles('#gd-file', [IN + '/QED_20251022120747045_15753.mp4', IN + '/QED_20251022120747324_06819.mp4']);
    await p.waitForSelector('#gd-c-club');
    const views = () => p.evaluate(() => gdRecs('first').map(r => r.name.slice(-9, -4) + '=' + r.view + (r.viewSet ? '(직접)' : '') + ' 점수' + r.viewScore).join(' | '));
    console.log(W, '① 불러온 직후', await views(), '|', await p.evaluate(() => $('gd-body').innerText.match(/같은 스윙[^\n]*\n?[^\n]*/)?.[0]));
    await p.click('#gd-main');
    await p.waitForFunction(() => GD.step === 2 && ['conf', 'ok', 'fail'].includes(GD.sub), null, { timeout: 120000, polling: 300 });
    console.log(W, '② 분석 뒤', await views());
    await p.evaluate(() => { GD.step = 3; GD.sub = ''; gdRender(); });
    await p.waitForSelector('#gd-not-fo'); await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/3-before_${W}.png` });
    console.log(W, '③ 잴 영상', await p.evaluate(() => gdFO('first').name.slice(-9, -4)));
    await p.click('#gd-not-fo'); await p.waitForTimeout(1500);
    console.log(W, '③ 버튼 뒤', await views(), '| 잴 영상', await p.evaluate(() => gdFO('first') && gdFO('first').name.slice(-9, -4)), '| stage 가이드 안', await p.evaluate(() => !!document.querySelector('#gd-stg #stage-cv')));
    await p.screenshot({ path: `${OUT}/3-after_${W}.png` });
    await ctx.close();
  }
  console.log('콘솔 오류', errors.length ? errors : '없음'); await b.close();
})();
