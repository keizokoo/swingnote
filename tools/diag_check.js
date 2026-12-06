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
