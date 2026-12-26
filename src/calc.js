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
  // opt(2026-12-06-i, 없으면 예전과 같음): { gap: P5↔P6 최소 간격(프레임), topWin: 톱을 리드손목 최고점 ±몇 프레임 안으로(0=끔),
  //   lead: 리드손목 높이[], hip: 트레일 골반 높이[], knee: 트레일 무릎 높이[], vis: 리드손목 인식 확률[], p6Thigh: 골반→무릎 사이 몇 % 지점에 처음 닿으면 P6 }
  function detectPhases(wyRaw, energyRaw, fps, opt){
    fps = fps || 30; opt = opt || {};
    const n = wyRaw.length, notes = [], issues = [];
    // 고속 촬영(GDR 120fps 등): 프레임 간격이 짧아 한 프레임 차이가 작으므로 창 크기를 fps/30배로 넓힌다(30fps는 예전과 동일)
    const h = Math.max(1, Math.round(fps / 30));
    const s = h > 1 ? medianK(interp(wyRaw), h) : median3(interp(wyRaw));
    if (n < 10 || !isNum(s[0])) return { ok: false, notes: ['자세 인식 실패'] };
    let k = -1, best = 0;
    // [2026-12-06-p] 영상 첫 0.4초에선 다운스윙을 찾지 않음(백스윙이 그보다 짧을 수 없음). QED 다시 추출 때 첫 프레임이 '이전 장면(피니시)'으로 읽혀
    // 손이 위→아래로 크게 '떨어진' 것처럼 보여 단계가 모두 f0~f5로 무너졌음(정희님 화면 2026-12-06)
    const k0 = Math.max(h, Math.min(Math.round(0.4 * fps), Math.floor(n / 3)));
    for (let i = k0; i < n - h; i++) { const v = s[i + h] - s[i - h]; if (v > best) { best = v; k = i; } }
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
    // [2026-12-06-i] 톱 = 리드손목이 가장 높은 프레임 ±topWin 안(설정값, 0이면 끔). 고속 촬영은 톱에서 손이 0.3초 가까이 거의 같은 높이라
    // '가장 높은 한 프레임'이 흔들림으로 정해져서(GDR 2: 최고점 f172 vs 눈으로 확인한 톱 f208) 기본값을 끔으로 둔다.
    const topWin = isNum(opt.topWin) ? opt.topWin : 0;
    if (topWin > 0) {
      const lead = opt.lead && opt.lead.some(isNum) ? (h > 1 ? medianK(interp(opt.lead), Math.round(h / 2)) : interp(opt.lead)) : r;
      const pk = argExt(lead, k - Math.round(0.85 * fps), k, (a, b) => a < b);
      if (pk >= 0 && Math.abs(top - pk) > topWin) { top = pk + Math.sign(top - pk) * topWin; topY = r[top]; notes.push(`톱을 리드손목 최고점(f${pk}) ±${topWin} 안으로 맞춤`); }
    }
    // [2026-12-06-o] P5·P6 = 톱→임팩트 손 높이 변화의 47%·74%에 '가장 가까운' 프레임(정희님이 직접 고친 GDR 7I 17:13: P5 48%·P6 76%,
    // QED A P6 f77 = 59%~93% 사이 30fps 한 칸). 예전 25%·35%는 P6가 2~10프레임(120fps) 이르게 잡혔음(샤프트가 아직 세워진 프레임).
    const fr5 = isNum(opt.p5Frac) ? opt.p5Frac : 0.47, fr6 = isNum(opt.p6Frac) ? opt.p6Frac : 0.74;
    const near = f => { const t = topY + f * amp; for (let i = top + 1; i <= impact; i++) if (s[i] >= t) return i - 1 > top && t - s[i - 1] < s[i] - t ? i - 1 : i; return -1; };
    let p5 = near(fr5), p6 = near(fr6);
    if (p5 < 0 || p6 < 0) issues.push('P5·P6 높이 기준을 못 찾음');
    if (p6 < 0) p6 = impact - 1; if (p5 < 0) p5 = p6 - 1;
    // [2026-12-06-i] P6 후보 = 다운스윙 중 리드손목이 트레일 골반~무릎 사이 상단(허벅지 높이)에 처음 닿은 프레임. 클럽은 자동으로 못 찾으므로 '후보'.
    // 골반·무릎·손목 인식이 있을 때만 쓰고, 높이 비율(35%) 기준과 0.1초 넘게 다르면 '수동 확인'으로 돌린다.
    const L = opt.lead && opt.lead.some(isNum) ? interp(opt.lead) : null, HP = opt.hip && opt.hip.some(isNum) ? interp(opt.hip) : null, KN = opt.knee && opt.knee.some(isNum) ? interp(opt.knee) : null;
    if (L && HP && KN) {
      const hipY = median(HP.slice(top, impact + 1)), kneeY = median(KN.slice(top, impact + 1));
      if (isNum(hipY) && isNum(kneeY) && kneeY > hipY) {
        const lim = hipY + (isNum(opt.p6Thigh) ? opt.p6Thigh : 0.1) * (kneeY - hipY), Ls = h > 1 ? medianK(L, Math.round(h / 2)) : L;
        let q = -1; for (let i = top + 1; i <= impact; i++) if (Ls[i] >= lim) { q = i; break; }
        // [2026-12-06-o] 허벅지 기준은 '점검용'으로만: 뒤쪽(DTL)·MediaPipe 골반 점이 낮아 손이 임팩트까지 허벅지에 안 닿는 일이 흔함(17:13 GDR)
        if (q >= 0 && Math.abs(q - p6) > Math.round(0.1 * fps)) issues.push(`P6 두 기준이 다름(허벅지 f${q} / 높이 비율 f${p6})`);
      } else issues.push('골반·무릎 위치가 이상해 P6 허벅지 기준을 못 씀');
    }
    // [2026-12-06-i] 순서 강제: 톱 < P5 < P6 < 임팩트, P5↔P6 최소 간격(fps별 설정값). 예전엔 120fps에서 두 기준(25%·35%)을 같은 프레임에 넘어 P5 = P6이 될 수 있었음.
    const gap = Math.max(1, isNum(opt.gap) ? Math.round(opt.gap) : Math.max(1, Math.round(fps / 40)));
    p6 = Math.min(p6, impact - 1);
    if (p5 > p6 - gap) { issues.push(`P5·P6가 ${p5 >= p6 ? '같은 프레임' : '너무 가까움'}(f${p5}/f${p6}) → P5를 f${p6 - gap}로 앞당김`); p5 = p6 - gap; }
    if (p5 <= top) { p5 = top + 1; if (p6 - p5 < gap) p6 = Math.min(impact - 1, p5 + gap); }
    if (isNum(opt.vis && opt.vis[top]) && opt.vis[top] < 0.5 || isNum(opt.vis && opt.vis[p6]) && opt.vis[p6] < 0.5) issues.push('톱·P6에서 리드손목 인식이 불확실');
    const addrY = median(s.slice(0, Math.max(5, Math.round(top * 0.5))));
    // [2026-12-06-o] 임팩트 점검: 임팩트면 손이 어드레스 높이로 거의 돌아와야 함(실제 영상 QED A 89%·GDR 1 83%·GDR 2 86%·17:13 98%).
    // 16:27 GDR은 60% — 임팩트 직전이 흐려 손목을 놓쳐서 P6 무렵을 임팩트로 잡음 → 위치는 그대로 두고 '확인 필요'로
    { const ret = addrY > topY ? (impY - topY) / (addrY - topY) : NaN, lim = isNum(opt.impRet) ? opt.impRet : 0.75;
      if (isNum(ret) && ret < lim) issues.push(`임팩트에서 손이 어드레스 높이로 ${Math.round(ret * 100)}%만 돌아옴 — 흐려서 놓쳤을 수 있어요(임팩트 확인)`); }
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
    // [2026-12-06-p] 톱→임팩트가 0.12초보다 짧으면(실제 0.25~0.35초) 영상 읽기가 꼬였을 가능성 → 확인 필요
    if (impact - top < Math.round(0.12 * fps)) issues.push(`톱→임팩트가 ${Math.round((impact - top) * 1000 / fps)}ms로 너무 짧음 — 영상 읽기 확인(다시 자동 추출)`);
    const ph = { address, top, p5, p6, impact, finish };
    phaseIssues(ph, gap).forEach(x => issues.push(x));
    // 신뢰도: 손 높이 변화량 × 피니시 정지 구간 × (중복·역전·인식 불확실이 있으면 낮춤). 예전엔 순서가 틀려도 100%로 나왔음.
    const conf = Math.max(0, Math.min(1, amp / 0.15)) * (bestLen ? 1 : 0.8) * Math.pow(0.6, Math.min(2, issues.length));
    return Object.assign({ ok: true }, ph, { conf: +conf.toFixed(2), notes, issues, gap });
  }
  // 단계 순서 점검(자동·수동 모두): 어드레스 < 톱 < P5 < P6 < 임팩트 < 피니시, 같은 프레임 금지, P5↔P6 최소 간격
  const PH_KEYS = ['address', 'top', 'p5', 'p6', 'impact', 'finish'], PH_NAME = { address: '어드레스', top: '톱', p5: 'P5', p6: 'P6', impact: '임팩트', finish: '피니시' };
  function phaseIssues(ph, gap){
    if (!ph) return ['단계 없음'];
    const out = [];
    for (let i = 1; i < PH_KEYS.length; i++) { const a = ph[PH_KEYS[i - 1]], b = ph[PH_KEYS[i]];
      if (!isNum(a) || !isNum(b)) { out.push(PH_NAME[PH_KEYS[i]] + ' 프레임 없음'); continue; }
      if (a === b) out.push(`${PH_NAME[PH_KEYS[i - 1]]}·${PH_NAME[PH_KEYS[i]]} 같은 프레임(f${a})`);
      else if (a > b) out.push(`${PH_NAME[PH_KEYS[i - 1]]}(f${a})가 ${PH_NAME[PH_KEYS[i]]}(f${b})보다 뒤`); }
    if (isNum(ph.p5) && isNum(ph.p6) && ph.p6 > ph.p5 && ph.p6 - ph.p5 < (gap || 1)) out.push(`P5↔P6 간격 ${ph.p6 - ph.p5}프레임(최소 ${gap})`);
    return out;
  }
  // 샤프트(그립 끝→헤드) 기울기: 수평에서 몇 도(0~90), 헤드가 그립보다 위인지. 화면 비율(w,h) 보정.
  function shaftTilt(grip, head, w, h){
    const dx = (head[0] - grip[0]) * (w || 1), dy = (head[1] - grip[1]) * (h || 1);
    if (!dx && !dy) return null;
    return { deg: Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI, headAbove: dy < 0 };
  }
  // P6 검증: 샤프트가 수평 ±tol° 밖이면 P6가 아닐 수 있음. 헤드가 위 = 아직 덜 내려옴 → ▶(다음 프레임), 아래 = 지나침 → ◀
  function p6Check(tilt, tol){
    if (!tilt) return null; tol = isNum(tol) ? tol : 20;
    return tilt.deg <= tol ? { ok: true, deg: tilt.deg } : { ok: false, deg: tilt.deg, dir: tilt.headAbove ? 'next' : 'prev' };
  }
  // 목표 판정(신뢰도와 별개): t = { type: 'max', good, warn }(|값| ≤ good 🟢, ≤ warn 🟡, 넘으면 🔴) 또는 { type: 'min', good, warn }(값 ≥ good 🟢, ≥ warn 🟡)
  function metricState(v, t){
    if (!isNum(v) || !t) return 'u';
    if (t.type === 'min') return v >= t.good ? 'g' : v >= t.warn ? 'y' : 'r';
    const a = Math.abs(v); return a <= t.good ? 'g' : a <= t.warn ? 'y' : 'r';
  }
  // 내 최근 평균 대비(작을수록 좋은 값): hist = 신뢰도 있는 지난 측정값(최근 순). minN개 미만이면 null(숫자만 표시)
  function trend(cur, hist, minN, band, last){
    const h = (hist || []).filter(isNum).slice(0, last || 10);
    if (!isNum(cur) || h.length < (minN || 5)) return null;
    const avg = h.reduce((s, x) => s + x, 0) / h.length, d = cur - avg;
    return { avg, n: h.length, diff: d, state: Math.abs(d) <= (isNum(band) ? band : 3) ? 'same' : d < 0 ? 'better' : 'worse' };
  }
  // 직전 대비 급변(오류로 단정하지 않고 ⚪ 처리용)
  const jump = (cur, prev, lim) => isNum(cur) && isNum(prev) && Math.abs(cur - prev) >= lim;
  // 베스트 후보 점수: 판정 가능한 A 지표 평균(🟢1·🟡0.5·🔴0, ⚪ 제외) + 캐스팅 가감(최대 ±0.5).
  // [2026-12-22] 캐스팅 가감 = 확인된 P6 팔–샤프트 각(목표보다 작을수록 +, 80°당 1점) − 캐스팅 원인(castSig) 점수의 1/4.
  // 예전엔 톱→P6 풀린 각(castLoss)이라 P6 150° 스윙을 106° 스윙보다 먼저 추천했음. P6 각이 확인 전이면 각으로는 가감 없음. A 지표가 하나도 없으면 NaN(후보 아님)
  function candScore(states, cast){
    const v = (states || []).filter(s => s === 'g' || s === 'y' || s === 'r').map(s => s === 'g' ? 1 : s === 'y' ? 0.5 : 0);
    if (!v.length) return NaN;
    const c = cast || {}, adj = (isNum(c.p6Deg) ? (CAST_T.p6Deg[0] - c.p6Deg) / 80 : 0) - (c.sig && isNum(c.sig.score) ? c.sig.score / 4 : 0);
    return v.reduce((s, x) => s + x, 0) / v.length + Math.max(-0.5, Math.min(0.5, adj));
  }
  // [2026-12-22] 날짜·시각은 기기 시간 기준(toISOString은 세계 표준시라 한국에선 오전 9시 전에 어제가 됨)
  const p2 = n => String(n).padStart(2, '0');
  function ymd(t){ const d = t == null ? new Date() : new Date(t); return isNaN(d) ? '' : `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
  function localStamp(t){ if (!t) return ''; const d = new Date(t); return isNaN(d) ? '' : `${ymd(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }
  // [2026-12-22] 앱을 열 때 자동 백업: 마지막 백업이 24시간 지났고, 그 뒤 바뀐 것(수정시각)이 있을 때만
  function needBackup(lastSync, now, stamps){
    const last = String(lastSync || ''), due = !last || !(Date.parse(last) > now - 864e5);
    return due && (stamps || []).some(s => s && String(s) > last);
  }

  // 손목 평균 높이와 프레임별 움직임량(주요 13점 평균 이동거리)
  // 빠른 분석용: 1차로 step프레임마다 건너뛰며 찾은 결과(r1)로, 원래 프레임 기준 '전부 인식할 구간'을 정한다.
  // 톱 판정이 다운스윙 앞 0.85초를 보므로 임팩트 앞 0.9초(1차 톱이 더 앞이면 거기서 0.1초 앞)부터 임팩트 뒤 0.15초까지.
  function denseWindow(r1, step, fps, n){
    if (!r1 || !r1.ok) return null;
    const imp = r1.impact * step, a = Math.min(imp - Math.round(0.9 * fps), r1.top * step - Math.round(0.1 * fps));
    return [Math.max(0, a), Math.min(n - 1, imp + Math.round(0.15 * fps))];
  }
  // hand(2026-12-06-i): 'R'(기본) = 리드손목 왼쪽(15)·트레일 골반/무릎 오른쪽(24/26), 'L'은 좌우 반전
  function seriesFrom(poses, hand){
    const idx = [0, 11, 12, 13, 14, 15, 16, 23, 24], H = hand === 'L' ? { wr: 16, hp: 23, kn: 25 } : { wr: 15, hp: 24, kn: 26 };
    const wy = poses.map(p => p && p.lm ? (p.lm[15][1] + p.lm[16][1]) / 2 : null);
    const at = (k, j) => poses.map(p => p && p.lm && p.lm[k] && isNum(p.lm[k][j]) ? p.lm[k][j] : null);
    const lead = at(H.wr, 1), hip = at(H.hp, 1), knee = at(H.kn, 1), vis = at(H.wr, 2);
    const en = poses.map((p, i) => {
      const q = poses[i - 1]; if (!p || !p.lm || !q || !q.lm) return null;
      return idx.reduce((s, k) => s + Math.hypot(p.lm[k][0] - q.lm[k][0], p.lm[k][1] - q.lm[k][1]), 0) / idx.length;
    });
    return { wy, en, lead, hip, knee, vis };
  }

  // [2026-12-06-k] 여러 사람이 잡히면 골퍼 고르기. 연습장 영상은 뒤에 지나가는 사람이 있어, 스윙 중(팔이 얼굴을 가리고 흐릴 때)
  // 자세 인식이 뒤 사람으로 튀었음(GDR 7I 16:27: f293·f323·f479 뼈대가 왼쪽 기둥 쪽 사람). 
  // cands = 사람별 관절 [[x,y,vis]…], ref = 가까운 프레임에서 고른 골퍼 { hx, hy, sz }(골반 중심·몸통 길이, 화면 비율 보정 전 0~1).
  // ref 없음: 몸통이 가장 긴 사람(카메라에 가장 가까운 골퍼). ref 있음: 골반 중심 거리/몸통 + 크기 차이(로그)가 가장 작은 사람,
  // 그 값이 maxScore(기본 1 = 몸통 길이만큼 벗어남)를 넘으면 골퍼가 아님 → -1(이 프레임은 인식 실패로 보고 앞뒤로 메움)
  function personBox(l){
    if (!l || !l[11] || !l[24]) return null;
    const hx = (l[23][0] + l[24][0]) / 2, hy = (l[23][1] + l[24][1]) / 2, sx = (l[11][0] + l[12][0]) / 2, sy = (l[11][1] + l[12][1]) / 2, sz = Math.hypot(sx - hx, sy - hy);
    return sz > 0 ? { hx, hy, sz } : null;
  }
  function pickPerson(cands, ref, maxScore){
    const bx = (cands || []).map(personBox); let best = -1, bs = Infinity;
    bx.forEach((b, i) => { if (!b) return;
      const sc = ref ? Math.hypot(b.hx - ref.hx, b.hy - ref.hy) / ref.sz + Math.abs(Math.log(b.sz / ref.sz)) : -b.sz;
      if (sc < bs) { bs = sc; best = i; } });
    if (best >= 0 && ref && bs > (isNum(maxScore) ? maxScore : 1)) return -1;
    return best;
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
    // [2026-12-09] 캐스팅은 castReport 원인(castSig)으로만 판정 — 정희님 결정: 톱→P6 풀린 각(castLoss)은 정면 원근 때문에 판정에 안 씀(숫자는 참고 표시만)
    if (m.castSig && isNum(m.castSig.score)) add('casting', m.castSig.score, m.castSig.why || '캐스팅 진단');
    if (isNum(ball.sideSpin)) add('slice', (ball.sideSpin - 500) / 500, `사이드스핀 R${ball.sideSpin.toFixed(0)}rpm(기준 500)`);
    // [2026-12-22] 왼쪽 옆스핀(L)도 이유로 잡음(기준 500은 같음). 전용 드릴은 아직 없음(화면에 그렇게 표시)
    if (isNum(ball.sideSpin) && ball.sideSpin <= -500) add('hook', Math.max(0.01, (-ball.sideSpin - 500) / 500), `사이드스핀 L${(-ball.sideSpin).toFixed(0)}rpm(기준 500) — 왼쪽으로 휨`);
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
    if (aiId === 'none') return strong.length ? { state: 'hold', msg: `측정값은 ${strong.map(x => x.id).join(', ')} 쪽 — 판단 보류` }
      : (cands || []).length ? { state: 'weak', msg: 'AI는 뚜렷한 증상 없음 — 측정 근거도 약함' } : { state: 'ok', msg: 'AI·측정 모두 뚜렷한 증상 없음' };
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
  // 예전 백업으로 되돌리기(2026-12-09): 합치기가 아니라 '그때 상태로'. 다음 백업·다른 기기와 합쳐도 되돌린 상태가 이기도록
  // 예전 항목은 u = now, 지금만 있는 항목은 del = now(지움 표시). 예전 지움 표시는 그대로 두되 되살린 id는 뺌.
  function restoreItems(cur, old, now){
    const keep = new Map(); ((old && old.items) || []).forEach(x => { if (x && x.id && !x.del) keep.set(x.id, Object.assign({}, x, { u: now })); });
    const del = Object.assign({}, (old && old.del) || {}, (cur && cur.del) || {});
    keep.forEach((x, id) => { delete del[id]; });
    ((cur && cur.items) || []).forEach(x => { if (x && x.id && !keep.has(x.id)) del[x.id] = now; });
    return { items: [...keep.values()], del };
  }
  function restoreCfg(old, now){ const o = Object.assign({}, old || {}), u = {}; Object.keys(o).forEach(k => { if (k !== 'uMap') u[k] = now; }); o.uMap = u; return o; }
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
  // [2026-12-06-r] 0.6 → 0.5: 실제 정면 영상 0.584(17:13 GDR)가 '애매'로 빠졌음. 실제 정면 0.58~0.71 · 뒤쪽 0.12~0.15
  function soloView(s){ return !isNum(s) ? '' : s >= 0.5 ? 'FO' : s <= 0.35 ? 'DTL' : ''; }
  // QED_20251022120747045_15753.mp4 → 2025-10-22 12:07
  function parseName(name){
    const m = /(20\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(name || '');
    if (!m) return null;
    const src = /^QED/i.test(name) ? 'QED' : /^UDR/i.test(name) ? 'UDR' : '';
    // stamp(초 단위)가 같으면 같은 스윙을 다른 각도에서 찍은 '짝 영상'(QED는 뒤쪽·정면 2개를 내보냄)
    return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}`, source: src, stamp: m[1] + m[2] + m[3] + m[4] + m[5] + (m[6] || '') };
  }
  // [2026-12-06-m] 단계 기준 자세 점검: 지금 프레임의 앞손 위치가 그 단계의 '정답 자세'와 맞는지 글로 알려 줌(사람이 고를 때 참고).
  // lm = 지금 프레임 관절[x,y,vis](0~1), addr = 어드레스 프레임 관절(없으면 null), asp = 영상 가로/세로. 반환 [{t, ok: true|false|null}]
  function poseLook(k, lm, addr, hand, asp){
    if (!lm || !lm[11] || !lm[25]) return [];
    const L = hand === 'L', W = L ? 16 : 15, S = L ? 12 : 11, TH = L ? 23 : 24, TK = L ? 25 : 26, a = isNum(asp) && asp > 0 ? asp : 1;
    const y = j => lm[j][1], shY = (y(11) + y(12)) / 2, hpY = (y(23) + y(24)) / 2, knY = (y(25) + y(26)) / 2, T = hpY - shY;
    if (!(T > 0.01)) return [{ t: '몸이 잘 안 잡혀 판단 어려움', ok: null }];
    const wy = y(W), side = L ? '왼' : '오른';
    const band = wy < shY - 0.15 * T ? '머리·어깨 위' : wy < shY + 0.2 * T ? '어깨 높이' : wy < hpY - 0.1 * T ? '가슴~배' : wy < hpY + 0.2 * T ? '골반 높이' : wy < knY ? '허벅지' : '무릎 아래';
    const out = [], hi = wy < shY + 0.2 * T, lead = L ? '오른' : '왼';
    if (k === 'address') out.push({ t: `손 높이: ${band} — 어드레스면 골반 아래~허벅지 앞`, ok: wy > hpY - 0.1 * T && wy < knY });
    else if (k === 'top') out.push({ t: `손 높이: ${band} — 톱이면 어깨보다 높아요`, ok: hi });
    else if (k === 'p5') {
      const deg = Math.abs(Math.atan2(wy - y(S), Math.abs((lm[W][0] - lm[S][0]) * a))) * 180 / Math.PI;
      out.push({ t: `${lead}팔 기울기: 수평에서 ${Math.round(deg)}° — P5면 0°에 가까움(±20°)`, ok: deg <= 20 });
      out.push({ t: `손 높이: ${band} — P5면 어깨~가슴`, ok: wy > shY - 0.15 * T && wy < hpY - 0.1 * T });
    } else if (k === 'p6') {
      const hy = y(TH), ky = y(TK);
      out.push({ t: `손 높이: ${band} — P6면 ${side}쪽 골반~허벅지 위쪽`, ok: wy >= hy - 0.15 * T && wy <= hy + 0.6 * (ky - hy) });
      out.push({ t: '샤프트가 땅과 수평인지는 사진으로 확인(클럽은 자동으로 못 찾아요)', ok: null });
    } else if (k === 'impact') {
      if (addr && addr[W]) { const d = Math.hypot((lm[W][0] - addr[W][0]) * a, wy - addr[W][1]) / T;
        out.push({ t: `어드레스 때 손 자리와 거리: 몸통의 ${Math.round(d * 100)}% — 임팩트면 20% 이내(손이 제자리로 돌아옴)`, ok: d <= 0.2 }); }
      else out.push({ t: `손 높이: ${band} — 임팩트면 골반 아래~허벅지 앞`, ok: wy > hpY - 0.1 * T && wy < knY });
    } else if (k === 'finish') out.push({ t: `손 높이: ${band} — 피니시면 어깨보다 높아요`, ok: hi });
    if (isNum(lm[W][2]) && lm[W][2] < 0.5) out.push({ t: '손목 인식이 흐려요(움직임 흐림) — 위 판단은 참고만', ok: null });
    return out;
  }
  // [2026-12-06-o] 영상 실제 프레임 수 추정: 연속 프레임의 관절 값이 똑같이 반복되면(같은 화면을 여러 번 받음) 반복 묶음 크기를 돌려줌.
  // GDR 16:27: 120fps로 읽었는데 4프레임씩 똑같음(75%) → 4 → 실제 30fps. 17:13은 0% → 1
  // [2026-12-06-q] 캐스팅 진단용 자세 숫자(정면 영상). lmA·lmI = 어드레스·임팩트 ±2프레임 관절 배열들, lm6 = P6 관절.
  // p6Hand = P6 앞손목 높이(어깨 가운데 0 · 골반 가운데 1) · impHand = 임팩트 앞손 가로 위치 − 어드레스(몸통 길이 비율, + = 목표 쪽) · impSpread = 임팩트 ±2프레임 흔들림
  function castNums(lmA, lm6, lmI, hand, W, H){
    W = W || 1; H = H || 1; const L = hand === 'L' ? 16 : 15, dir = hand === 'L' ? -1 : 1, out = {};
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ok = l => l && l[11] && l[12] && l[23] && l[24] && l[L];
    const hx = l => { if (!ok(l)) return NaN; const sh = mid(l[11], l[12]), hp = mid(l[23], l[24]), t = Math.hypot((sh[0] - hp[0]) * W, (sh[1] - hp[1]) * H); return t ? (l[L][0] - hp[0]) * W / t * dir : NaN; };
    if (ok(lm6)) { const sh = mid(lm6[11], lm6[12]), hp = mid(lm6[23], lm6[24]); if (hp[1] - sh[1] > 0.02) out.p6Hand = +((lm6[L][1] - sh[1]) / (hp[1] - sh[1])).toFixed(2); }
    const xs = (lmI || []).map(hx).filter(isNum), xa = median((lmA || []).map(hx));
    if (xs.length >= 3 && isNum(xa)) { out.impHand = +(median(xs) - xa).toFixed(2); out.impSpread = +(Math.max(...xs) - Math.min(...xs)).toFixed(2); }
    return out;
  }
  // [2026-12-06-q] 캐스팅 진단: 숫자 → 원인 1개 → 드릴. 기준값은 임시(T로 바꿀 수 있음). f = { p6Ok: P6가 샤프트 수평으로 확인됨, castRel: 톱 2탭 신뢰, p6DegOk: P6 2탭이 그 P6 프레임·샤프트 수평 }
  // [2026-12-06-r] '톱→P6 풀린 각'은 판정에서 뺌: 정면에서 톱은 팔이 뒤로 누워 원근으로 각이 작게(28~49°) 찍혀, 손목을 잘 지켜도 손실이 크게 나옴.
  //   대신 P6 팔–샤프트 각 자체(일직선 180°, L자 90°)로 봄 — P6는 샤프트가 화면과 나란해 원근 영향이 적음
  // 원인 우선순위: 톱 꺾임 부족(꺾지 않았으면 풀 것도 없음) → 전환에서 일찍 풀림 → 임팩트 플립
  const CAST_T = { topDeg: [100, 115], p6Deg: [110, 130], p6Hand: [0.85, 0.7], impHand: [0, -0.1], spread: 0.25 };
  function castReport(m, f, T){
    m = m || {}; f = f || {}; T = Object.assign({}, CAST_T, T || {});
    const hi = (v, t) => v <= t[0] ? 'g' : v <= t[1] ? 'y' : 'r', lo = (v, t) => v >= t[0] ? 'g' : v >= t[1] ? 'y' : 'r';
    const top = m.tap_top && isNum(m.tap_top.deg) ? m.tap_top.deg : NaN, items = [];
    items.push({ k: 'topDeg', v: top, st: !isNum(top) ? 'u' : f.castRel ? hi(top, T.topDeg) : 'u', why: !isNum(top) ? '톱 2탭 필요' : f.castRel ? '' : '2탭 확인 필요' });
    const p6d = m.tap_p6 && isNum(m.tap_p6.deg) ? m.tap_p6.deg : NaN;
    items.push({ k: 'p6Deg', v: p6d, st: !isNum(p6d) ? 'u' : f.p6DegOk ? hi(p6d, T.p6Deg) : 'u', why: !isNum(p6d) ? 'P6 2탭 필요' : f.p6DegOk ? '' : 'P6 2탭을 지금 P6 프레임(샤프트 수평)에서 다시' });
    items.push({ k: 'p6Hand', v: m.p6Hand, st: !isNum(m.p6Hand) ? 'u' : f.p6Ok ? lo(m.p6Hand, T.p6Hand) : 'u', why: !isNum(m.p6Hand) ? '자세 인식 없음' : f.p6Ok ? '' : 'P6를 샤프트 수평으로 확인 필요' });
    const noisy = isNum(m.impSpread) && m.impSpread > T.spread;
    items.push({ k: 'impHand', v: m.impHand, st: !isNum(m.impHand) ? 'u' : noisy ? 'u' : lo(m.impHand, T.impHand), why: !isNum(m.impHand) ? '자세 인식 없음' : noisy ? '임팩트가 흐려 흔들림이 큼' : '' });
    const st = k => items.find(x => x.k === k).st, bad = k => st(k) === 'r' || st(k) === 'y';
    let cause = null;
    if (st('topDeg') === 'r') cause = { id: 'hinge', why: `톱에서 팔–샤프트 각 ${top.toFixed(0)}°(목표 ${T.topDeg[0]}° 이하) — 손목을 덜 꺾음` };
    else if (st('p6Deg') === 'r' || st('p6Hand') === 'r' || (bad('p6Deg') && bad('p6Hand'))) cause = { id: 'early', why: [st('p6Hand') !== 'g' && st('p6Hand') !== 'u' ? `샤프트가 수평일 때 손이 아직 높음(${m.p6Hand.toFixed(2)}, 목표 ${T.p6Hand[0]} 이상)` : '', st('p6Deg') !== 'g' && st('p6Deg') !== 'u' ? `P6 팔–샤프트 각 ${p6d.toFixed(0)}°(L자 90°, 목표 ${T.p6Deg[0]}° 이하) — 손목이 많이 풀림` : ''].filter(Boolean).join(' · ') };
    else if (st('impHand') === 'r') cause = { id: 'flip', why: `임팩트 때 앞손이 어드레스보다 몸통의 ${Math.abs(m.impHand * 100).toFixed(0)}%만큼 뒤 — 손목을 튕겨 침` };
    else if (bad('p6Hand') || bad('p6Deg') || bad('impHand') || bad('topDeg')) cause = { id: bad('topDeg') ? 'hinge' : bad('p6Hand') || bad('p6Deg') ? 'early' : 'flip', why: '목표에 조금 못 미침(🟡)', mild: true };
    const known = items.filter(x => x.st !== 'u').length;
    // 다음 목표: 원인 숫자를 목표 쪽으로 한 칸(목표를 넘지 않게)
    let next = '';
    if (cause && cause.id === 'early') next = [st('p6Deg') !== 'u' && st('p6Deg') !== 'g' ? `P6 팔–샤프트 각 ${p6d.toFixed(0)}° → ${Math.max(T.p6Deg[0], p6d - 15).toFixed(0)}°` : '', st('p6Hand') !== 'u' && st('p6Hand') !== 'g' ? `P6 손 높이 ${m.p6Hand.toFixed(2)} → ${Math.min(T.p6Hand[0], m.p6Hand + 0.1).toFixed(2)}` : ''].filter(Boolean).join(' · ');
    else if (cause && cause.id === 'hinge') next = `톱 각 ${top.toFixed(0)}° → ${Math.max(T.topDeg[0], top - 10).toFixed(0)}°`;
    else if (cause && cause.id === 'flip') next = `임팩트 손 ${m.impHand.toFixed(2)} → ${Math.min(T.impHand[0], m.impHand + 0.05).toFixed(2)}`;
    return { items, cause, known, next, T };
  }
  // [2026-12-27] 내 영상 위 '지금 → 여기로' 자리(0~1 화면 비율). id = 원인, o = { lm: 그 장면 관절, lmA: 어드레스 관절, tap: 2탭 {grip, head, sh}, hand, W, H, T }
  //   early(P6): 손을 골반 높이·뒤쪽 골반 앞으로 · hinge(톱): 헤드를 목표 각까지(팔 쪽으로 더 접힌 자리) · flip(임팩트): 손을 어드레스 자리보다 몸통 10%만큼 목표 쪽으로
  function fixTarget(id, o){
    o = o || {}; const lmA = o.lmA, T = Object.assign({}, CAST_T, o.T || {}), W = o.W || 1, H = o.H || 1, lm = o.lm, tap = o.tap, lft = o.hand === 'L';
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ok = l => l && l[11] && l[12] && l[23] && l[24] && l[15] && l[16], wr = lft ? 16 : 15;
    if (id === 'hinge') {
      if (!tap || !tap.grip || !tap.head || !tap.sh) return null;
      const g = [tap.grip[0] * W, tap.grip[1] * H], h = [tap.head[0] * W - g[0], tap.head[1] * H - g[1]], s = [tap.sh[0] * W - g[0], tap.sh[1] * H - g[1]];
      const a = Math.atan2(h[1], h[0]), b = Math.atan2(s[1], s[0]); let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const goal = T.topDeg[0] * Math.PI / 180; if (Math.abs(d) <= goal) return null;
      const n = b + Math.sign(d) * goal, r = Math.hypot(h[0], h[1]);
      return { now: [tap.head[0], tap.head[1]], to: [(g[0] + r * Math.cos(n)) / W, (g[1] + r * Math.sin(n)) / H], pivot: [tap.grip[0], tap.grip[1]] };
    }
    if (!ok(lm)) return null;
    const now = [lm[wr][0], lm[wr][1]], hp = mid(lm[23], lm[24]);
    if (id === 'early') { const to = [lm[lft ? 23 : 24][0], hp[1]]; return to[1] - now[1] > 0.01 ? { now: tap && tap.grip ? tap.grip.slice() : now, to } : null; }
    if (id === 'flip') {
      if (!ok(lmA)) return null; const lmH = mid(lmA[23], lmA[24]), sh = mid(lm[11], lm[12]), t = Math.hypot((sh[0] - hp[0]) * W, (sh[1] - hp[1]) * H), dir = lft ? -1 : 1;
      const x = hp[0] + (lmA[wr][0] - lmH[0]) + dir * 0.1 * t / W; return (x - now[0]) * dir > 0.005 ? { now, to: [x, now[1]] } : null;
    }
    return null;
  }
  // [2026-12-09] 캐스팅 판정 신호(진단 카드·가이드 신호등·AI 일치 판정이 같은 값을 씀). 원인 🔴 = 1(뚜렷), 🟡 = 0.25(약함), 원인 없음 = null
  function castSig(rep){
    if (!rep || !rep.cause) return null; const c = rep.cause;
    return { id: c.id, mild: !!c.mild, score: c.mild ? 0.25 : 1, light: c.mild ? 'y' : 'r', why: c.why };
  }
  // [2026-12-22] AI에 보내는 측정값: 값마다 한글 뜻·단위를 붙임. 캐스팅은 캐스팅 진단(castReport) 결과를 그대로(원인·항목 상태·목표).
  // 톱→P6 풀린 각(castLoss)은 판정에서 뺀 값이라 보내지 않음. P6 팔–샤프트 각은 확인된 것(st ≠ 'u')만. P6 손·임팩트 손은 소수 둘째 자리
  const AI_M = { headCm: ['머리 이동(어드레스→임팩트)', 'cm'], headDxCm: ['머리 좌우 이동', 'cm'], headDyCm: ['머리 높이 변화(+ 내려감, − 올라감)', 'cm'], headMaxCm: ['스윙 중 머리 최대 이동', 'cm'],
    shTop: ['어깨 회전(톱, 2D 추정)', '°'], hipTop: ['골반 회전(톱, 2D 추정)', '°'], xFactor: ['어깨−골반 회전 차(톱)', '°'], hipImpactOpen: ['임팩트 때 골반 열림', '°'], shImpactOpen: ['임팩트 때 어깨 열림', '°'],
    leadArmTop: ['앞팔 각도(톱, 180 = 곧음)', '°'], handOutCm: ['임팩트 때 손이 어드레스보다 공 쪽으로 나간 거리', 'cm'] };
  const AI_CAST = { topDeg: ['톱 팔–샤프트 각(작을수록 손목을 많이 꺾음)', '°', 0, '이하', 0], p6Deg: ['P6 팔–샤프트 각(일직선 180, L자 90)', '°', 0, '이하', 0],
    p6Hand: ['P6 손 높이(어깨 0, 골반 1)', '비율', 2, '이상', 0], impHand: ['임팩트 앞손 위치(어드레스 대비, + = 목표 쪽)', '몸통 길이 대비', 2, '이상', 0] };
  const AI_CAUSE = { hinge: '톱에서 손목을 덜 꺾음', early: '전환에서 일찍 풀림(캐스팅)', flip: '임팩트 때 손목 튕김(플립)' };
  const AI_ST = { g: '목표 안', y: '조금 못 미침', r: '목표 벗어남', u: '판정 안 함' };
  function aiMetrics(jm, rep){
    const out = {}, m = jm || {};
    Object.keys(AI_M).forEach(k => { if (isNum(m[k])) out[k] = { 값: +m[k].toFixed(1), 뜻: AI_M[k][0], 단위: AI_M[k][1] }; });
    if (rep) {
      const items = {};
      rep.items.forEach(it => { const d = AI_CAST[it.k]; if (!d || !isNum(it.v) || (it.k === 'p6Deg' && it.st === 'u')) return;
        items[it.k] = Object.assign({ 값: +it.v.toFixed(d[2]), 뜻: d[0], 단위: d[1], 상태: AI_ST[it.st], 목표: `${rep.T[it.k][0]} ${d[3]}` }, it.why ? { 이유: it.why } : {}); });
      out.cast = { 원인: rep.cause ? AI_CAUSE[rep.cause.id] + (rep.cause.mild ? ' (약함)' : '') : rep.known ? '뚜렷한 원인 없음' : '판정 안 함', 설명: rep.cause ? rep.cause.why : '', 항목: items };
    }
    return out;
  }
  function repeatFactor(rows){
    let pairs = 0, same = 0;
    for (let i = 1; i < (rows || []).length; i++) { const a = rows[i], b = rows[i - 1]; if (!a || !b) continue; pairs++;
      if (a.every((p, j) => b[j] && Math.abs(p[0] - b[j][0]) < 1e-6 && Math.abs(p[1] - b[j][1]) < 1e-6)) same++; }
    if (pairs < 12) return 1; const r = same / pairs; return r < 0.5 ? 1 : Math.max(2, Math.round(1 / (1 - r)));
  }
  // ===== 2026-12-06-t 레슨 카드 양식(swn-lesson/v1) — Gemini가 유튜브를 보고 만든 JSON을 검사·정리 =====
  // lessonText(txt): Gemini 답 전체(요약 + ```json 블록)를 붙여넣어도 JSON만 꺼냄.
  // normLesson(j): 모양을 고정하고 errors(저장 막음)·warns(저장은 되지만 확인 필요)를 돌려줌. 화면 글은 앱에서 esc로 그림.
  const LESSON_SYM = ['casting', 'slice', 'fat', 'top', 'shank', 'other'];
  function lessonText(txt){
    const s = String(txt || ''), m = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
    let body = m ? m[1] : s; const a = body.indexOf('{'), b = body.lastIndexOf('}');
    if (a < 0 || b <= a) return { error: 'JSON을 찾지 못했어요. Gemini 답에서 ```json 으로 시작하는 부분까지 같이 복사해 주세요.' };
    body = body.slice(a, b + 1);
    try { return { json: JSON.parse(body) }; } catch (e) {
      try { return { json: JSON.parse(body.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')) }; } // 둥근 따옴표·끝 쉼표만 너그럽게
      catch (e2) { return { error: 'JSON 모양이 깨졌어요(' + e.message + '). Gemini에 "JSON만 다시 출력해 줘"라고 해 주세요.' }; }
    }
  }
  function ytId(v){
    const s = String(v || '').trim(); if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/.exec(s); return m ? m[1] : '';
  }
  const tSec = t => { const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(t || '').trim()); if (!m) return null; return m[3] != null ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]; };
  function normLesson(j){
    const errors = [], warns = [], clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 300);
    const arr = v => Array.isArray(v) ? v : [];
    if (!j || typeof j !== 'object') return { errors: ['JSON이 아니에요.'], warns, lesson: null };
    if (j.error) return { errors: ['Gemini: ' + clean(j.error, 300)], warns, lesson: null };
    if (j.schema !== 'swn-lesson/v1') errors.push(`양식 이름(schema)이 'swn-lesson/v1'이 아니에요(받은 값: ${clean(j.schema, 40) || '없음'}). 앱의 [Gemini 프롬프트 복사]로 다시 만들어 주세요.`);
    const ls = j.lesson || {};
    const videos = arr(j.videos).map((v, i) => {
      const vid = ytId(v && (v.vid || v.url)), len = tSec(v && v.length);
      if (!vid) { errors.push(`영상 ${i + 1}: 유튜브 주소(vid)를 못 읽었어요.`); return null; }
      const chapters = arr(v.chapters).map(c => ({ t: clean(c && c.t, 8), label: clean(c && c.label, 60) })).filter(c => {
        const s = tSec(c.t); if (s == null) { warns.push(`영상 ${i + 1} 구간 '${c.t}' 시각 모양이 이상해 뺐어요.`); return false; }
        if (len != null && s > len) { warns.push(`영상 ${i + 1} 구간 ${c.t}가 영상 길이(${v.length})보다 뒤예요 — 뺐어요.`); return false; } return true; });
      if (len == null) warns.push(`영상 ${i + 1}: 길이(length)가 없어 구간 시각을 검사하지 못했어요.`);
      return { vid, title: clean(v.title, 120), kind: v.kind === 'shorts' ? 'shorts' : 'main', uploadDate: /^\d{4}-\d{2}-\d{2}$/.test(v.uploadDate || '') ? v.uploadDate : null, length: len == null ? '' : clean(v.length, 8), lenSec: len, chapters };
    }).filter(Boolean);
    if (!videos.length && !errors.some(e => e.startsWith('영상'))) errors.push('영상(videos)이 없어요.');
    // 근거 시각: "V1 05:25" · "V1"(영상만) · "보충"(영상 밖) · ""(모름)
    const src = (s, where) => { const t = clean(s, 20); if (!t) return ''; if (t === '보충') return '보충';
      let m = /^V(\d+)(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?$/i.exec(t); if (!m && videos.length === 1 && tSec(t) != null) m = [t, '1', t];
      if (!m) { warns.push(`${where}: 근거 '${t}'를 못 읽어 '모름'으로 뒀어요.`); return ''; }
      const v = videos[+m[1] - 1]; if (!v) { warns.push(`${where}: V${m[1]} 영상이 목록에 없어요.`); return ''; }
      if (m[2] && v.lenSec != null && tSec(m[2]) > v.lenSec) { warns.push(`${where}: ${t}가 영상 길이보다 뒤예요 — 시각을 뺐어요.`); return 'V' + m[1]; }
      return m[2] ? `V${m[1]} ${m[2]}` : 'V' + m[1]; };
    const onePoint = clean(j.onePoint, 40); if ([...onePoint].length > 20) warns.push(`원포인트가 20자를 넘어요(${[...onePoint].length}자).`);
    const cues = arr(j.cues).map((c, i) => ({ tag: ['세팅', '동작', '주의'].includes(c && c.tag) ? c.tag : '동작', text: clean(c && c.text, 120), src: src(c && c.src, `타석 감각 ${i + 1}`) })).filter(c => c.text);
    if (cues.length !== 3) warns.push(`타석 감각이 ${cues.length}줄이에요(3줄 권장).`);
    const used = new Set(), uid = (id, pre, n) => { let k = clean(id, 20).replace(/[^\w-]/g, '') || `${pre}${n}`; while (used.has(k)) k += '_'; used.add(k); return k; };
    let n = 0;
    const steps = arr(j.steps).map((s, i) => ({ no: i + 1, name: clean(s && s.name, 60), srcLabel: clean(s && s.srcLabel, 40), reps: clean(s && s.reps, 30),
      items: arr(s && s.items).map(x => ({ id: uid(x && x.id, 's', ++n), label: clean(x && x.label, 80), detail: clean(x && x.detail, 240), src: src(x && x.src, `STEP ${i + 1} '${clean(x && x.label, 20)}'`) })).filter(x => x.label) })).filter(s => s.name || s.items.length);
    arr(j.steps).forEach((s, i) => { if (s && s.no != null && +s.no !== i + 1) warns.push(`STEP 번호가 순서와 달라 1부터 다시 매겼어요(받은 값 ${s.no}).`); });
    const selfCheck = arr(j.selfCheck).map((x, i) => ({ id: uid(x && x.id, 'c', i + 1), label: clean(x && x.label, 80), detail: clean(x && x.detail, 240), src: src(x && x.src, `자가 점검 ${i + 1}`) })).filter(x => x.label);
    const troubles = arr(j.troubles).map((x, i) => { const g = x && x.gotoStep != null && x.gotoStep !== '' ? +x.gotoStep : null;
      if (g != null && !(g >= 1 && g <= steps.length)) warns.push(`증상 '${clean(x.symptom, 20)}': 돌아갈 STEP ${x.gotoStep}이 없어 뺐어요.`);
      return { symptom: clean(x && x.symptom, 60), kind: x && x.kind === 'ok' ? 'ok' : 'bad', cause: clean(x && x.cause, 200), fix: clean(x && x.fix, 240),
        gotoStep: g >= 1 && g <= steps.length ? g : null, castCause: ['hinge', 'early', 'flip'].includes(x && x.castCause) ? x.castCause : null, src: src(x && x.src, `증상 ${i + 1}`) }; }).filter(x => x.symptom);
    if (!steps.length && !cues.length) errors.push('연습 단계(steps)와 타석 감각(cues)이 모두 비어 있어요.');
    const sym = LESSON_SYM.includes(ls.symptom) ? ls.symptom : 'other'; if (ls.symptom && sym !== ls.symptom) warns.push(`증상 분류 '${clean(ls.symptom, 20)}'를 몰라 '기타'로 넣었어요.`);
    const notes = j.appNotes || {};
    const lesson = { schema: 'swn-lesson/v1', id: 'ls_' + videos.map(v => v.vid).join('_'),
      title: clean(ls.title, 80) || (videos[0] && videos[0].title) || '제목 없음', coach: clean(ls.coach, 40), channel: clean(ls.channel, 60), symptom: sym, club: clean(ls.club, 20),
      summarizedAt: /^\d{4}-\d{2}-\d{2}$/.test(ls.summarizedAt || '') ? ls.summarizedAt : '',
      videos, onePoint, cues,
      principles: arr(j.principles).map((x, i) => ({ text: clean(x && (x.text || x), 240), src: src(x && x.src, `원리 ${i + 1}`) })).filter(x => x.text),
      vs: arr(j.vs).map(x => ({ item: clean(x && x.item, 40), bad: clean(x && x.bad, 120), good: clean(x && x.good, 120) })).filter(x => x.item),
      steps, selfCheck, troubles,
      cautions: arr(j.cautions).map(x => clean(x, 200)).filter(Boolean), unsure: arr(j.unsure).map(x => clean(x, 200)).filter(Boolean),
      appNotes: { cmp: arr(notes.cmp).map(x => ({ item: clean(x && x.item, 40), drill: clean(x && x.drill, 200), lesson: clean(x && x.lesson, 200), note: clean(x && x.note, 120) })).filter(x => x.item),
        cmpNote: arr(notes.cmpNote).map(x => clean(x, 240)).filter(Boolean), plan: arr(notes.plan).map(x => clean(x, 300)).filter(Boolean) } };
    const noSrc = [...cues, ...steps.flatMap(s => s.items), ...selfCheck].filter(x => !x.src).length;
    if (noSrc) warns.push(`근거 시각이 없는 항목 ${noSrc}개 — 카드에 '시각 모름'으로 보여요.`);
    return { errors, warns, lesson: errors.length ? null : lesson };
  }
  return { ymd, localStamp, needBackup, aiMetrics, restoreItems, restoreCfg, LM, castNums, castReport, castSig, fixTarget, CAST_T, repeatFactor, poseLook, personBox, pickPerson, median, interp, median3, meanK, detectPhases, phaseIssues, shaftTilt, p6Check, metricState, trend, jump, candScore, denseWindow, seriesFrom, angleAt, angle3, normDeg, yaw, rotations, headMove, castingLoss, judge, consistency, mergeById, mergeCfg, parseName, viewScore, pairView, soloView, lessonText, normLesson, ytId };
})();
// </CALC>
if (typeof module !== 'undefined') module.exports = GC;
