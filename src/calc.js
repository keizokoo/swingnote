// <CALC> 순수 계산 함수 (DOM 없음 — Node 테스트 대상). 좌표: 정규화(0~1), y는 아래로 증가.
const GC = (() => {
  const LM = { nose: 0, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24 };
  const isNum = v => typeof v === 'number' && isFinite(v);
  const median = a => { const b = a.filter(isNum).slice().sort((x, y) => x - y); if (!b.length) return NaN; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  // 빈 값(null)을 앞뒤 값으로 선형 보간
  function interp(a){
    const o = a.slice(), n = o.length; let last = -1;
    for (let i = 0; i < n; i++) {
      if (!isNum(o[i])) continue;
      if (last < 0) for (let j = 0; j < i; j++) o[j] = o[i];
      else for (let j = last + 1; j < i; j++) o[j] = o[last] + (o[i] - o[last]) * (j - last) / (i - last);
      last = i;
    }
    if (last < 0) return o.map(() => NaN);
    for (let j = last + 1; j < n; j++) o[j] = o[last];
    return o;
  }
  const median3 = a => a.map((v, i) => (i === 0 || i === a.length - 1) ? v : median([a[i - 1], v, a[i + 1]]));
  const medianK = (a, k) => a.map((v, i) => median(a.slice(Math.max(0, i - k), i + k + 1).filter(isNum)));
  const meanK = (a, k) => a.map((v, i) => { let s = 0, c = 0; for (let j = i - k; j <= i + k; j++) if (j >= 0 && j < a.length && isNum(a[j])) { s += a[j]; c++; } return c ? s / c : NaN; });
  function argExt(a, lo, hi, cmp){ let b = -1; for (let i = Math.max(0, lo); i <= Math.min(a.length - 1, hi); i++) if (isNum(a[i]) && (b < 0 || cmp(a[i], a[b]))) b = i; return b; }

  // 손목 높이(wy) + 몸 움직임량(energy)으로 6단계 프레임 찾기
  // 규칙: ①손이 가장 빨리 내려오는 프레임 = 다운스윙 ②그 뒤 0.27초 안 손이 가장 낮은 곳 = 임팩트 무렵
  // ③그 앞 0.85초 안 손이 가장 높은 곳 근처 정지 구간의 3/4 지점 = 톱 ④톱→임팩트 높이차 25%/35% 지점 = P5/P6
  // ⑤톱 앞에서 손이 어드레스 높이를 벗어나기 직전 - 0.2초 = 어드레스 ⑥임팩트 0.33초 뒤 몸이 멈춘 가장 긴 구간에서, 멈춘 뒤 0.33초(자세가 완전히 잡힌 때) = 피니시
  function detectPhases(wyRaw, energyRaw, fps){
    fps = fps || 30;
    const n = wyRaw.length, notes = [];
    // 고속 촬영(GDR 120fps 등): 프레임 간격이 짧아 한 프레임 차이가 작으므로 창 크기를 fps/30배로 넓힌다(30fps는 예전과 동일)
    const h = Math.max(1, Math.round(fps / 30));
    const s = h > 1 ? medianK(interp(wyRaw), h) : median3(interp(wyRaw));
    if (n < 10 || !isNum(s[0])) return { ok: false, notes: ['자세 인식 실패'] };
    let k = -1, best = 0;
    for (let i = h; i < n - h; i++) { const v = s[i + h] - s[i - h]; if (v > best) { best = v; k = i; } }
    if (k < 0) return { ok: false, notes: ['다운스윙을 찾지 못함'] };
    const r = h > 1 ? medianK(interp(wyRaw), Math.round(h / 2)) : interp(wyRaw); // 끝점(톱·임팩트)은 원래 값으로 — 3점 중앙값은 최고·최저점을 1프레임 밀 수 있음
    const impact = argExt(r, k, k + Math.round(0.27 * fps), (a, b) => a > b);
    let top = argExt(r, k - Math.round(0.85 * fps), k, (a, b) => a < b);
    let topY = r[top]; const impY = r[impact], amp = impY - topY;
    // 톱 = 손이 최고점 근처(높이차 3% 안)에 머문 '정지 구간'의 3/4 지점 — 멈췄다가 내려가기 직전.
    // 최고점 한 프레임만 고르면 정지 구간(약 8프레임) 안에서 인식 오차로 4프레임까지 흔들려서 이렇게 정함.
    { let a = top, z = top; const lim = topY + 0.03 * amp, lo = Math.max(0, k - Math.round(0.85 * fps));
      while (a - 1 >= lo && r[a - 1] <= lim) a--; while (z + 1 <= k && r[z + 1] <= lim) z++;
      top = a + Math.round(0.75 * (z - a)); topY = r[top]; }
    // 고속 촬영은 톱에서 손이 천천히 미세하게 움직여 3% 안 정지 구간이 너무 짧게 잡힘 → 15%로 넓혀 '내려가기 직전'을 찾는다
    if (h > 1) { let a = top, z = top; const lim = topY + 0.15 * amp, lo = Math.max(0, k - Math.round(0.85 * fps));
      while (a - 1 >= lo && r[a - 1] <= lim) a--; while (z + 1 <= k && r[z + 1] <= lim) z++;
      top = a + Math.round(0.75 * (z - a)); topY = r[top]; }
    if (amp < 0.05) notes.push('손 높이 변화가 작아 신뢰도 낮음');
    let p5 = impact, p6 = impact;
    for (let i = top + 1; i <= impact; i++) if (s[i] >= topY + 0.25 * amp) { p5 = i; break; }
    for (let i = top + 1; i <= impact; i++) if (s[i] >= topY + 0.35 * amp) { p6 = i; break; }
    const addrY = median(s.slice(0, Math.max(5, Math.round(top * 0.5))));
    let ta = 0;
    for (let i = top; i >= 0; i--) if (s[i] >= addrY - 0.03 * (addrY - topY)) { ta = i; break; }
    const address = Math.max(0, ta - Math.round(0.2 * fps));
    // 피니시
    // 움직임량은 '1/30초당 이동'으로 맞춘다(120fps면 프레임당 이동이 1/4이라 ×4)
    const e = meanK(interp(energyRaw || []), 2);
    const base = median(e.slice(0, Math.max(3, address)));
    const thr = Math.max(0.0035, 2.5 * (isNum(base) ? base : 0));
    let finish = Math.min(n - 1, impact + fps), bestLen = 0;
    const st = impact + Math.round(0.33 * fps), enough = Math.round(0.6 * fps);
    // 가장 긴 정지 구간을 고르되, 0.6초 이상 멈춘 첫 구간이 나오면 거기서 끝(피니시 뒤 손을 내리고 쉬는 구간을 피니시로 잡지 않게)
    for (let i = st; i < n && bestLen < enough; ) {
      if (!(e[i] < thr)) { i++; continue; }
      let j = i, gap = 0;
      while (j + 1 < n && (e[j + 1] < thr || (gap < h && j + 2 < n && e[j + 2] < thr))) { if (!(e[j + 1] < thr)) gap++; j++; }
      if (j - i + 1 > bestLen) { bestLen = j - i + 1; finish = Math.min(j, i + Math.round(0.33 * fps)); }
      i = j + 1;
    }
    // 고속 촬영: 프레임마다 인식 흔들림이 그대로 남아 '몸이 멈춘 구간'이 끊겨 보임 → 손 위치로 판단.
    // 임팩트 뒤 1.5초 안에서 손이 가장 높이 올라간 높이(±5%)에 처음 도달한 때 + 0.33초(그 구간 끝을 넘지 않게) = 피니시
    if (h > 1) {
      const hi = argExt(r, impact + 1, impact + Math.round(1.5 * fps), (a, b) => a < b);
      if (hi > 0) { const lim = r[hi] + 0.05 * amp; let i0 = hi, z = hi;
        while (i0 - 1 > impact && r[i0 - 1] <= lim) i0--; while (z + 1 < n && r[z + 1] <= lim) z++;
        finish = Math.min(z, i0 + Math.round(0.33 * fps)); bestLen = z - i0 + 1; }
    }
    if (!bestLen) notes.push('피니시 정지 구간 없음 — 임팩트+1초로 대체');
    const conf = Math.max(0, Math.min(1, amp / 0.15)) * (bestLen ? 1 : 0.8);
    return { ok: true, address, top, p5, p6, impact, finish, conf: +conf.toFixed(2), notes };
  }

  // 손목 평균 높이와 프레임별 움직임량(주요 13점 평균 이동거리)
  // 빠른 분석용: 1차로 step프레임마다 건너뛰며 찾은 결과(r1)로, 원래 프레임 기준 '전부 인식할 구간'을 정한다.
  // 톱 판정이 다운스윙 앞 0.85초를 보므로 임팩트 앞 0.9초(1차 톱이 더 앞이면 거기서 0.1초 앞)부터 임팩트 뒤 0.15초까지.
  function denseWindow(r1, step, fps, n){
    if (!r1 || !r1.ok) return null;
    const imp = r1.impact * step, a = Math.min(imp - Math.round(0.9 * fps), r1.top * step - Math.round(0.1 * fps));
    return [Math.max(0, a), Math.min(n - 1, imp + Math.round(0.15 * fps))];
  }
  function seriesFrom(poses){
    const idx = [0, 11, 12, 13, 14, 15, 16, 23, 24];
    const wy = poses.map(p => p && p.lm ? (p.lm[15][1] + p.lm[16][1]) / 2 : null);
    const en = poses.map((p, i) => {
      const q = poses[i - 1]; if (!p || !p.lm || !q || !q.lm) return null;
      return idx.reduce((s, k) => s + Math.hypot(p.lm[k][0] - q.lm[k][0], p.lm[k][1] - q.lm[k][1]), 0) / idx.length;
    });
    return { wy, en };
  }

  // 각도: 꼭짓점 v에서 a, b로 향하는 두 선의 사잇각(도). 화면 비율(w,h) 보정.
  function angleAt(v, a, b, w, h){
    w = w || 1; h = h || 1;
    const ax = (a[0] - v[0]) * w, ay = (a[1] - v[1]) * h, bx = (b[0] - v[0]) * w, by = (b[1] - v[1]) * h;
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (!na || !nb) return NaN;
    const c = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (na * nb)));
    return Math.acos(c) * 180 / Math.PI;
  }
  // 3D 관절각(어깨-팔꿈치-손목)
  function angle3(a, v, b){
    const p = [a[0] - v[0], a[1] - v[1], a[2] - v[2]], q = [b[0] - v[0], b[1] - v[1], b[2] - v[2]];
    const np = Math.hypot(...p), nq = Math.hypot(...q); if (!np || !nq) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (np * nq)))) * 180 / Math.PI;
  }
  const normDeg = d => ((d % 360) + 540) % 360 - 180;
  // 위에서 내려다본(x-z 평면) 좌우 두 점을 잇는 선의 방향(도)
  const yaw = (L, R) => Math.atan2(L[2] - R[2], L[0] - R[0]) * 180 / Math.PI;
  // 어드레스 대비 회전량. 백스윙 방향을 +로 맞춘다(톱의 부호 기준).
  function rotations(wA, wT, wI){
    if (!wA || !wT) return null;
    const sh = w => yaw(w[11], w[12]), hp = w => yaw(w[23], w[24]);
    const shT = normDeg(sh(wT) - sh(wA)), hpT = normDeg(hp(wT) - hp(wA));
    const sign = shT < 0 ? -1 : 1;
    const out = { shTop: Math.abs(shT), hipTop: sign * hpT, xFactor: Math.abs(shT) - sign * hpT };
    if (wI) { out.hipImpactOpen = -sign * normDeg(hp(wI) - hp(wA)); out.shImpactOpen = -sign * normDeg(sh(wI) - sh(wA)); }
    return out;
  }
  // 머리(코) 이동: 상체 길이 대비 비율 → cm(상체 길이 cm 가정값)
  function headMove(lmA, lmB, w, h, torsoCm){
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const sh = mid(lmA[11], lmA[12]), hp = mid(lmA[23], lmA[24]);
    const torsoPx = Math.hypot((sh[0] - hp[0]) * w, (sh[1] - hp[1]) * h);
    if (!torsoPx) return null;
    const dx = (lmB[0][0] - lmA[0][0]) * w, dy = (lmB[0][1] - lmA[0][1]) * h, k = (torsoCm || 50) / torsoPx;
    return { dxCm: dx * k, dyCm: dy * k, cm: Math.hypot(dx, dy) * k };
  }
  // 캐스팅 지표: 톱 → P6 사이 팔-샤프트 사잇각이 얼마나 풀렸나(+면 손실)
  const castingLoss = (topDeg, p6Deg) => (isNum(topDeg) && isNum(p6Deg)) ? p6Deg - topDeg : NaN;

  // 측정값 → 증상 후보(점수 높은 순). 근거 문장을 함께 돌려준다.
  function judge(m, ball){
    m = m || {}; ball = ball || {};
    const c = [];
    const add = (id, score, why) => { if (score > 0) c.push({ id, score: +score.toFixed(2), why }); };
    if (isNum(m.castLoss)) add('casting', (m.castLoss - 15) / 15, `톱→P6 팔-샤프트 각이 ${m.castLoss.toFixed(0)}° 풀림(기준 15°)`);
    if (isNum(ball.sideSpin)) add('slice', (ball.sideSpin - 500) / 500, `사이드스핀 R${ball.sideSpin.toFixed(0)}rpm(기준 500)`);
    if (isNum(ball.faceOpen)) add('slice', (ball.faceOpen - 3) / 3, `페이스 ${ball.faceOpen.toFixed(1)}° 열림(기준 3°)`);
    // 아래 기준값(4·5·12cm)은 시연용 가정값 — 광각·2D라 실제 영상이 10개 이상 모이면 다시 맞춘다
    if (isNum(m.headDyCm)) { add('fat', (m.headDyCm - 4) / 4, `임팩트 때 머리 ${m.headDyCm.toFixed(1)}cm 내려감(기준 4cm)`); add('top', (-m.headDyCm - 5) / 5, `임팩트 때 머리 ${(-m.headDyCm).toFixed(1)}cm 올라감(기준 5cm)`); }
    if (isNum(m.handOutCm)) add('shank', (m.handOutCm - 12) / 8, `임팩트 때 손이 어드레스보다 공 쪽으로 ${m.handOutCm.toFixed(1)}cm(기준 12cm)`);
    const by = {}; c.forEach(x => { if (!by[x.id] || by[x.id].score < x.score) by[x.id] = x; });
    return Object.values(by).sort((a, b) => b.score - a.score);
  }
  // AI 판단과 측정 판정이 어긋나면 '판단 보류'
  function consistency(aiId, cands){
    const strong = (cands || []).filter(x => x.score >= 0.5);
    if (!aiId) return { state: 'hold', msg: 'AI 응답에 증상이 없음' };
    if (!strong.length) return { state: 'weak', msg: '측정 근거가 약함 — AI 의견 참고만' };
    if (strong.some(x => x.id === aiId)) return { state: 'ok', msg: '측정값과 일치' };
    return { state: 'hold', msg: `측정값은 ${strong.map(x => x.id).join(', ')} 쪽 — 판단 보류` };
  }

  // 마이라이프 Shop.mergeById 재사용 + 항목 안 del(삭제 표시) 지원. 수정시각 u가 최신인 쪽이 이긴다.
  function mergeById(local, remote, delL, delR){
    const del = Object.assign({}, delR || {});
    Object.keys(delL || {}).forEach(k => { if (!del[k] || delL[k] > del[k]) del[k] = delL[k]; });
    const map = new Map();
    (local || []).concat(remote || []).forEach(x => { if (!x || !x.id) return; const cur = map.get(x.id); if (!cur || String(x.u || '') > String(cur.u || '')) map.set(x.id, x); });
    const out = [];
    map.forEach((x, id) => { if (x.del && (!del[id] || x.del > del[id])) del[id] = x.del; if (del[id] && String(del[id]) >= String(x.u || '')) return; out.push(x); });
    return { items: out, del };
  }
  // 설정 병합(마이라이프 cfg 방식): 키별 수정시각(uMap)이 최신인 값
  function mergeCfg(local, remote){
    const L = local || {}, R = remote || {}, out = Object.assign({}, L), uL = L.uMap || {}, uR = R.uMap || {}, uMap = Object.assign({}, uL);
    Object.keys(R).forEach(k => { if (k === 'uMap') return; if (String(uR[k] || '') > String(uL[k] || '')) { out[k] = R[k]; uMap[k] = uR[k]; } });
    out.uMap = uMap; return out;
  }
  // 촬영 방향 판별(2026-12-06-h): 어드레스 무렵 '어깨 폭·골반 폭(화면 가로)' ÷ '몸통 길이'.
  // 앞에서(FO) 찍으면 어깨·골반이 옆으로 벌어져 보이고(약 0.6 이상), 뒤에서(DTL) 찍으면 겹쳐 보여 작다(약 0.35 이하).
  // 짝 영상 2개는 서로 비교해 큰 쪽 = 앞(가장 확실). 혼자일 때 기준값 0.6/0.35는 임시값(실제 영상 모이면 재조정).
  function viewScore(frames, address, fps, W, H){
    fps = fps || 30; W = W || 1; H = H || 1;
    const n = (frames || []).length, a = isNum(address) ? address : 0, out = [];
    const take = (lo, hi) => { for (let i = Math.max(0, lo); i <= Math.min(n - 1, hi); i++) { const f = frames[i], l = f && f.lm; if (!l || !l[24]) continue;
      const sh = Math.abs(l[11][0] - l[12][0]) * W, hp = Math.abs(l[23][0] - l[24][0]) * W;
      const tx = ((l[11][0] + l[12][0]) - (l[23][0] + l[24][0])) / 2 * W, ty = ((l[11][1] + l[12][1]) - (l[23][1] + l[24][1])) / 2 * H, t = Math.hypot(tx, ty);
      if (t > 0) out.push((sh + hp) / 2 / t); } };
    take(a - Math.round(0.5 * fps), a + Math.round(0.25 * fps));
    if (out.length < 3) take(0, Math.round(n * 0.3));
    return out.length ? Math.round(median(out) * 1000) / 1000 : NaN;
  }
  // 짝 2개: 점수 차가 0.08 이상이면 [첫째, 둘째] 방향, 애매하면 null
  function pairView(a, b){ if (!isNum(a) || !isNum(b) || Math.abs(a - b) < 0.08) return null; return a > b ? ['FO', 'DTL'] : ['DTL', 'FO']; }
  // 혼자: 확실할 때만 방향, 애매하면 ''(기존 값 유지)
  function soloView(s){ return !isNum(s) ? '' : s >= 0.6 ? 'FO' : s <= 0.35 ? 'DTL' : ''; }
  // QED_20251022120747045_15753.mp4 → 2025-10-22 12:07
  function parseName(name){
    const m = /(20\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(name || '');
    if (!m) return null;
    const src = /^QED/i.test(name) ? 'QED' : /^UDR/i.test(name) ? 'UDR' : '';
    // stamp(초 단위)가 같으면 같은 스윙을 다른 각도에서 찍은 '짝 영상'(QED는 뒤쪽·정면 2개를 내보냄)
    return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}`, source: src, stamp: m[1] + m[2] + m[3] + m[4] + m[5] + (m[6] || '') };
  }
  return { LM, median, interp, median3, meanK, detectPhases, denseWindow, seriesFrom, angleAt, angle3, normDeg, yaw, rotations, headMove, castingLoss, judge, consistency, mergeById, mergeCfg, parseName, viewScore, pairView, soloView };
})();
// </CALC>
if (typeof module !== 'undefined') module.exports = GC;
