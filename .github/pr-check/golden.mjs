/**
 * 스윙노트 계산 기준값 테스트 — PR 자동 검사(check.mjs 6번)가 실행한다.
 * test/calc.test.js(단계 추출·각도·판정·병합: 손계산과 실제 영상 기준 프레임)와
 * test/gas.test.js(서버 Code.gs를 가짜 Apps Script 환경에서 실행)를 돌려 항목별 결과를 GOLDEN_RESULT 한 줄로 낸다.
 * 기준값을 일부러 바꾼 경우에만 같은 PR에서 test/*.test.js의 기댓값을 함께 고친다.
 */
import { execSync } from 'node:child_process';
const res = [];
for (const f of ['test/calc.test.js', 'test/gas.test.js']) {
  let out = '';
  try { out = execSync(`node ${f}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { out = String(e.stdout || ''); if (!/[✅❌]/.test(out)) res.push({ name: f + ' 실행', ok: false, expected: '실행됨', actual: String(e.stderr || e.message).slice(0, 300) }); }
  out.split('\n').filter(l => /^[✅❌]/.test(l)).forEach(l => res.push({ name: `${f.replace('test/', '')}: ${l.slice(2, 90)}`, ok: l.startsWith('✅'), expected: '통과', actual: l.startsWith('✅') ? '통과' : l.slice(2, 200) }));
}
console.log('GOLDEN_RESULT:' + JSON.stringify(res));
