// Bộ nhớ đệm để app mở được khi không có mạng.
// Trang chính và version.json: lấy mạng trước (luôn có bản mới khi có mạng), mất mạng thì dùng bản đã lưu.
const C = 'cham-tn-v1';
const PRE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(PRE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin || url.pathname.includes('/tai_ve/')) return; // file tải về: luôn lấy bản mới trên mạng
  if (/\/(api|dang-nhap|quan-tri|rieng-tu)(\/|$)/.test(url.pathname)) return; // trang đăng nhập/quản trị (bản chamnhanh): không lưu đệm
  const page = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  if (page || url.pathname.endsWith('version.json')) {
    e.respondWith(fetch(req).then(res => { if (res.ok && page && !res.redirected && res.type === 'basic') { const cp = res.clone(); caches.open(C).then(c => c.put('index.html', cp)); } return res; })
      .catch(() => caches.match(page ? 'index.html' : req, { ignoreSearch: true }).then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(req, cp)); } return res; })));
});
