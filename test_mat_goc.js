// Kiểm thử 3.0.3: phiếu Bộ mất/cụt vạch góc, xoay nghiêng → vẫn đọc y như ảnh gốc; mất cả hàng vạch dưới lẫn góc trái → báo lỗi hoặc đọc đúng, không đọc sai
// node test_mat_goc.js <index.html tuyệt đối> <ảnh scan phiếu Bộ đọc được> [ảnh khác…]
const { chromium } = require('playwright'), fs = require('fs'); const [, , html, ...imgs] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + html); await p.waitForTimeout(400);
  for (const f of imgs) {
    const R = await p.evaluate(async d => {
      const i = new Image(); i.src = d; await i.decode(); const w = i.naturalWidth, h = i.naturalHeight, A = window.__app;
      const key = r => r.ok ? JSON.stringify([r.read.sbd, r.read.ma, r.read.p1.map(x => x.pick ?? x.state), r.read.p2.map(q => q.map(x => x.pick ?? x.state)), r.read.p3.map(x => x.str || x.state)]) : 'LỖI ' + r.reason;
      const r0 = A.readImage(i, w, h, 'bo25'); if (!r0.ok) return [['ảnh gốc', false, r0.reason]];
      const P = r0.pts || A.S && r0.read.pts, k0 = key(r0), out = [];
      const mm = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) / 193.85;
      const run = (ten, xoa, goc, them, choPhepLoi) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.translate(w / 2, h / 2); g.rotate(goc * Math.PI / 180); g.translate(-w / 2, -h / 2); g.drawImage(i, 0, 0); g.fillStyle = '#fff'; xoa.forEach(k => g.fillRect(P[k][0] - 5 * mm, P[k][1] - 2.5 * mm, 10 * mm, 5 * mm)); if (them) them(g);
        const k = key(A.readImage(c, w, h, 'bo25')); out.push([ten, k === k0 || (choPhepLoi && k.startsWith('LỖI')), k === k0 ? '' : k.slice(0, 90)]); };
      run('mất góc trên trái', [0], 0); run('mất góc trên phải', [1], 0); run('mất góc dưới phải', [2], 0); run('mất góc dưới trái', [3], 0);
      run('mất 2 góc trái', [0, 3], 0); run('mất 2 góc phải', [1, 2], 0); run('mất 2 góc trên', [0, 1], 0); run('mất 2 góc dưới', [2, 3], 0); run('mất cả 4 góc', [0, 1, 2, 3], 0);
      run('cụt nửa vạch trái', [], 0, g => g.fillRect(0, 0, Math.min(P[0][0], P[3][0]), h)); run('mất 2 góc trái, nghiêng 2°', [0, 3], 2); run('mất 2 góc trái, nằm ngược', [0, 3], 180);
      run('mất góc trái và cả hàng dưới', [0, 3], 0, g => g.fillRect(0, P[2][1] - 3 * mm, w, 6 * mm), true);
      return out; }, 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
    R.forEach(([t, ok, m]) => { console.log((ok ? 'OK   ' : 'FAIL ') + t + (m ? ' – ' + m : '')); if (!ok) process.exitCode = 1; });
  }
  await b.close();
})();
