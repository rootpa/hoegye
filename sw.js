// 오프라인 동작용: 앱 파일을 휴대폰에 보관 (장부 자료는 건드리지 않음)
const CACHE = 'saenghwal-v4';
const FILES = ['./', './index.html', './app.js', './core.js', './practice.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// 인터넷이 되면 저장된 예전 파일을 건너뛰고 항상 새 파일을 받음 (새 버전이 바로 반영됨)
// 인터넷이 없으면 휴대폰에 보관한 파일로 동작
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const net = url.origin === self.location.origin ? fetch(url.href, {cache: 'no-store'}) : fetch(e.request);
  e.respondWith(net.then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
