// 코드 카트 레이서 오프라인 지원 — 같은 주소(github.io)의 다른 엽쌤 앱과 캐시 저장소를 함께 쓰므로 내 접두어 캐시만 지운다
const CACHE = 'codecart-v10';
const CACHE_PREFIX = 'codecart-v';
const CORE = ['./', './index.html', './stages.js', './game.js', './app.js', './manifest.webmanifest', './ys-install.js', './ys-qr.js', './qr.svg', './icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
let savedPage = false; // 이번 화면(HTML)을 저장본으로 열었는지
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // 늘 새 파일을 먼저 받고, 인터넷이 없거나·서버 오류(5xx·429)거나·8초 넘게 답이 없으면 저장해 둔 파일을 쓴다
  const saved = () => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const net = fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)).catch(() => {}); } return res; });
  const good = net.then(res => res.status >= 500 || res.status === 429 ? saved().then(hit => hit || res) : res);
  // 새 HTML에 옛 스크립트가 섞이지 않게: 스크립트는 HTML도 저장본으로 열었을 때만 8초 뒤 저장본을 쓴다
  const nav = req.mode === 'navigate'; let answered = false;
  if (nav) { savedPage = false; good.then(() => { answered = true; }, () => {}); }
  const slow = new Promise(r => setTimeout(r, 8000)).then(() => nav || savedPage ? saved() : undefined)
    .then(hit => { if (nav && hit && !answered) savedPage = true; return hit || good; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(Promise.race([good, slow]).catch(saved));
});
