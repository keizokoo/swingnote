// gas/Code.gs를 가짜 Apps Script 환경(Node)에서 실제로 실행해 확인: 비밀번호·Gemini 호출 모양·응답 정리·백업 조각 왕복
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas', 'Code.gs'), 'utf8');
let pass = 0, fail = 0; const ok = (name, c, extra) => { c ? pass++ : fail++; console.log((c ? '✅ ' : '❌ ') + name + (extra ? ' — ' + extra : '')); };
function env(props, geminiReply, opt){
  const created = [];
  const sheets = {}; const calls = []; const drive = fakeDrive();
  const mkSheet = () => { const cells = {};
  const range = (a1, r, c, nr, nc) => ({
    setValues(v){ v.forEach((row, i) => row.forEach((x, j) => { cells[(r + i) + ',' + (c + j)] = x; })); },
    getValues(){ const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cells[(r + i) + ',' + (c + j)] ?? ''); o.push(row); } return o; },
    getValue(){ return cells[r + ',' + c] ?? ''; }, clearContent(){ Object.keys(cells).forEach(k => delete cells[k]); }, setNumberFormat(){}
  });
  return { cells, getRange(a, b, c, d){ if (typeof a === 'string') { if (a === 'A:B') return range(a, 1, 1, 0, 0); const col = a.charCodeAt(0) - 64, row = +a.slice(1); return range(a, row, col, 1, 1); } if (!(c > 0)) throw new Error('행 수는 1 이상이어야 함'); return range(null, a, b, c, d); } }; };
  const book = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    DriveApp: drive.api, Utilities: { base64Decode: t => [...Buffer.from(t, 'base64')], base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (bytes, type, name) => ({ bytes, type, name }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ text: t }) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => (opt && opt.standalone ? null : book), openById: id => (id === 'new-' + created.length ? book : null),
      create: name => { created.push(name); book.getId = () => 'new-' + created.length; return book; }, flush(){} },
    LockService: { getScriptLock: () => ({ waitLock(){}, releaseLock(){} }), getUserLock: () => ({ waitLock(){}, releaseLock(){} }) },
    UrlFetchApp: { fetch(url, o){ calls.push({ url, o }); const r = typeof geminiReply === 'function' ? geminiReply(url, o) : geminiReply; return { getResponseCode: () => r.code || 200, getContentText: () => JSON.stringify(r.body) }; } },
    console
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  return { post, calls, sheets, drive, created, get: () => JSON.parse(ctx.doGet({}).text), get cells(){ return Object.assign({}, ...Object.values(sheets).map(x => x.cells)); } };
}
// 가짜 드라이브: 폴더·파일(휴지통 표시 포함). 반복자는 Apps Script처럼 hasNext/next
function fakeDrive(){
  let seq = 0; const all = {}, iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  const mkFile = (blob, parent) => { const f = { id: 'f' + (++seq), parent, trashed: false, blob, getName: () => blob.name, getSize: () => blob.bytes.length, getMimeType: () => blob.type, setTrashed(v){ f.trashed = v; },
    getBlob: () => ({ getBytes: () => blob.bytes, getContentType: () => blob.type }) }; all[f.id] = f; return f; };
  const mkFolder = (name, parent) => { const d = { id: 'd' + (++seq), name, parent, kids: [], files: [], getName: () => name, getId: () => d.id,
    getFoldersByName: n => iter(d.kids.filter(x => x.name === n)), createFolder: n => { const k = mkFolder(n, d); d.kids.push(k); return k; },
    getFiles: () => iter(d.files.filter(x => !x.trashed)), getFilesByName: n => iter(d.files.filter(x => !x.trashed && x.getName() === n)),
    createFile: b => { const f = mkFile(b, d); d.files.push(f); return f; } }; all[d.id] = d; return d; };
  const root = mkFolder('내 드라이브', null);
  return { root, all, api: { getFolderById: id => { if (!all[id] || !all[id].kids) throw new Error('없음'); return all[id]; }, getFoldersByName: n => root.getFoldersByName(n), createFolder: n => root.createFolder(n) } };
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
{ const E = env({ GEMINI_API_KEY: 'k' }, reply('{"symptom":"none","cause":[],"confidence":0.4}'));
  const r = E.post({ action: 'coach', payload: { images: [img] } });
  ok('증상 none(뚜렷한 증상 없음)은 그대로', r.res.symptom === 'none', JSON.stringify(r));
  ok('프롬프트에 none 안내', /none/.test(JSON.parse(E.calls[0].o.payload).contents[0].parts[0].text)); }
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
{ // 원본 드라이브 보관(2026-12-10a): 조각 올리기·목록·받기 왕복, 다시 올리면 옛 조각 교체, 잘못된 값 거절
  const props = {}, E = env(props, reply('{}')), b64 = (n, c) => Buffer.alloc(n, c).toString('base64');
  ok('웹앱 주소를 열면 드라이브 폴더 준비', /스윙노트 원본 폴더 준비됨/.test(E.get().drive) && !!props.DRIVE_FOLDER_ID, E.get().drive);
  const up = (part, total, c, kind) => E.post({ action: 'driveUp', rid: 'sw1', kind: kind || 'video', part, total, mime: 'video/mp4', b64: b64(1000, c) });
  ok('조각 1/3 올림', up(1, 3, 1).ok && up(2, 3, 2).ok);
  ok('다 안 올라가면 complete 아님', E.post({ action: 'driveList', rid: 'sw1' }).kinds.video.complete === false);
  up(3, 3, 3); const L = E.post({ action: 'driveList', rid: 'sw1' }).kinds.video;
  ok('3조각 다 올리면 complete · 크기·mime', L.complete && L.size === 3000 && L.mime === 'video/mp4' && L.parts.join() === '1,2,3', JSON.stringify(L));
  const g = E.post({ action: 'driveGet', rid: 'sw1', kind: 'video', part: 2, total: 3 });
  ok('조각 받기 = 올린 바이트 그대로', g.ok && Buffer.from(g.b64, 'base64').equals(Buffer.alloc(1000, 2)) && g.mime === 'video/mp4');
  up(1, 2, 9); up(2, 2, 8); const L2 = E.post({ action: 'driveList', rid: 'sw1' }).kinds.video;
  ok('다시 올리면(조각 수 달라도) 옛 조각은 휴지통 → 새 것만', L2.total === 2 && L2.complete && L2.size === 2000, JSON.stringify(L2));
  E.post({ action: 'driveUp', rid: 'sw1', kind: 'poses', part: 1, total: 1, mime: 'application/json', b64: b64(10, 5) });
  ok('종류별로 따로(영상 그대로)', E.post({ action: 'driveList', rid: 'sw1' }).kinds.video.complete && E.post({ action: 'driveList', rid: 'sw1' }).kinds.poses.complete);
  ok('없는 기록 목록 = 비어 있음', JSON.stringify(E.post({ action: 'driveList', rid: 'nope' }).kinds) === '{}');
  ok('이상한 기록 id·종류·조각 번호는 거절', [E.post({ action: 'driveUp', rid: '../x', kind: 'video', part: 1, total: 1, b64: b64(5, 1) }), E.post({ action: 'driveUp', rid: 'sw1', kind: 'exe', part: 1, total: 1, b64: b64(5, 1) }), E.post({ action: 'driveUp', rid: 'sw1', kind: 'video', part: 3, total: 2, b64: b64(5, 1) }), E.post({ action: 'driveUp', rid: 'sw1', kind: 'video', part: 1, total: 1, b64: '' })].every(r => r.ok === false));
  ok('6MB 넘는 조각 거절', E.post({ action: 'driveUp', rid: 'sw1', kind: 'video', part: 1, total: 1, b64: b64(6 * 1024 * 1024 + 1, 1) }).ok === false);
  ok('없는 조각 받기 → 알기 쉬운 오류', /조각이 없어요/.test(E.post({ action: 'driveGet', rid: 'sw1', kind: 'ball', part: 1, total: 1 }).error || ''));
  const old = props.DRIVE_FOLDER_ID; delete E.drive.all[old]; E.drive.root.kids = E.drive.root.kids.filter(x => x.id !== old);
  ok('보관 폴더가 지워졌으면 새로 만듦(목록은 빈 것)', E.post({ action: 'driveList', rid: 'sw1' }).ok && props.DRIVE_FOLDER_ID !== old); }
// 붙은 시트가 없는 단독 스크립트: '스윙노트' 시트를 한 번만 만들고 SHEET_ID로 다시 씀
{ const props = {}; const E = env(props, reply('{}'), { standalone: true });
  const up = E.post({ action: 'syncUp', data: { app: 'swingnote', n: 1 } }), down = E.post({ action: 'syncDown' });
  E.post({ action: 'syncList' });
  ok('단독 스크립트: 시트를 만들어 백업·불러오기', up.ok && down.ok && down.data.n === 1, JSON.stringify([up, down]));
  ok('단독 스크립트: 시트는 한 번만 만듦', E.created.length === 1 && E.created[0] === '스윙노트' && props.SHEET_ID === 'new-1', JSON.stringify(E.created)); }
console.log(`\n${pass}개 통과 / ${fail}개 실패`); process.exit(fail ? 1 : 0);
