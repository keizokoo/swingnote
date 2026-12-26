// index.html 안의 // <CALC> … // </CALC> 블록을 그대로 잘라 손계산 기댓값과 대조
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = /\/\/ <CALC>[\s\S]*?\/\/ <\/CALC>/.exec(html); if (!m) throw new Error('CALC 블록 없음');
const GC = new Function(m[0] + '\nreturn GC;')();
let pass = 0, fail = 0;
const near = (name, got, exp, tol = 0.01) => { const ok = Math.abs(got - exp) <= tol; ok ? pass++ : fail++; console.log((ok ? '✅' : '❌') + ' ' + name + ' 기대 ' + exp + ' / 결과 ' + (typeof got === 'number' ? +got.toFixed(4) : got)); };
const eq = (name, got, exp) => { const g = JSON.stringify(got), e = JSON.stringify(exp), ok = g === e; ok ? pass++ : fail++; console.log((ok ? '✅' : '❌') + ' ' + name + ' 기대 ' + e + ' / 결과 ' + g); };

// 1) 2탭 각도 — 꼭짓점(그립)에서 어깨·헤드로 가는 두 선의 사잇각
near('직각: 위쪽 어깨, 오른쪽 헤드', GC.angleAt([0, 0], [0, -1], [1, 0]), 90);
near('일직선(손목 다 풀림)', GC.angleAt([0, 0], [0, -1], [0, 1]), 180);
near('135°: 위 vs 오른쪽아래 (cos=-1/√2)', GC.angleAt([0, 0], [0, -1], [1, 1]), 135);
near('화면비 보정 640×720: (64,-72)·(64,0) → acos(64/96.33)=48.37°', GC.angleAt([0.5, 0.5], [0.6, 0.4], [0.6, 0.5], 640, 720), 48.37);
near('화면비 무시하면 45°(보정이 필요한 이유)', GC.angleAt([0.5, 0.5], [0.6, 0.4], [0.6, 0.5]), 45);
// 2) 3D 팔 각도
near('3D 직각', GC.angle3([0, 1, 0], [0, 0, 0], [1, 0, 0]), 90);
near('3D 곧은 팔', GC.angle3([0, 1, 0], [0, 0, 0], [0, -1, 0]), 180);
// 3) 각도 정규화
near('normDeg(190)=-170', GC.normDeg(190), -170); near('normDeg(-190)=170', GC.normDeg(-190), 170); near('normDeg(360)=0', GC.normDeg(360), 0);
// 4) 회전: 어드레스 어깨선 0°, 톱 90°, 골반 톱 45°, 임팩트 골반 −45°(열림 45°)
const W = (shL, shR, hpL, hpR) => { const a = Array.from({ length: 33 }, () => [0, 0, 0]); a[11] = shL; a[12] = shR; a[23] = hpL; a[24] = hpR; return a; };
const c = 0.1414;
const rot = GC.rotations(W([0.2, 0, 0], [-0.2, 0, 0], [0.15, 0, 0], [-0.15, 0, 0]), W([0, 0, 0.2], [0, 0, -0.2], [c, 0, c], [-c, 0, -c]), W([0.2, 0, 0], [-0.2, 0, 0], [c, 0, -c], [-c, 0, c]));
near('톱 어깨 회전 90°', rot.shTop, 90); near('톱 골반 회전 45°', rot.hipTop, 45, 0.05); near('X-팩터 45°', rot.xFactor, 45, 0.05); near('임팩트 골반 열림 45°', rot.hipImpactOpen, 45, 0.05);
// 5) 머리 이동: 상체 0.2×720=144px=50cm → 코 (6.4px, 14.4px) 이동
const L = (nose) => { const a = Array.from({ length: 33 }, () => [0, 0, 1]); a[0] = nose; a[11] = [0.45, 0.4]; a[12] = [0.55, 0.4]; a[23] = [0.45, 0.6]; a[24] = [0.55, 0.6]; return a; };
const hm = GC.headMove(L([0.5, 0.3]), L([0.51, 0.32]), 640, 720, 50);
near('머리 좌우 6.4px×50/144 = 2.222cm', hm.dxCm, 2.222); near('머리 아래 14.4px×50/144 = 5.000cm', hm.dyCm, 5.0); near('머리 이동 √(6.4²+14.4²)×50/144 = 5.472cm', hm.cm, 5.472);
// 6) 캐스팅 지표 = P6 각 − 톱 각
near('캐스팅 90°→115° = +25°', GC.castingLoss(90, 115), 25);
eq('캐스팅 한쪽 없으면 계산 안 함', isNaN(GC.castingLoss(90, null)), true);
// 7) 증상 판정과 '판단 보류'
// [2026-12-09] 캐스팅은 castReport 원인(castSig)으로만: 🔴 = 1(뚜렷), 🟡 = 0.25(약함). 톱→P6 풀린 각(castLoss)만으로는 판정 안 함
const sig145 = GC.castSig(GC.castReport({ tap_p6: { deg: 145 } }, { p6DegOk: true }));
const j = GC.judge({ castLoss: 25, castSig: sig145 }); eq('P6 145°(🔴) → 캐스팅 1순위 · 점수 1', [j[0].id, j[0].score], ['casting', 1]);
eq('castLoss 25°만 있고 진단 없음 → 캐스팅 판정 안 함', GC.judge({ castLoss: 25 }).length, 0);
eq('AI=캐스팅 → 일치', GC.consistency('casting', j).state, 'ok');
eq('AI=슬라이스 → 판단 보류', GC.consistency('slice', j).state, 'hold');
eq('측정 근거 약함(🟡 0.25) → 참고만', GC.consistency('casting', GC.judge({ castSig: GC.castSig(GC.castReport({ tap_p6: { deg: 125 } }, { p6DegOk: true })) })).state, 'weak');
eq('머리 7.5cm 올라감 → 탑볼 점수 (7.5−5)/5=0.5', GC.judge({ headDyCm: -7.5 })[0], { id: 'top', score: 0.5, why: '임팩트 때 머리 7.5cm 올라감(기준 5cm)' });
eq('머리 4.5cm 올라감 → 기준(5cm) 미만이라 증상 없음', GC.judge({ headDyCm: -4.5 }).length, 0);
eq('손 15.5cm 공 쪽 → 생크 점수 (15.5−12)/8=0.44(약함)', GC.judge({ handOutCm: 15.5 })[0].score, 0.44);
eq('사이드스핀 R1100 → 슬라이스 점수 1.2', GC.judge({}, { sideSpin: 1100 })[0], { id: 'slice', score: 1.2, why: '사이드스핀 R1100rpm(기준 500)' });
// 8) 병합(타임스탬프 + 삭제표시)
const mg = GC.mergeById([{ id: 'a', u: '2' }, { id: 'b', u: '1' }, { id: 'd', u: '3' }], [{ id: 'a', u: '3', x: 1 }, { id: 'c', u: '1' }, { id: 'e', u: '5', del: '5' }], {}, { b: '2', d: '2' });
eq('최신 u가 이김 / 삭제(b) 반영 / 삭제 뒤 고친 d는 살림 / 항목 안 del(e) 반영', mg.items.map(x => x.id + (x.x ? '*' : '')).sort(), ['a*', 'c', 'd']);
eq('삭제 기록 합침', mg.del, { b: '2', d: '2', e: '5' });
eq('설정 병합: 키별 최신', (({ ai, hand }) => ({ ai, hand }))(GC.mergeCfg({ ai: true, uMap: { ai: '2' } }, { ai: false, hand: 'L', uMap: { ai: '1', hand: '3' } })), { ai: true, hand: 'L' });
// 9) 파일 이름 → 날짜
eq('QED 파일 이름', GC.parseName('QED_20251022120747045_15753.mp4'), { date: '2025-10-22', time: '12:07', source: 'QED', stamp: '20251022120747' });
eq('짝 영상: 같은 초(…120747)는 같은 stamp', GC.parseName('QED_20251022120747324_06819.mp4').stamp === GC.parseName('QED_20251022120747045_15753.mp4').stamp, true);
// 10) 단계 추출(합성 곡선, 손계산): 0~19 어드레스 0.6 → 29~32 톱 정지(0.3) → 37 임팩트 0.6 → 38~ 피니시 0.35
//   톱 = 정지 구간 29~32의 3/4 지점 = 29+round(0.75×3)=31 / [2026-12-06-o] 톱→임팩트 높이 변화 비율에 가장 가까운 프레임:
//   34 = 40%, 35 = 60%, 36 = 80% → P5(47%) = 34(차 7%p < 13%p) · P6(74%) = 36(차 6%p < 14%p)
//   어드레스 = 0.591 이상인 마지막 프레임 19 − 6 = 13 / 피니시 = 정지 시작 47(임팩트+10) + 10 = 57
const wy = [], en = [];
for (let i = 0; i < 60; i++) { wy.push(i < 20 ? 0.6 : i < 30 ? 0.6 - 0.03 * (i - 19) : i < 33 ? 0.3 : i < 38 ? 0.3 + 0.06 * (i - 32) : 0.35); en.push(i >= 20 && i <= 40 ? 0.02 : 0.001); }
const ph = GC.detectPhases(wy, en, 30);
eq('합성: 어드레스 13 / 톱 31 / P5 34 / P6 36 / 임팩트 37 / 피니시 57', [ph.address, ph.top, ph.p5, ph.p6, ph.impact, ph.finish], [13, 31, 34, 36, 37, 57]);
// 11) 실제 영상에서 뽑은 손목 높이·움직임량(test/fixtures/series.json)으로 단계 추출 — 기준값은 프레임을 눈으로 확인해 정함(docs/verify_phases_*.png)
//   QED A(30fps): 톱 70 · 임팩트 79 · 피니시 110 (±2프레임) / GDR 1·2(120fps): 톱 약 205~211 · 임팩트 241 / 242 · 피니시 자세 잡힌 구간(±8프레임 = 30fps의 ±2와 같은 시간)
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'series.json'), 'utf8'));
const within = (name, got, exp, tol) => { const ok = Math.abs(got - exp) <= tol; ok ? pass++ : fail++; console.log((ok ? '✅' : '❌') + ' ' + name + ' 기대 ' + exp + '±' + tol + ' / 결과 ' + got); };
{ const r = GC.detectPhases(FX.qedA.wy, FX.qedA.en, 30); within('QED A 톱', r.top, 70, 2); within('QED A P6', r.p6, 77, 2); within('QED A 임팩트', r.impact, 79, 2); within('QED A 피니시', r.finish, 110, 2); }
{ const r = GC.detectPhases(FX.gdr1.wy, FX.gdr1.en, 120); within('GDR 1 톱(120fps)', r.top, 208, 8); within('GDR 1 임팩트', r.impact, 241, 4); within('GDR 1 피니시', r.finish, 297, 15); }
{ const r = GC.detectPhases(FX.gdr2.wy, FX.gdr2.en, 120); within('GDR 2 톱(120fps)', r.top, 208, 8); within('GDR 2 임팩트', r.impact, 242, 4); within('GDR 2 피니시', r.finish, 320, 15); }
{ // 빠른 분석: 4프레임마다 건너뛰며 1차 인식 → 다운스윙 앞뒤(톱~임팩트 구간)만 전부 인식한 것과 같은 결과가 나와야 함
  const sub = a => a.filter((_, i) => i % 4 === 0), r1 = GC.detectPhases(sub(FX.gdr2.wy), sub(FX.gdr2.en), 30);
  within('GDR 2 1차(30fps 상당) 임팩트 시간 같음(242/4≈60)', r1.impact, 60, 2);
  const win = GC.denseWindow(r1, 4, 120, FX.gdr2.wy.length);
  { const ok = win[0] <= 190 && win[1] >= 246 && win[1] - win[0] <= 160; ok ? pass++ : fail++; console.log((ok ? '✅' : '❌') + ' 정밀 구간이 톱(약 208)~임팩트(242)를 덮고 1.3초 이하 ' + JSON.stringify(win)); }
  const keep = (a) => a.map((v, i) => (i % 4 === 0 || (i >= win[0] && i <= win[1])) ? v : null);
  const r = GC.detectPhases(keep(FX.gdr2.wy), keep(FX.gdr2.en), 120);
  within('건너뛰기+정밀: 톱', r.top, 208, 8); within('건너뛰기+정밀: 임팩트', r.impact, 242, 4); within('건너뛰기+정밀: 피니시', r.finish, 320, 15);
  const q = GC.detectPhases(sub(FX.gdr1.wy), sub(FX.gdr1.en), 30), w1 = GC.denseWindow(q, 4, 120, FX.gdr1.wy.length);
  const kk = a => a.map((v, i) => (i % 4 === 0 || (i >= w1[0] && i <= w1[1])) ? v : null), r2 = GC.detectPhases(kk(FX.gdr1.wy), kk(FX.gdr1.en), 120);
  within('GDR 1 건너뛰기+정밀: 톱', r2.top, 208, 8); within('GDR 1 건너뛰기+정밀: 임팩트', r2.impact, 241, 4); }
// 12) 촬영 방향 판별(어깨·골반 가로 폭 ÷ 몸통 길이) — 손계산: 앞(FO) 어깨 0.20·골반 0.14 / 몸통 0.24 → (0.20+0.14)/2/0.24 = 0.708
//     뒤(DTL) 어깨 0.04·골반 0.03 / 몸통 0.24 → 0.146
{ const mk = (sw, hw) => { const l = Array.from({ length: 33 }, () => [0.5, 0.5, 1]); l[11] = [0.5 - sw / 2, 0.40, 1]; l[12] = [0.5 + sw / 2, 0.40, 1]; l[23] = [0.5 - hw / 2, 0.64, 1]; l[24] = [0.5 + hw / 2, 0.64, 1]; return { lm: l }; };
  const fo = Array.from({ length: 30 }, () => mk(0.20, 0.14)), dtl = Array.from({ length: 30 }, () => mk(0.04, 0.03));
  const sF = GC.viewScore(fo, 10, 30, 1, 1), sD = GC.viewScore(dtl, 10, 30, 1, 1);
  eq('방향 점수: 앞 0.708 / 뒤 0.146', [sF, sD], [0.708, 0.146]);
  eq('짝 비교: (뒤, 앞) 순서로 넣어도 [DTL, FO]', GC.pairView(sD, sF), ['DTL', 'FO']);
  eq('짝 비교: 차이 0.08 미만이면 판단 안 함', GC.pairView(0.5, 0.45), null);
  eq('혼자: 0.708=FO / 0.146=DTL / 0.45=애매', [GC.soloView(sF), GC.soloView(sD), GC.soloView(0.45)], ['FO', 'DTL', '']);
  eq('[r] 실제 영상: 정면 0.584·0.608·0.655 / 뒤쪽 0.117·0.118', [0.584, 0.608, 0.655, 0.117, 0.118].map(GC.soloView), ['FO', 'FO', 'FO', 'DTL', 'DTL']); }
// 13) [2026-12-06-i] 단계 순서·P5↔P6 최소 간격·신뢰도 — 120fps에서 손이 25%·35% 높이를 한 프레임에 지나가면 예전엔 P5 = P6(f206), 신뢰도 100%
{ const wy = [], en = []; for (let i = 0; i < 400; i++) { wy.push(i < 100 ? 0.6 : i < 160 ? 0.6 - 0.4 * (i - 99) / 60 : i < 204 ? 0.2 : i < 206 ? 0.22 : i < 212 ? 0.5 + 0.02 * (i - 206) : 0.3); en.push(i >= 100 && i <= 230 ? 0.02 : 0.001); }
  const r = GC.detectPhases(wy, en, 120, { gap: 3 });
  eq('120fps 겹침: P6 206 · P5는 간격 3 → 203', [r.p5, r.p6], [203, 206]);
  eq('겹침을 고쳤으면 신뢰도 낮춤(1 × 0.6 = 0.6) + 사유 1개', [r.conf, r.issues.length], [0.6, 1]);
  const r30 = GC.detectPhases(wy.filter((_, i) => i % 4 === 0), en.filter((_, i) => i % 4 === 0), 30, { gap: 1 });
  eq('30fps 간격 1: P5 < P6 < 임팩트', r30.p5 < r30.p6 && r30.p6 < r30.impact, true); }
eq('순서 점검: 정상', GC.phaseIssues({ address: 1, top: 5, p5: 7, p6: 10, impact: 12, finish: 20 }, 3), []);
eq('순서 점검: P5=P6 같은 프레임', GC.phaseIssues({ address: 1, top: 5, p5: 9, p6: 9, impact: 12, finish: 20 }, 3), ['P5·P6 같은 프레임(f9)']);
eq('순서 점검: 역전 + 간격', GC.phaseIssues({ address: 1, top: 8, p5: 7, p6: 9, impact: 12, finish: 20 }, 3), ['톱(f8)가 P5(f7)보다 뒤', 'P5↔P6 간격 2프레임(최소 3)']);
// [2026-12-06-o] P6 허벅지 기준은 점검만(P6 값은 높이 비율 그대로). 골반 0.55·무릎 0.75 → 0.57 처음 f40, 비율 P6와 0.1초(3프레임) 안 → 경고 없음 / 골반 0.3·무릎 0.5 → 0.32 처음 f35 → 다름 경고
{ const n = 60, wy = [], en = [], lead = [], hip = [], knee = [];
  for (let i = 0; i < n; i++) { const y = i < 20 ? 0.6 : i < 30 ? 0.6 - 0.04 * (i - 19) : i < 33 ? 0.2 : i < 42 ? 0.2 + 0.05 * (i - 32) : 0.4; wy.push(y); lead.push(y); hip.push(0.55); knee.push(0.75); en.push(i >= 20 && i <= 42 ? 0.02 : 0.001); }
  const base = GC.detectPhases(wy, en, 30, { gap: 1 }), r = GC.detectPhases(wy, en, 30, { gap: 1, lead, hip, knee, p6Thigh: 0.1 });
  const far = GC.detectPhases(wy, en, 30, { gap: 1, lead, hip: hip.map(() => 0.3), knee: knee.map(() => 0.5), p6Thigh: 0.1 }), two = x => x.issues.some(t => /두 기준/.test(t));
  eq('허벅지 기준은 점검만: P6 그대로 · 가까우면 경고 없음 / 멀면 경고', [r.p6 === base.p6, two(r), far.p6 === base.p6, two(far)], [true, false, true, true]);
  eq('두 기준 차이 ' + (40 - base.p6) + '프레임 > 0.1초(3프레임)면 수동 확인', r.issues.some(x => /두 기준/.test(x)), Math.abs(40 - base.p6) > 3);
  const lw = lead.slice(); const r2 = GC.detectPhases(wy, en, 30, { gap: 1, lead: lw, hip, knee, vis: lead.map(() => 0.3) });
  eq('리드손목 인식 30% → 불확실 사유', r2.issues.some(x => /불확실/.test(x)), true); }
// 14) P6 검증(샤프트 수평 ±20°): 그립(0.5,0.5)→헤드(0.7,0.45), 640×720 → dx 128, dy −36 → atan(36/128) = 15.71° 통과
near('샤프트 기울기 15.71°', GC.shaftTilt([0.5, 0.5], [0.7, 0.45], 640, 720).deg, 15.71);
eq('±20° 안 → 통과', GC.p6Check(GC.shaftTilt([0.5, 0.5], [0.7, 0.45], 640, 720), 20).ok, true);
eq('헤드가 위로 45° → 덜 내려옴 → ▶', GC.p6Check(GC.shaftTilt([0.5, 0.5], [0.6, 0.4111], 640, 720), 20).dir, 'next');
eq('헤드가 아래로 → 지나침 → ◀', GC.p6Check(GC.shaftTilt([0.5, 0.5], [0.55, 0.7], 640, 720), 20).dir, 'prev');
// 15) 목표 판정(참고 기본값): 머리 좌우 ≤5 🟢 ≤7.5 🟡 / 머리 높이 ≥ −1 🟢 ≥ −2.5 🟡
{ const hx = { type: 'max', good: 5, warn: 7.5 }, hy = { type: 'min', good: -1, warn: -2.5 };
  eq('머리 좌우 −4.9/6/8 → g/y/r', [GC.metricState(-4.9, hx), GC.metricState(6, hx), GC.metricState(8, hx)], ['g', 'y', 'r']);
  eq('머리 높이 +3(내려감)/−2/−3 → g/y/r', [GC.metricState(3, hy), GC.metricState(-2, hy), GC.metricState(-3, hy)], ['g', 'y', 'r']);
  eq('값 없음 → ⚪(u)', GC.metricState(NaN, hx), 'u'); }
// 16) 내 평균 대비: 지난 5회 평균 20 → 이번 15 = 좋아짐(−5), 22 = 비슷(±3), 4회뿐이면 표시 안 함
eq('평균 대비 좋아짐', GC.trend(15, [18, 20, 22, 20, 20], 5, 3).state, 'better');
eq('평균 대비 비슷', GC.trend(22, [18, 20, 22, 20, 20], 5, 3).state, 'same');
eq('4회뿐 → null', GC.trend(15, [18, 20, 22, 20], 5, 3), null);
eq('급변: 회전 31° 차이 ≥ 30', [GC.jump(100, 69, 30), GC.jump(100, 75, 30)], [true, false]);
// 17) 베스트 후보 점수: (🟢 1 + 🟡 0.5)/2(⚪ 제외)=0.75. P6 각 90° → (110−90)/80=+0.25, 150° → −0.5(하한), 원인 🔴 → −0.25
near('후보 점수: P6 90°', GC.candScore(['g', 'y', 'u'], { p6Deg: 90 }), 1.0, 0.001);
near('P6 확인 전·원인 없음 → 가감 없음', GC.candScore(['g', 'y', 'u'], null), 0.75, 0.001);
near('P6 150° + 원인 🔴 → 하한 −0.5', GC.candScore(['g', 'y', 'u'], { p6Deg: 150, sig: { score: 1 } }), 0.25, 0.001);
eq('P6 106°가 150°보다 먼저(예전: 톱→P6 손실이라 반대였음)', GC.candScore(['g'], { p6Deg: 106 }) > GC.candScore(['g'], { p6Deg: 150, sig: { score: 1 } }), true);
eq('판정 가능 항목 없으면 NaN', isNaN(GC.candScore(['u'], { p6Deg: 100 })), true);
// 18) [2026-12-06-k] 골퍼 고르기: 골퍼(가운데, 몸통 0.30) vs 뒤 사람(왼쪽, 몸통 0.12)
{ const P = (cx, sy, hy) => { const l = Array.from({ length: 33 }, () => [cx, 0.5, 0.9]); l[11] = [cx - 0.05, sy, 0.9]; l[12] = [cx + 0.05, sy, 0.9]; l[23] = [cx - 0.04, hy, 0.9]; l[24] = [cx + 0.04, hy, 0.9]; return l; };
  const golfer = P(0.5, 0.25, 0.55), back = P(0.2, 0.40, 0.52), ref = GC.personBox(golfer);
  eq('처음: 몸통이 긴 사람 = 골퍼(순서 상관없이)', [GC.pickPerson([back, golfer], null), GC.pickPerson([golfer, back], null)], [1, 0]);
  eq('골퍼 기준이 있으면 뒤 사람이 먼저 나와도 골퍼', GC.pickPerson([back, golfer], ref), 1);
  eq('뒤 사람만 잡힘 → 골퍼 아님(-1, 앞뒤로 메움)', GC.pickPerson([back], ref), -1);
  eq('골퍼가 조금 움직임(골반 0.03) → 골퍼', GC.pickPerson([P(0.53, 0.26, 0.56)], ref), 0); }
// 18-2) [2026-12-06-o] 실제 영상 GDR 7I 17:13(정면 120fps) — 정희님이 직접 고친 단계가 정답. 120fps는 ±4프레임(= 30fps ±1)
{ const G = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'series_gdr1713.json'), 'utf8')), T = G.truth;
  const r = GC.detectPhases(G.wy, G.en, 120, { gap: 3, topWin: 0, lead: G.lead, hip: G.hip, knee: G.knee, vis: G.vis, p6Thigh: 0.1 });
  ['address', 'top', 'p5', 'p6', 'impact', 'finish'].forEach(k => within('GDR 17:13 ' + k + ' (정답 f' + T[k] + ')', r[k], T[k], 4));
  eq('GDR 17:13 예전 규칙(P5 f224·P6 f226)보다 P6가 정답에 가까움', Math.abs(r.p6 - T.p6) < Math.abs(G.auto_before.p6 - T.p6), true); }
// 18-3) [2026-12-06-o] 영상 실제 fps: 4프레임씩 같은 값(GDR 16:27처럼 30fps를 120fps로 읽음) → 4 / 매 프레임 다름 → 1 / 2개씩 → 2 / 자료 부족 → 1
{ const row = v => [[v, v, 0.9], [v + 0.1, v, 0.9]], rep = (k, n) => Array.from({ length: n }, (_, i) => row(Math.floor(i / k) * 0.01));
  eq('반복 묶음 크기', [GC.repeatFactor(rep(4, 64)), GC.repeatFactor(rep(1, 64)), GC.repeatFactor(rep(2, 64)), GC.repeatFactor(rep(4, 8))], [4, 1, 2, 1]);
  eq('빈칸(인식 못 한 프레임)은 건너뜀', GC.repeatFactor(rep(4, 64).map((r, i) => i % 9 === 0 ? null : r)), 4); }
// 18-4) [2026-12-06-o] 임팩트 점검: 손이 어드레스 높이로 75% 못 돌아오면 '임팩트 확인' 경고(합성 곡선은 100% → 경고 없음 / 손이 0.48까지만 → (0.48−0.3)/(0.6−0.3)=60%)
{ const ret = x => x.issues.some(t => /어드레스 높이로/.test(t));
  const w2 = wy.map((v, i) => i >= 33 && i < 38 ? Math.min(v, 0.48) : v);
  eq('임팩트 복귀 점검(정상 / 60%)', [ret(GC.detectPhases(wy, en, 30)), ret(GC.detectPhases(w2, en, 30))], [false, true]);
  const G = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'series_gdr1713.json'), 'utf8'));
  eq('실제 영상(QED A·GDR 1·2·17:13)은 임팩트 경고 없음', [GC.detectPhases(FX.qedA.wy, FX.qedA.en, 30), GC.detectPhases(FX.gdr1.wy, FX.gdr1.en, 120), GC.detectPhases(FX.gdr2.wy, FX.gdr2.en, 120), GC.detectPhases(G.wy, G.en, 120)].map(ret), [false, false, false, false]); }
// 18-5) [2026-12-06-p] QED 다시 추출: 첫 프레임이 이전 장면(손 높이 = 톱)으로 읽혀도 단계가 무너지지 않음(예전: 0·0·1·2·5·25)
{ const w = FX.qedA.wy.slice(), e = FX.qedA.en.slice(); w[0] = Math.min(...w.filter(x => x != null)); e[0] = 0.05;
  const r = GC.detectPhases(w, e, 30); within('첫 프레임 튐 → 톱', r.top, 70, 2); within('첫 프레임 튐 → 임팩트', r.impact, 79, 2);
  const short = GC.detectPhases(wy.map((v, i) => i < 3 ? 0.3 : v), en, 30); eq('정상 곡선은 다운스윙 짧음 경고 없음', short.issues.some(t => /너무 짧음/.test(t)), false); }
// 20) [2026-12-06-q] 캐스팅 진단: 어깨 y 0.3 · 골반 y 0.6(가운데 x 0.5) · 몸통 0.3(화면 비율 1:1)
{ const B = (wx, wy) => { const l = Array.from({ length: 33 }, () => [0.5, 0.5, 0.9]); l[11] = [0.55, 0.3, 0.9]; l[12] = [0.45, 0.3, 0.9]; l[23] = [0.53, 0.6, 0.9]; l[24] = [0.47, 0.6, 0.9]; l[15] = [wx, wy, 0.9]; l[16] = [1 - wx, wy, 0.9]; return l; };
  const A = [0, 0, 0, 0, 0].map(() => B(0.53, 0.65)), I = x => [x, x, x, x, x].map(v => B(v, 0.66));
  const n = GC.castNums(A, B(0.4, 0.465), I(0.56), 'R', 1, 1);
  eq('P6 손 높이(어깨 0·골반 1) = (0.465−0.3)/0.3', n.p6Hand, 0.55);
  eq('임팩트 손 = (0.56−0.53)/0.3 = +0.1(목표 쪽) · 흔들림 0', [n.impHand, n.impSpread], [0.1, 0]);
  eq('왼손 골퍼는 오른손목(16)·방향 반대', GC.castNums(A, B(0.4, 0.465), I(0.56), 'L', 1, 1).impHand, 0.1);
  const R = (m, f) => GC.castReport(m, f), c = x => x.cause && x.cause.id;
  eq('P6 손 0.55(확인됨) → 원인 = 일찍 풀림, 다음 목표 0.65', [c(R({ p6Hand: 0.55 }, { p6Ok: true })), R({ p6Hand: 0.55 }, { p6Ok: true }).next], ['early', 'P6 손 높이 0.55 → 0.65']);
  eq('P6 미확인 → 판정 안 함(⚪)', [c(R({ p6Hand: 0.55 }, {})), R({ p6Hand: 0.55 }, {}).items.find(x => x.k === 'p6Hand').st], [null, 'u']);
  eq('톱 각 125°(2탭 신뢰) → 원인 = 톱 꺾임 부족(우선)', c(R({ tap_top: { deg: 125 }, castLoss: 30, p6Hand: 0.5 }, { p6Ok: true, castRel: true })), 'hinge');
  eq('[r] P6 팔–샤프트 145°(그 P6에서 잰 2탭) → 일찍 풀림 · 다음 목표 130°', [c(R({ tap_p6: { deg: 145 } }, { p6DegOk: true })), R({ tap_p6: { deg: 145 } }, { p6DegOk: true }).next], ['early', 'P6 팔–샤프트 각 145° → 130°']);
  eq('[r] P6 2탭이 다른 프레임이면 판정 안 함 · 톱→P6 손실(정면 원근)은 판정에 안 씀', [c(R({ tap_p6: { deg: 145 } }, {})), c(R({ castLoss: 100 }, { castRel: true }))], [null, null]);
  eq('임팩트 손 −0.2(흔들림 작음) → 플립 / 흔들림 큼 → ⚪', [c(R({ impHand: -0.2, impSpread: 0.1 }, {})), c(R({ impHand: -0.2, impSpread: 0.4 }, {}))], ['flip', null]);
  eq('모두 목표 안 → 원인 없음', c(R({ tap_top: { deg: 95 }, tap_p6: { deg: 100 }, p6Hand: 0.9, impHand: 0.05, impSpread: 0.1 }, { p6Ok: true, castRel: true, p6DegOk: true })), null); }
// 19) [2026-12-06-m] 단계 기준 자세 점검(오른손: 앞손 15, 앞어깨 11, 오른 골반 24·무릎 26). 어깨 y 0.3 · 골반 0.55 · 무릎 0.75
{ const B = (wx, wy) => { const l = Array.from({ length: 33 }, () => [0.5, 0.5, 0.9]); l[11] = [0.55, 0.3, 0.9]; l[12] = [0.45, 0.3, 0.9]; l[23] = [0.53, 0.55, 0.9]; l[24] = [0.47, 0.55, 0.9]; l[25] = [0.53, 0.75, 0.9]; l[26] = [0.47, 0.75, 0.9]; l[15] = [wx, wy, 0.9]; return l; };
  const ok = (k, l, ad) => GC.poseLook(k, l, ad || null, 'R', 1).map(x => x.ok);
  eq('어드레스: 손 허벅지 앞 ✓ / 어깨 높이 ✗', [ok('address', B(0.5, 0.65))[0], ok('address', B(0.5, 0.3))[0]], [true, false]);
  eq('톱: 손이 머리 위 ✓ / 골반 ✗', [ok('top', B(0.3, 0.2))[0], ok('top', B(0.4, 0.55))[0]], [true, false]);
  eq('P5: 왼팔 수평(어깨 높이, 옆으로 0.25) ✓ / 팔이 거의 세로 ✗', [ok('p5', B(0.3, 0.32))[0], ok('p5', B(0.5, 0.55))[0]], [true, false]);
  eq('P6: 손이 오른 골반~허벅지 위 ✓ / 어깨 높이(사진 f308처럼 너무 이름) ✗', [ok('p6', B(0.42, 0.6))[0], ok('p6', B(0.4, 0.35))[0]], [true, false]);
  eq('임팩트: 어드레스 손 자리로 복귀 ✓ / 아직 골반 옆(P6 무렵) ✗', [ok('impact', B(0.52, 0.66), B(0.5, 0.65))[0], ok('impact', B(0.4, 0.55), B(0.5, 0.65))[0]], [true, false]);
  eq('피니시: 손 높음 ✓', ok('finish', B(0.65, 0.2))[0], true);
  eq('손목 흐림 → 참고 표시 추가', GC.poseLook('top', (() => { const l = B(0.3, 0.2); l[15][2] = 0.2; return l; })(), null, 'R', 1).slice(-1)[0].ok, null);
  eq('관절 없음 → 빈 목록', GC.poseLook('top', null, null, 'R', 1), []); }
// 20) [2026-12-06-t] 레슨 카드 양식(swn-lesson/v1) — Gemini 답 붙여넣기 검사
{ const base = () => ({ schema: 'swn-lesson/v1', lesson: { title: '찍어치기', coach: '코치', symptom: 'casting', summarizedAt: '2026-12-06' },
    videos: [{ vid: 'https://youtu.be/lP5j_D1gvk0?si=x', title: '영상', kind: 'main', uploadDate: null, length: '10:00', chapters: [{ t: '03:53', label: '힌지' }, { t: '12:00', label: '영상보다 뒤' }] }],
    onePoint: '왼손은 풀고 오른손은 버틴다', cues: [{ tag: '세팅', text: 'a', src: 'V1 01:00' }, { tag: '동작', text: 'b', src: '보충' }, { tag: '주의', text: 'c', src: '11:00' }],
    steps: [{ no: 1, name: '한손', srcLabel: '쇼츠', reps: '5회', items: [{ id: 's1a', label: 'x', detail: '', src: 'V2 01:00' }, { id: 's1a', label: 'y', src: 'V1' }] }],
    troubles: [{ symptom: '뒤땅', kind: 'bad', cause: '', fix: '', gotoStep: 3, castCause: 'early', src: '' }, { symptom: '훅', kind: 'ok', gotoStep: 1, castCause: 'zzz' }] });
  const t = GC.lessonText('요약입니다\n```json\n' + JSON.stringify(base()) + '\n```\n끝');
  eq('Gemini 답 전체에서 ```json 블록만 꺼냄', !!(t.json && t.json.schema), true);
  eq('JSON이 없으면 안내', !!GC.lessonText('그냥 글').error, true);
  eq('둥근 따옴표·끝 쉼표는 너그럽게 읽음', GC.lessonText('{“schema”: “swn-lesson/v1”, "a": [1,2,],}').json.schema, 'swn-lesson/v1');
  eq('유튜브 주소 모양 4가지 → 11자리 ID', ['https://youtu.be/lP5j_D1gvk0?si=Sfhw8Q2KScDLjAAt', 'https://www.youtube.com/watch?v=lP5j_D1gvk0&t=3s', 'https://youtube.com/shorts/lP5j_D1gvk0', 'lP5j_D1gvk0'].map(GC.ytId), Array(4).fill('lP5j_D1gvk0'));
  const z = GC.normLesson(base()), L = z.lesson;
  eq('정상 → 저장 가능, id = ls_영상ID', [z.errors.length, L.id], [0, 'ls_lP5j_D1gvk0']);
  eq('영상 길이보다 뒤의 구간은 뺌', L.videos[0].chapters.map(c => c.t), ['03:53']);
  eq('근거: "V1 01:00" 그대로 · 보충 · 길이 넘는 시각은 영상 번호만 · 영상 1개면 "mm:ss"도 V1로', L.cues.map(c => c.src), ['V1 01:00', '보충', 'V1']);
  eq('없는 V2는 모름("") · 겹치는 항목 id는 바꿈', [L.steps[0].items[0].src, L.steps[0].items.map(x => x.id)], ['', ['s1a', 's1a_']]);
  eq('없는 STEP으로 가기는 뺌 · 모르는 castCause는 null · ok 종류 유지', L.troubles.map(x => [x.gotoStep, x.castCause, x.kind]), [[null, 'early', 'bad'], [1, null, 'ok']]);
  eq('원포인트 20자 넘음 → 경고만(저장은 됨)', [z.warns.some(w => w.includes('20자')), !!L], [false, true]);
  eq('Gemini가 "영상을 열 수 없음"이면 저장 막고 그 말 보여줌', GC.normLesson({ schema: 'swn-lesson/v1', error: '영상을 열 수 없음: 비공개' }).errors, ['Gemini: 영상을 열 수 없음: 비공개']);
  eq('양식 이름이 다르면 저장 막음', GC.normLesson(Object.assign(base(), { schema: 'x' })).lesson, null);
  eq('영상 주소가 없으면 저장 막음', GC.normLesson(Object.assign(base(), { videos: [{ title: 'a' }] })).lesson, null);
  eq('모르는 증상 → other', GC.normLesson(Object.assign(base(), { lesson: { symptom: 'putting' } })).lesson.symptom, 'other');
  eq('글 안 꺾쇠는 그대로 두고(화면에서 esc) 줄바꿈·제어문자는 공백', GC.normLesson(Object.assign(base(), { onePoint: '<b>a</b>\nb' })).lesson.onePoint, '<b>a</b> b'); }
// 21) [2026-12-09] 캐스팅 경계값(P6 각 목표 110 이하 🟢 · 130 이하 🟡 · 넘으면 🔴 / P6 손 0.85 이상 🟢 · 0.7 이상 🟡) + castSig
{ const st = (m, f, k) => GC.castReport(m, f).items.find(x => x.k === k).st, P = d => ({ tap_p6: { deg: d } }), F = { p6DegOk: true };
  eq('P6 각 110 / 110.01 / 130 / 130.01 → g·y·y·r', [110, 110.01, 130, 130.01].map(d => st(P(d), F, 'p6Deg')), ['g', 'y', 'y', 'r']);
  eq('P6 손 0.85 / 0.849 / 0.7 / 0.699 → g·y·y·r', [0.85, 0.849, 0.7, 0.699].map(v => st({ p6Hand: v }, { p6Ok: true }, 'p6Hand')), ['g', 'y', 'y', 'r']);
  eq('castSig: 🔴 → 1·r / 🟡 → 0.25·y / 원인 없음 → null', [GC.castSig(GC.castReport(P(131), F)).score, GC.castSig(GC.castReport(P(131), F)).light, GC.castSig(GC.castReport(P(120), F)).score, GC.castSig(GC.castReport(P(120), F)).light, GC.castSig(GC.castReport(P(100), F))], [1, 'r', 0.25, 'y', null]); }
// 22) [2026-12-09] 이전 백업으로 되돌리기: 예전 항목은 u=now로 되살리고, 지금만 있는 항목은 지움 표시(다음 합치기에서 안 돌아오게)
{ const now = '2026-12-09T10:00:00Z', D = d => '2026-12-0' + d, cur = { items: [{ id: 'a', u: D(5), v: 2 }, { id: 'b', u: D(6) }], del: { x: D(3) } }, old = { items: [{ id: 'a', u: D(1), v: 1 }, { id: 'c', u: D(2) }], del: { c: D(1), y: D(1) } };
  const r = GC.restoreItems(cur, old, now);
  eq('되살린 항목 = 예전 값 + u=now', r.items.map(x => [x.id, x.v || 0, x.u]), [['a', 1, now], ['c', 0, now]]);
  eq('지금만 있던 b는 지움 표시 · 되살린 c의 옛 지움 표시는 뺌 · 다른 표시는 유지', [r.del.b, 'c' in r.del, r.del.x, r.del.y], [now, false, D(3), D(1)]);
  const m = GC.mergeById(r.items, cur.items, r.del, cur.del);
  eq('되돌린 뒤 시트(지금)와 합쳐도 되돌린 상태가 이김', m.items.map(x => x.id + (x.u === now ? '=now' : '')).sort(), ['a=now', 'c=now']);
  eq('설정 되돌리기: 모든 칸 수정시각 = now → 합치기에서 이김', GC.mergeCfg({ k: 9, uMap: { k: '2026-12-08' } }, GC.restoreCfg({ k: 1, uMap: { k: '1' } }, now)).k, 1); }
// 21) [2026-12-22] 왼쪽 옆스핀도 이유로 잡음
{ const L = GC.judge({}, { sideSpin: -900 });
  eq('사이드스핀 L900 → 왼쪽 휨 점수 0.8', [L.length, (L[0] || {}).id, (L[0] || {}).score], [1, 'hook', 0.8]);
  eq('L400 → 기준(500) 미만', GC.judge({}, { sideSpin: -400 }).length, 0);
  eq('왼쪽 휨인데 AI=슬라이스 → 판단 보류', GC.consistency('slice', L).state, 'hold'); }
// 22) AI '뚜렷한 증상 없음'
eq('none + 근거 없음 → ok', GC.consistency('none', []).state, 'ok');
eq('none + 약한 근거 → 참고만', GC.consistency('none', [{ id: 'casting', score: 0.25 }]).state, 'weak');
eq('none + 뚜렷한 근거 → 판단 보류', GC.consistency('none', [{ id: 'casting', score: 1 }]).state, 'hold');
// 23) AI에 보내는 값: P6 각·진단 포함, castLoss 제외, 손 값은 소수 둘째 자리
{ const m = { headCm: 3.24, castLoss: 40, p6Hand: 0.65, impHand: -0.04, tap_p6: { deg: 145.4 }, castSig: {} };
  const rep = GC.castReport(m, { p6Ok: true, p6DegOk: true }), out = GC.aiMetrics(m, rep), j = JSON.stringify(out);
  eq('castLoss·castSig는 안 보냄', [j.includes('castLoss'), j.includes('castSig')], [false, false]);
  eq('P6 각(확인됨) 포함', [out.cast.항목.p6Deg.값, out.cast.항목.p6Deg.단위], [145, '°']);
  eq('P6 손 0.65 그대로(예전: 0.7로 반올림돼 기준을 넘음) · 상태·목표', [out.cast.항목.p6Hand.값, out.cast.항목.p6Hand.상태, out.cast.항목.p6Hand.목표], [0.65, '목표 벗어남', '0.85 이상']);
  eq('임팩트 손 −0.04', out.cast.항목.impHand.값, -0.04);
  eq('값마다 뜻·단위', [out.headCm.값, !!out.headCm.뜻, out.headCm.단위], [3.2, true, 'cm']);
  eq('원인 이름', out.cast.원인, '전환에서 일찍 풀림(캐스팅)');
  eq('P6 각이 확인 전이면 안 보냄', 'p6Deg' in GC.aiMetrics(m, GC.castReport(m, {})).cast.항목, false); }
// 24) 날짜는 기기 시간 기준(한국 오전 8시 = 세계 표준시 전날 23시)
{ process.env.TZ = 'Asia/Seoul'; const t = Date.parse('2026-12-21T23:05:00Z');
  eq('ymd: 한국 12-22', GC.ymd(t), '2026-12-22'); eq('localStamp', GC.localStamp('2026-12-21T23:05:00Z'), '2026-12-22 08:05'); eq('빈 값', GC.localStamp(''), ''); }
// 25) 자동 백업 조건: 24시간 지남 + 바뀐 것
{ const now = Date.parse('2026-12-22T00:00:00Z'), old = '2026-12-20T00:00:00Z', fresh = '2026-12-21T12:00:00Z';
  eq('24시간 지남 + 바뀜 → 백업', GC.needBackup(old, now, ['2026-12-21T00:00:00Z']), true);
  eq('바뀐 것 없음 → 안 함', GC.needBackup(old, now, ['2026-12-19T00:00:00Z']), false);
  eq('24시간 안 → 안 함', GC.needBackup(fresh, now, ['2026-12-21T13:00:00Z']), false);
  eq('백업한 적 없고 기록 있음 → 함 · 기록 없음 → 안 함', [GC.needBackup('', now, ['2026-12-01T00:00:00Z']), GC.needBackup('', now, [])], [true, false]); }
// 26) 내 영상 위 '지금 → 여기로'(가짜 좌표, 화면 100×100)
{ const lm = (hx, hy) => { const a = Array.from({ length: 33 }, () => [.5, .5]); Object.assign(a, { 11: [.55, .3], 12: [.45, .3], 23: [.54, .6], 24: [.46, .6], 15: [hx, hy], 16: [hx, hy] }); return a; }, r2 = x => x && [x.now, x.to].map(p => p.map(v => +v.toFixed(2)));
  eq('P6: 손이 높으면 골반 높이·뒤쪽 골반 앞으로', r2(GC.fixTarget('early', { lm: lm(.35, .45), W: 100, H: 100 })), [[.35, .45], [.46, .6]]);
  eq('P6: 이미 골반 높이면 표시 없음', GC.fixTarget('early', { lm: lm(.45, .6), W: 100, H: 100 }), null);
  eq('임팩트: 어드레스 자리 + 몸통 10%(0.03)', r2(GC.fixTarget('flip', { lm: lm(.44, .6), lmA: lm(.5, .6), W: 100, H: 100 })), [[.44, .6], [.53, .6]]);
  eq('임팩트: 왼손잡이는 반대쪽', r2(GC.fixTarget('flip', { lm: lm(.56, .6), lmA: lm(.5, .6), hand: 'L', W: 100, H: 100 })), [[.56, .6], [.47, .6]]);
  const t = GC.fixTarget('hinge', { tap: { grip: [.5, .5], sh: [.7, .5], head: [.3, .5] }, W: 100, H: 100 }), ang = Math.atan2(Math.abs(t.to[1] - .5), t.to[0] - .5) * 180 / Math.PI;
  eq('톱: 180° → 목표 100° 자리, 길이 그대로', [Math.round(ang), +Math.hypot(t.to[0] - .5, t.to[1] - .5).toFixed(2)], [100, .2]);
  eq('관절·2탭 없으면 표시 없음', [GC.fixTarget('early', {}), GC.fixTarget('hinge', {}), GC.fixTarget('flip', { lm: lm(.4, .6) })], [null, null, null]); }
// 27) 3D 파일 번호: 앱(G3_V)과 서비스워커(G3_CACHE)가 같아야 폰이 새 그림을 받음
{ const rd = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'); eq('G3_V = G3_CACHE', (rd('sw.js').match(/swingnote-g3d-(\w+)/) || [])[1], (rd('src/app.html').match(/G3_V = '(\w+)'/) || [0, 'x'])[1]); }
console.log(`\n${pass}개 통과 / ${fail}개 실패`); process.exit(fail ? 1 : 0);
