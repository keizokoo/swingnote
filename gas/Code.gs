/**
 * 스윙노트 서버 (Google Apps Script 웹앱) — FULL본, 통째로 교체용
 *
 * 하는 일
 *  1) coach    : 앱이 보낸 키프레임 6장(JPEG) + 측정값 → Gemini → 코칭 JSON {symptom, cause[3], key, drill, confidence}
 *  2) readBall : 연습장 결과 스크린샷(QED·GDR) → Gemini → 볼 데이터 숫자 JSON
 *  3) syncUp / syncDown : 측정값·스윙 키 메모·설정 백업을 시트 '스윙노트 백업'에 4만 자씩 나눠 저장 / 읽기
 *     syncList            : 백업 3세대(지금 · 이전1 · 이전2) 시각·크기 목록. 올릴 때마다 지금 → 이전1 → 이전2로 밀림(내용이 같으면 안 밂)
 *  4) ping     : 연결 확인(서버 버전·모델·키 유무만, 키 값은 절대 안 돌려줌)
 *  5) driveUp / driveList / driveGet : 영상·자세·결과 사진·단계 사진 원본을 내 드라이브 '스윙노트 원본/기록id/'에 5MB 조각으로 보관·목록·받기
 *     (서버에서 조각을 합치지 않음 — 6분 실행 한도·메모리 때문. 앱이 조각을 받아 이어 붙임)
 *     드라이브 권한: 이 기능 때문에 처음 한 번 '권한 허용'이 필요. 앱 설정 → [드라이브 권한 허용](웹앱 주소를 브라우저로 열기)
 *     또는 편집기에서 driveAuthorize 선택 → 실행 → 권한 검토 → 허용
 *
 * 비밀값은 코드에 쓰지 않는다 — 프로젝트 설정 → 스크립트 속성:
 *  GEMINI_API_KEY (필수)  : Google AI Studio에서 만든 키
 *  APP_TOKEN      (선택)  : 앱 설정의 '앱 비밀번호'와 같은 아무 문자열. 넣으면 이 값이 맞는 요청만 받는다. 정희님 결정(2026-12-09): 안 씀(수용된 위험 — 주소가 새면 남이 AI·백업을 쓸 수 있음)
 *  GEMINI_MODEL   (선택)  : 기본 gemini-3.6-flash
 *  SHEET_ID       (선택)  : 백업 시트 ID. 비우면 이 스크립트가 붙어 있는 시트, 붙은 시트가 없으면 '스윙노트' 시트를 새로 만들고 여기에 저장
 *
 * 변경 기록
 *  2026-12-25a 백업 시트가 없으면 '스윙노트' 시트를 자동으로 만듦(단독 스크립트에서 백업이 늘 실패하던 문제) (스윙노트 2026-12-25-y와 짝)
 *  2026-12-22a AI 코칭 증상에 none(뚜렷한 증상 없음) 추가 · 측정값은 항목마다 뜻·단위가 붙어 옴(앱 2026-12-22-x와 짝)
 *  2026-12-10a 원본 드라이브 보관(driveUp·driveList·driveGet, 폴더 '스윙노트 원본') · 웹앱 주소를 브라우저로 열면 드라이브 연결 확인 · driveAuthorize(편집기 권한 허용용) (스윙노트 2026-12-10-w와 짝)
 *  2026-12-09a 백업 3세대 보관('스윙노트 백업' → '(이전1)' → '(이전2)', 같은 내용이면 안 밂) · syncList · syncDown에 gen(0~2) · 불러오기도 잠금 (스윙노트 2026-12-09-v와 짝)
 *  2026-12-06d 앱 가이드 모드 추가에 맞춰 버전만 올림. 동작 변경 없음 (스윙노트 2026-12-06-g와 짝)
 *  2026-12-06c 배포기 자동 반영 첫 시험(버전만 올림). 동작 변경 없음 (스윙노트 2026-12-06-f와 짝)
 *  2026-12-06b CODE_VERSION 추가(Claude 배포기 자동 배포·PR 자동 검사용). 동작 변경 없음 (스윙노트 2026-12-06-e와 짝)
 *  2026-12-06  처음 작성 (스윙노트 2026-12-06-d와 짝)
 */
var CODE_VERSION = '2026-12-25a'; // 배포기·PR 검사가 읽는 서버 버전(고칠 때마다 올림)
var SERVER_VERSION = CODE_VERSION;
var DEFAULT_MODEL = 'gemini-3.6-flash';
var BOOK_NAME = '스윙노트'; // 시트가 없을 때 새로 만드는 파일 이름
var SHEET_NAME = '스윙노트 백업';
var GEN_NAMES = [SHEET_NAME, SHEET_NAME + '(이전1)', SHEET_NAME + '(이전2)']; // 0 = 지금, 1·2 = 예전
var CHUNK = 40000; // 시트 한 칸 5만 자 한도보다 작게
var SYMPTOMS = ['casting', 'slice', 'fat', 'top', 'shank', 'none']; // none = 뚜렷한 증상 없음
var BALL_FIELDS = {
  speed: '볼 스피드(m/s)', launch: '발사각(°)', backSpin: '백스핀(rpm)', sideSpin: '사이드스핀(rpm, 오른쪽 R=+ / 왼쪽 L=−)',
  faceOpen: '페이스 각(열림 OPEN=+ / 닫힘 CLOSED=−, °)', hla: '좌우 방향각(오른쪽=+ / 왼쪽=−, °)', spinAxis: '스핀축(R=+ / L=−, °)',
  carry: '캐리(m)', total: '총거리 또는 비거리(m)', offline: '좌우거리(오른쪽 R=+ / 왼쪽 L=−, m)', apex: '최고높이(m)'
};

function doGet(e) {
  // 웹앱 주소를 브라우저로 열면: 드라이브 권한이 아직이면 구글이 '권한 허용' 화면을 먼저 띄우고, 허용 뒤 이 글이 보임
  var drive = '';
  try { drive = driveRoot_().getName() + ' 폴더 준비됨'; } catch (err) { drive = '드라이브 오류: ' + String(err && err.message || err); }
  return json_({ ok: true, app: 'swingnote', version: SERVER_VERSION, drive: drive, hint: '이 글이 보이면 서버·드라이브 연결 성공 — 이 창은 닫아도 돼요' });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var props = PropertiesService.getScriptProperties();
    var token = props.getProperty('APP_TOKEN');
    if (token && req.token !== token) return json_({ ok: false, error: '앱 비밀번호가 서버(APP_TOKEN)와 달라요' });
    switch (req.action) {
      case 'ping': return json_({ ok: true, version: SERVER_VERSION, model: model_(), hasKey: !!props.getProperty('GEMINI_API_KEY'), tokenOn: !!token });
      case 'coach': return json_(coach_(req.payload));
      case 'readBall': return json_(readBall_(req));
      case 'syncUp': return json_(syncUp_(req.data));
      case 'syncDown': return json_(syncDown_(req.gen));
      case 'syncList': return json_(syncList_());
      case 'driveUp': return json_(driveUp_(req));
      case 'driveList': return json_(driveList_(req));
      case 'driveGet': return json_(driveGet_(req));
      default: return json_({ ok: false, error: '모르는 요청: ' + req.action });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function model_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || DEFAULT_MODEL; }

/** Gemini generateContent 호출 → 응답 글(JSON 문자열)을 객체로 */
function gemini_(parts) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) throw new Error('서버에 GEMINI_API_KEY가 없어요(스크립트 속성)');
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model_()) + ':generateContent';
  var body = { contents: [{ role: 'user', parts: parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } };
  var res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body), muteHttpExceptions: true });
  var code = res.getResponseCode(), txt = res.getContentText();
  if (code !== 200) {
    var msg = txt; try { msg = JSON.parse(txt).error.message; } catch (e) {}
    throw new Error('Gemini 오류 ' + code + ': ' + String(msg).slice(0, 200));
  }
  var j = JSON.parse(txt), c = j.candidates && j.candidates[0];
  var out = c && c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
  if (!out) throw new Error('Gemini가 빈 응답을 보냈어요' + (c && c.finishReason ? '(' + c.finishReason + ')' : ''));
  return parseJsonLoose_(out);
}
/** ```json … ``` 로 감싸 보내도 읽기 */
function parseJsonLoose_(s) {
  s = String(s).trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch (e) {
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error('Gemini 응답을 JSON으로 읽지 못했어요');
  }
}

function coach_(p) {
  if (!p || !p.images || !p.images.length) throw new Error('키프레임이 없어요');
  var parts = [{ text: [
    p.prompt || '너는 골프 코치다.',
    '반드시 이 JSON 모양으로만 답하라: ' + JSON.stringify(p.schema || {}),
    'symptom 은 ' + SYMPTOMS.join('|') + ' 중 하나(뚜렷한 증상이 없으면 억지로 고르지 말고 none). cause 는 정확히 3개 문장. key 는 15자 이하 한국어. confidence 는 0~1.',
    '촬영 정보: ' + JSON.stringify(p.meta || {}),
    '측정값(앱이 계산, 항목마다 뜻·단위·판정 포함): ' + JSON.stringify(p.metrics || {}),
    '볼 데이터: ' + JSON.stringify(p.ball || {}),
    '다음 이미지는 순서대로 ' + p.images.map(function (x) { return x.phase; }).join(', ') + ' 단계다.'
  ].join('\n') }];
  p.images.slice(0, 6).forEach(function (im) { parts.push({ inline_data: { mime_type: 'image/jpeg', data: im.jpegBase64 } }); });
  var r = gemini_(parts);
  return { ok: true, model: model_(), res: normCoach_(r) };
}
function normCoach_(r) {
  r = r || {};
  var cause = Array.isArray(r.cause) ? r.cause.map(String).slice(0, 3) : [String(r.cause || '')];
  while (cause.length < 3) cause.push('');
  var c = Number(r.confidence);
  return {
    symptom: SYMPTOMS.indexOf(r.symptom) >= 0 ? r.symptom : '',
    cause: cause, key: String(r.key || '').slice(0, 15), drill: String(r.drill || ''),
    confidence: isFinite(c) ? Math.max(0, Math.min(1, c)) : 0
  };
}

function readBall_(req) {
  if (!req.jpegBase64) throw new Error('스크린샷이 없어요');
  var want = {}; (req.fields || Object.keys(BALL_FIELDS)).forEach(function (k) { if (BALL_FIELDS[k]) want[k] = BALL_FIELDS[k]; });
  var parts = [{ text: [
    '골프 연습장 시뮬레이터(' + (req.source || 'QED/GDR') + ') 결과 화면이다. 화면에 보이는 숫자만 읽어 JSON으로 답하라.',
    '형식: {"ball": {키: 숫자}} — 키와 뜻: ' + JSON.stringify(want),
    '규칙: 화면에 없는 값은 넣지 마라(추측 금지). R(오른쪽)/OPEN은 +, L(왼쪽)/CLOSED는 − 부호로 바꿔라. 단위 글자는 빼고 숫자만.',
    'GDR 화면의 "비거리"는 total, "캐리"는 carry, "좌우거리"는 offline, "최고높이"는 apex, "좌우방향각"은 hla 이다.'
  ].join('\n') }, { inline_data: { mime_type: 'image/jpeg', data: req.jpegBase64 } }];
  var r = gemini_(parts), src = (r && r.ball) || r || {}, ball = {};
  Object.keys(want).forEach(function (k) { var v = Number(src[k]); if (src[k] !== null && src[k] !== '' && isFinite(v)) ball[k] = v; });
  return { ok: true, model: model_(), ball: ball };
}

/* ===== 백업: A1 = 저장 시각, B1 = 조각 수, A2부터 '#번호|' + 4만 자 조각 ===== */
function book_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  // 시트에 붙지 않은 단독 스크립트: 처음 한 번 시트 '스윙노트'를 만들고 SHEET_ID를 기억(백업 잠금과 따로 잠가 두 개가 생기지 않게)
  var lock = LockService.getUserLock(); lock.waitLock(20000);
  try {
    id = props.getProperty('SHEET_ID');
    if (id) return SpreadsheetApp.openById(id);
    ss = SpreadsheetApp.create(BOOK_NAME);
    props.setProperty('SHEET_ID', ss.getId());
    return ss;
  } finally { lock.releaseLock(); }
}
function sheet_(gen) { var ss = book_(), name = GEN_NAMES[gen || 0]; return ss.getSheetByName(name) || ss.insertSheet(name); }
function gen_(g) { g = Number(g) || 0; if (g < 0 || g > 2 || g !== Math.floor(g)) throw new Error('백업 세대는 0~2만 있어요'); return g; }
/** 한 탭의 백업 칸(A1 시각·B1 조각 수·A2부터 조각)을 그대로 읽기 → {at, rows} (비었으면 rows 0개) */
function readRaw_(sh) {
  var n = Number(sh.getRange('B1').getValue()) || 0;
  return { at: String(sh.getRange('A1').getValue() || ''), rows: n ? sh.getRange(2, 1, n, 1).getValues() : [] };
}
function writeRaw_(sh, at, rows) {
  sh.getRange('A:B').clearContent();
  if (!rows.length) return;
  sh.getRange('A1').setNumberFormat('@'); // 시각 글자가 날짜로 바뀌지 않게
  sh.getRange(1, 1, 1, 2).setValues([[at, rows.length]]);
  sh.getRange(2, 1, rows.length, 1).setValues(rows);
}
function joinRows_(rows) {
  var s = '';
  for (var i = 0; i < rows.length; i++) {
    var v = String(rows[i][0]), m = /^#(\d+)\|/.exec(v);
    if (!m || Number(m[1]) !== i + 1) throw new Error('백업 조각 ' + (i + 1) + '번이 깨졌어요');
    s += v.slice(m[0].length);
  }
  return s;
}
function syncUp_(data) {
  if (!data || data.app !== 'swingnote') throw new Error('스윙노트 백업 데이터가 아니에요');
  var s = JSON.stringify(data), chunks = [];
  for (var i = 0; i < s.length; i += CHUNK) chunks.push(['#' + (chunks.length + 1) + '|' + s.slice(i, i + CHUNK)]);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = sheet_(0), at = new Date().toISOString(), cur = readRaw_(sh), same = false, rotated = false;
    try { same = cur.rows.length > 0 && joinRows_(cur.rows) === s; } catch (e) { same = false; }
    // 3세대: 지금 것을 이전1로, 이전1을 이전2로 먼저 옮긴 뒤 새 것을 씀(쓰다 멈춰도 이전1에 바로 전 백업이 남음)
    if (cur.rows.length && !same) {
      var p1 = sheet_(1), p2 = sheet_(2), old1 = readRaw_(p1);
      writeRaw_(p2, old1.at, old1.rows);
      writeRaw_(p1, cur.at, cur.rows);
      rotated = true;
    }
    writeRaw_(sh, at, chunks);
    SpreadsheetApp.flush();
    return { ok: true, at: at, chunks: chunks.length, chars: s.length, rotated: rotated };
  } finally { lock.releaseLock(); }
}
function syncDown_(gen) {
  var g = gen_(gen), lock = LockService.getScriptLock(); lock.waitLock(20000); // 올리는 도중(지운 직후)에 읽지 않게
  try {
    var raw = readRaw_(sheet_(g));
    if (!raw.rows.length) return { ok: true, gen: g, data: null };
    return { ok: true, gen: g, at: raw.at, data: JSON.parse(joinRows_(raw.rows)) };
  } finally { lock.releaseLock(); }
}
function syncList_() {
  var ss = book_(), out = [];
  for (var g = 0; g < GEN_NAMES.length; g++) {
    var sh = ss.getSheetByName(GEN_NAMES[g]), raw = sh ? readRaw_(sh) : { at: '', rows: [] };
    out.push({ gen: g, at: raw.at, chunks: raw.rows.length });
  }
  return { ok: true, list: out };
}

/* ===== 원본 드라이브 보관(2026-12-10a): '스윙노트 원본/기록id/종류.조각번호of전체' ===== */
var DRIVE_ROOT = '스윙노트 원본';
var DRIVE_KINDS = { video: 1, poses: 1, ball: 1, imgs: 1 }; // 영상·자세 좌표·결과 사진·단계 사진 6장(묶음)
var DRIVE_PART = 6 * 1024 * 1024; // 조각 하나 최대(앱은 5MB씩 보냄)
/** 편집기에서 '선택해서 실행'으로 드라이브 권한을 허용할 때 쓰는 함수(이름이 _로 끝나지 않음) */
function driveAuthorize() { var f = driveRoot_(); console.log('드라이브 연결 성공: ' + f.getName()); return f.getName(); }
function driveRoot_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('DRIVE_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* 지워졌으면 새로 만듦 */ } }
  var it = DriveApp.getFoldersByName(DRIVE_ROOT), f = it.hasNext() ? it.next() : DriveApp.createFolder(DRIVE_ROOT);
  props.setProperty('DRIVE_FOLDER_ID', f.getId());
  return f;
}
function driveRid_(rid) { rid = String(rid || ''); if (!/^[A-Za-z0-9_-]{1,60}$/.test(rid)) throw new Error('기록 id가 이상해요'); return rid; }
function driveKind_(k) { if (!DRIVE_KINDS[k]) throw new Error('모르는 원본 종류: ' + k); return k; }
function drivePad_(n) { return ('000' + n).slice(-3); }
function driveRecFolder_(rid, make) {
  var root = driveRoot_(), it = root.getFoldersByName(rid);
  return it.hasNext() ? it.next() : make ? root.createFolder(rid) : null;
}
function driveUp_(req) {
  var rid = driveRid_(req.rid), kind = driveKind_(req.kind), part = Number(req.part), total = Number(req.total);
  if (!(total >= 1 && total <= 999 && part >= 1 && part <= total && part === Math.floor(part) && total === Math.floor(total))) throw new Error('조각 번호가 이상해요');
  var bytes = Utilities.base64Decode(String(req.b64 || ''));
  if (!bytes.length || bytes.length > DRIVE_PART) throw new Error('조각 크기가 이상해요(' + bytes.length + ')');
  var folder = driveRecFolder_(rid, true), name = kind + '.' + drivePad_(part) + 'of' + drivePad_(total);
  // 같은 종류의 옛 조각: 첫 조각을 올릴 때 전부 휴지통으로(조각 수가 달라도 안 섞이게), 같은 이름은 항상 교체
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next(), n = f.getName();
    if ((part === 1 && n.indexOf(kind + '.') === 0) || n === name) f.setTrashed(true);
  }
  folder.createFile(Utilities.newBlob(bytes, String(req.mime || 'application/octet-stream'), name));
  return { ok: true, rid: rid, kind: kind, part: part, total: total, size: bytes.length };
}
/** 기록 하나의 원본 목록 → { kind: { total, parts: [번호…], size } } (조각이 다 있으면 complete) */
function driveList_(req) {
  var rid = driveRid_(req.rid), folder = driveRecFolder_(rid, false), out = {};
  if (!folder) return { ok: true, rid: rid, kinds: out };
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next(), m = /^(\w+)\.(\d{3})of(\d{3})$/.exec(f.getName());
    if (!m || !DRIVE_KINDS[m[1]]) continue;
    var k = out[m[1]] || (out[m[1]] = { total: Number(m[3]), parts: [], size: 0, mime: f.getMimeType() });
    if (Number(m[3]) !== k.total) continue;
    k.parts.push(Number(m[2])); k.size += f.getSize();
  }
  Object.keys(out).forEach(function (k) { out[k].parts.sort(function (a, b) { return a - b; }); out[k].complete = out[k].parts.length === out[k].total; });
  return { ok: true, rid: rid, kinds: out };
}
function driveGet_(req) {
  var rid = driveRid_(req.rid), kind = driveKind_(req.kind), part = Number(req.part), total = Number(req.total);
  var folder = driveRecFolder_(rid, false); if (!folder) throw new Error('드라이브에 이 기록의 원본이 없어요');
  var it = folder.getFilesByName(kind + '.' + drivePad_(part) + 'of' + drivePad_(total));
  if (!it.hasNext()) throw new Error('드라이브에 ' + kind + ' ' + part + '/' + total + ' 조각이 없어요');
  var b = it.next().getBlob();
  return { ok: true, part: part, total: total, mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) };
}
