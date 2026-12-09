// gas/Code.gs를 가짜 Apps Script 환경(Node)에서 실제로 실행해 확인: 비밀번호·Gemini 호출 모양·응답 정리·백업 조각 왕복
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas', 'Code.gs'), 'utf8');
let pass = 0, fail = 0; const ok = (name, c, extra) => { c ? pass++ : fail++; console.log((c ? '✅ ' : '❌ ') + name + (extra ? ' — ' + extra : '')); };
function env(props, geminiReply){
  const sheets = {}; const calls = [];
  const mkSheet = () => { const cells = {};
  const range = (a1, r, c, nr, nc) => ({
    setValues(v){ v.forEach((row, i) => row.forEach((x, j) => { cells[(r + i) + ',' + (c + j)] = x; })); },
    getValues(){ const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cells[(r + i) + ',' + (c + j)] ?? ''); o.push(row); } return o; },
    getValue(){ return cells[r + ',' + c] ?? ''; }, clearContent(){ Object.keys(cells).forEach(k => delete cells[k]); }, setNumberFormat(){}
  });
  return { cells, getRange(a, b, c, d){ if (typeof a === 'string') { if (a === 'A:B') return range(a, 1, 1, 0, 0); const col = a.charCodeAt(0) - 64, row = +a.slice(1); return range(a, row, col, 1, 1); } if (!(c > 0)) throw new Error('행 수는 1 이상이어야 함'); return range(null, a, b, c, d); } }; };
  const book = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ text: t }) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => book, openById: () => null, flush(){} },
    LockService: { getScriptLock: () => ({ waitLock(){}, releaseLock(){} }) },
    UrlFetchApp: { fetch(url, o){ calls.push({ url, o }); const r = typeof geminiReply === 'function' ? geminiReply(url, o) : geminiReply; return { getResponseCode: () => r.code || 200, getContentText: () => JSON.stringify(r.body) }; } },
    console
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  return { post, calls, sheets, get cells(){ return Object.assign({}, ...Object.values(sheets).map(x => x.cells)); } };
}
const reply = text => ({ body: { candidates: [{ content: { parts: [{ text }] } }] } });
const img = { phase: 'top', frame: 70, jpegBase64: 'AAAA' };

{ const E = env({ GEMINI_API_KEY: 'k-123', APP_TOKEN: 'pw' }, reply('{}'));
  ok('비밀번호 틀리면 거절', E.post({ action: 'ping', token: 'x' }).ok === false);
  const p = E.post({ action: 'ping', token: 'pw' });
  ok('ping: 버전·모델·키 있음(키 값은 안 보냄)', p.ok && p.model === 'gemini-3.6-flash' && p.hasKey === true && !JSON.stringify(p).includes('k-123'), JSON.stringify(p)); }
{ const E = env({ GEMINI_API_KEY: 'k-123' }, reply('```json\n{"symptom":"casting","cause":["a","b","c","d"],"key":"오른팔꿈치를 옆구리에 붙여서","drill":"펌프 드릴","confidence":1.7}\n```'));
  const r = E.post({ action: 'coach', payload: { prompt: 'p', schema: {}, metrics: { castLoss: 22 }, images: [img, img] } });
  ok('coach: ```json 감싼 응답도 읽음', r.ok && r.res.symptom === 'casting', JSON.stringify(r));
  ok('coach: 원인 3줄로 자르고·스윙키 15자·자신도 0~1로 정리', r.res.cause.length === 3 && r.res.key.length <= 15 && r.res.confidence === 1);
  const c = E.calls[0], b = JSON.parse(c.o.payload);
  ok('Gemini 주소 = v1beta/models/gemini-3.6-flash:generateContent', /\/v1beta\/models\/gemini-3\.6-flash:generateContent$/.test(c.url), c.url);
  ok('키는 주소가 아니라 x-goog-api-key 머리글로', c.o.headers['x-goog-api-key'] === 'k-123' && !c.url.includes('k-123'));
  ok('이미지 2장 inline_data + JSON 응답 모드', b.contents[0].parts.filter(x => x.inline_data).length === 2 && b.generationConfig.responseMimeType === 'application/json'); }
{ const E = env({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.8-flash' }, reply('{"symptom":"hook","cause":"x","confidence":"?"}'));
  const r = E.post({ action: 'coach', payload: { images: [img] } });
  ok('모델 바꾸기(GEMINI_MODEL) 반영', /gemini-3\.8-flash/.test(E.calls[0].url));
  ok('목록에 없는 증상(hook) → 빈 값(앱에서 판단 보류)', r.res.symptom === '' && r.res.cause.length === 3 && r.res.confidence === 0); }
{ const E = env({}, reply('{}')); const r = E.post({ action: 'coach', payload: { images: [img] } });
  ok('키 없으면 알기 쉬운 오류', !r.ok && /GEMINI_API_KEY/.test(r.error), r.error); }
{ const E = env({ GEMINI_API_KEY: 'k' }, { code: 429, body: { error: { message: 'quota exceeded' } } }); const r = E.post({ action: 'coach', payload: { images: [img] } });
  ok('Gemini 오류(429)는 코드·메시지 전달', !r.ok && /429/.test(r.error) && /quota/.test(r.error), r.error); }
{ const E = env({ GEMINI_API_KEY: 'k' }, reply('{"ball":{"speed":46.3,"launch":16.8,"hla":-0.7,"backSpin":5897,"sideSpin":360,"carry":123,"total":134,"offline":3.5,"apex":18.6,"faceOpen":null,"bogus":9}}'));
  const r = E.post({ action: 'readBall', source: 'GDR', fields: ['speed', 'launch', 'hla', 'backSpin', 'sideSpin', 'carry', 'total', 'offline', 'apex', 'faceOpen'], jpegBase64: 'AAAA' });
  ok('readBall: GDR 첨부 화면 값 그대로(9개), 없는 값(null)·모르는 키 버림', r.ok && Object.keys(r.ball).length === 9 && r.ball.total === 134 && r.ball.hla === -0.7 && !('faceOpen' in r.ball) && !('bogus' in r.ball), JSON.stringify(r.ball)); }
{ const E = env({}, reply('{}'));
  ok('백업 전 불러오기 = 비어 있음', E.post({ action: 'syncDown' }).data === null);
  const big = { app: 'swingnote', analyses: { items: Array.from({ length: 900 }, (_, i) => ({ id: 'sw' + i, note: '한글'.repeat(50), u: '2026-12-06' })), del: {} }, keys: { items: [], del: {} } };
  const up = E.post({ action: 'syncUp', data: big }), len = JSON.stringify(big).length;
  ok('큰 백업은 4만 자씩 조각', up.ok && up.chunks === Math.ceil(len / 40000) && up.chunks > 1, `${len}자 → ${up.chunks}칸`);
  ok('모든 칸 5만 자 미만', Object.values(E.cells).every(v => String(v).length < 50000));
  const dn = E.post({ action: 'syncDown' });
  ok('불러오면 원본과 똑같음(왕복)', JSON.stringify(dn.data) === JSON.stringify(big));
  E.post({ action: 'syncUp', data: { app: 'swingnote', analyses: { items: [], del: {} } } });
  ok('다시 작게 올리면 옛 조각 안 남음', E.post({ action: 'syncDown' }).data.analyses.items.length === 0);
  ok('다른 앱 데이터는 거절', E.post({ action: 'syncUp', data: { app: 'x' } }).ok === false); }
{ // 백업 3세대(2026-12-09a): 올릴 때마다 지금 → 이전1 → 이전2, 같은 내용이면 안 밂, 예전 세대 불러오기
  const E = env({}, reply('{}')), d = n => ({ app: 'swingnote', analyses: { items: [{ id: 'a' + n, u: String(n) }], del: {} }, keys: { items: [], del: {} } });
  const ids = g => { const r = E.post({ action: 'syncDown', gen: g }); return r.data ? r.data.analyses.items[0].id : null; };
  ok('처음 올리면 밀 것 없음', E.post({ action: 'syncUp', data: d(1) }).rotated === false && ids(1) === null);
  ok('같은 내용 다시 올리면 안 밂', E.post({ action: 'syncUp', data: d(1) }).rotated === false && ids(1) === null);
  E.post({ action: 'syncUp', data: d(2) });
  ok('두 번째 → 이전1 = 첫 백업', ids(0) === 'a2' && ids(1) === 'a1' && ids(2) === null);
  E.post({ action: 'syncUp', data: d(3) }); E.post({ action: 'syncUp', data: d(4) });
  ok('네 번째 → 4·3·2만 남고 가장 옛것(1)은 버림', ids(0) === 'a4' && ids(1) === 'a3' && ids(2) === 'a2', [ids(0), ids(1), ids(2)].join(','));
  const big = { app: 'swingnote', analyses: { items: Array.from({ length: 900 }, (_, i) => ({ id: 'sw' + i, note: '한글'.repeat(50), u: '2026-12-06' })), del: {} }, keys: { items: [], del: {} } };
  E.post({ action: 'syncUp', data: big }); E.post({ action: 'syncUp', data: d(5) });
  ok('큰 백업도 이전 세대로 통째 이동(조각 왕복)', JSON.stringify(E.post({ action: 'syncDown', gen: 1 }).data) === JSON.stringify(big));
  const L = E.post({ action: 'syncList' });
  ok('syncList: 3세대 시각·조각 수', L.ok && L.list.length === 3 && L.list[0].chunks === 1 && L.list[1].chunks > 1 && L.list[2].chunks === 1, JSON.stringify(L.list.map(x => x.chunks)));
  ok('없는 세대(3)는 거절', E.post({ action: 'syncDown', gen: 3 }).ok === false); }
console.log(`\n${pass}개 통과 / ${fail}개 실패`); process.exit(fail ? 1 : 0);
