// 정희님이 보낸 [📤 분석 자료 내보내기] 파일(swingnote-diag-*.json) 점검: 지금 규칙으로 다시 계산 → 정답(고친 단계)과 비교 + 손 높이 비율 + 반복 프레임(실제 fps)
// 실행: node tools/diag_check.js <파일>   (파일은 저장소에 올리지 않는다 — 관절 좌표 원본. 정답이 있으면 높이·움직임량만 test/fixtures/series_<이름>.json으로)
const GC = require(require('path').join(__dirname, '..', 'src', 'calc.js')); const fs = require('fs');
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const poses = d.frames.map(f => { if (!f) return null; const lm = Array.from({ length: 33 }, () => [0.5, 0.5, 0]); d.keys.forEach((k, i) => lm[k] = f[i]); return { lm }; });
const s = GC.seriesFrom(poses, d.hand), fps = d.rec.fps;
const opt = { gap: fps >= 120 ? 3 : 1, topWin: fps >= 120 ? 0 : 3, lead: s.lead, hip: s.hip, knee: s.knee, vis: s.vis, p6Thigh: 0.1 };
const ph = GC.detectPhases(s.wy, s.en, fps, opt);
console.log('재계산', JSON.stringify(['address','top','p5','p6','impact','finish'].map(k => k + ' ' + ph[k])), ph.issues, ph.notes);
console.log('정답  ', JSON.stringify(d.rec.phases));
const wy = GC.interp(s.wy), T = d.rec.phases;
const ty = wy[T.top], iy = wy[T.impact];
for (const k of ['p5', 'p6']) console.log(k, '손 높이 비율(톱→임팩트)', ((wy[T[k]] - ty) / (iy - ty)).toFixed(2));
let row = ''; for (let i = T.top; i <= T.impact; i++) row += i + ':' + ((wy[i] - ty) / (iy - ty)).toFixed(2) + ' '; console.log(row);
let pairs = 0, same = 0; for (let i = 1; i < d.frames.length; i++) { const a = d.frames[i], b = d.frames[i - 1]; if (!a || !b) continue; pairs++; if (a.every((q, j) => Math.abs(q[0] - b[j][0]) < 1e-6 && Math.abs(q[1] - b[j][1]) < 1e-6)) same++; }
console.log('연속 프레임 같은 값', same + '/' + pairs, '→ 반복 묶음', GC.repeatFactor(d.frames.map(f => f)), '(2 이상이면 실제 fps가 낮음)');
console.log('고친 단계(정답과 자동 값이 다른 단계):', Object.keys(d.rec.phases).filter(k => d.rec.phases[k] !== d.rec.auto[k]).join(', ') || '없음 — [💾 변경 저장] 전에 내보낸 것');
// [2026-12-06-p] 캐스팅 참고 숫자(정답 단계 기준): P6 손 높이(어깨 0 · 골반 1) · 임팩트 앞손 위치(어드레스 대비 목표 쪽 +, 몸통 길이 비율, ±2프레임 중앙값) · 템포(백:다운)
{ const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = d.hand === 'L' ? 16 : 15, W = d.rec.w || 640, H = d.rec.h || 480;
  const hh = i => { const p = poses[i]; if (!p) return NaN; const sh = mid(p.lm[11], p.lm[12]), hp = mid(p.lm[23], p.lm[24]); return (p.lm[L][1] - sh[1]) / (hp[1] - sh[1]); };
  const hx = i => { const p = poses[i]; if (!p) return NaN; const sh = mid(p.lm[11], p.lm[12]), hp = mid(p.lm[23], p.lm[24]); return (p.lm[L][0] - hp[0]) * W / Math.hypot((sh[0] - hp[0]) * W, (sh[1] - hp[1]) * H); };
  const med = a => GC.median(a.filter(Number.isFinite)), I = T.impact;
  console.log('캐스팅 참고: P6 손 높이', hh(T.p6).toFixed(2), '(1 = 골반 높이, 가정 목표 ≥0.85) · 임팩트 앞손 −어드레스', (med([I - 2, I - 1, I, I + 1, I + 2].map(hx)) - med([T.address - 2, T.address, T.address + 2].map(hx))).toFixed(2), '몸통(+ = 목표 쪽) · 템포', ((T.top - T.address) / (T.impact - T.top)).toFixed(2), ': 1');
  if (d.rec.metrics && Number.isFinite(d.rec.metrics.castLoss)) console.log('2탭 톱→P6 손실', d.rec.metrics.castLoss.toFixed(0) + '°'); }
