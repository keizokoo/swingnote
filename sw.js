// 스윙노트 서비스워커 — 앱 화면은 온라인이면 항상 최신(no-store), 오프라인이면 저장본.
// MediaPipe(버전 고정 파일)·자세 모델은 한 번 받으면 저장본을 써서 연습장 오프라인에서도 분석 가능.
const CACHE_NAME = 'swingnote-2026-12-27-z';
const FONT_CACHE = 'swingnote-fonts-v1';
const MP_CACHE = 'swingnote-mediapipe-0.10.14';
const G3_CACHE = 'swingnote-g3d-20261227a'; // 3D 골퍼 파일(g3d/, 약 2MB): 앱의 G3_V와 같은 번호. 주소에 버전이 붙어 저장본 먼저
const APP_SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-512-maskable.png', './apple-touch-icon.png', './favicon-48.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(APP_SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME && k !== MP_CACHE && k !== FONT_CACHE && k !== G3_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const isMP = u => (u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/@mediapipe/tasks-vision@')) || (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/'));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (isMP(u)) { // 버전 고정 파일: 저장본 먼저
    e.respondWith(caches.open(MP_CACHE).then(async c => { const hit = await c.match(req.url); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req.url, res.clone()); return res; }));
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { // 글꼴: 저장본 먼저(없으면 받아서 저장)
    e.respondWith(caches.open(FONT_CACHE).then(async c => { const hit = await c.match(req.url); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req.url, res.clone()); return res; }));
    return;
  }
  if (u.origin !== location.origin || u.pathname.includes('/api/')) return;
  if (u.pathname.includes('/g3d/') && u.search) {
    e.respondWith(caches.open(G3_CACHE).then(async c => { const hit = await c.match(req.url); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req.url, res.clone()); return res; }));
    return;
  }
  const key = u.origin + u.pathname; // ?… 는 떼고 저장
  const net = fetch(req, { cache: 'no-store' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(key, copy)); } return res; });
  const saved = () => caches.match(key).then(r => r || caches.match('./index.html'));
  if (req.mode !== 'navigate') { e.respondWith(net.catch(saved)); return; }
  // 화면 열기: 3초 안에 답이 없으면 저장본을 먼저 보여 줌(늦게 온 새 화면은 저장해 두고 다음에 씀)
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise(resolve => {
    const t = setTimeout(() => saved().then(r => { if (r) resolve(r); }), 3000);
    net.then(res => { clearTimeout(t); resolve(res); }, () => { clearTimeout(t); saved().then(r => resolve(r || Response.error())); });
  }));
});
