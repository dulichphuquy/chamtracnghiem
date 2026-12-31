// Kiểm thử 3.0.3, 3.0.4: phiếu Bộ mất/cụt vạch góc, hỏng cả dãy vạch phải, xoay nghiêng → vẫn đọc y như ảnh gốc; mất cả hàng vạch dưới lẫn góc trái → báo lỗi hoặc đọc đúng, không đọc sai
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
      // xoá một dải theo chiều của phiếu (ảnh quét có thể nằm ngang): u = 0..1 từ mép vạch trái sang phải, v = 0..1 từ trên xuống
      const U = [P[1][0] - P[0][0], P[1][1] - P[0][1]], V = [P[3][0] - P[0][0], P[3][1] - P[0][1]], du = 1 / 193.85, dv = mm / Math.hypot(...V);
      const dai = (u0, v0, u1, v1, mau) => g => { g.fillStyle = mau || '#fff'; g.beginPath(); [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v]) => g.lineTo(P[0][0] + U[0] * u + V[0] * v, P[0][1] + U[1] * u + V[1] * v)); g.fill(); };
      const run = (ten, xoa, goc, them, choPhepLoi) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.translate(w / 2, h / 2); g.rotate(goc * Math.PI / 180); g.translate(-w / 2, -h / 2); g.drawImage(i, 0, 0); g.fillStyle = '#fff'; xoa.forEach(k => g.fillRect(P[k][0] - 5 * mm, P[k][1] - 2.5 * mm, 10 * mm, 5 * mm)); if (them) them(g);
        const k = key(A.readImage(c, w, h, 'bo25')); out.push([ten, k === k0 || (choPhepLoi && k.startsWith('LỖI')), k === k0 ? '' : k.slice(0, 90)]); };
      run('mất góc trên trái', [0], 0); run('mất góc trên phải', [1], 0); run('mất góc dưới phải', [2], 0); run('mất góc dưới trái', [3], 0);
      run('mất 2 góc trái', [0, 3], 0); run('mất 2 góc phải', [1, 2], 0); run('mất 2 góc trên', [0, 1], 0); run('mất 2 góc dưới', [2, 3], 0); run('mất cả 4 góc', [0, 1, 2, 3], 0);
      run('cụt nửa vạch trái', [], 0, dai(-6 * du, -3 * dv, 0, 1 + 3 * dv)); run('mất 2 góc trái, nghiêng 2°', [0, 3], 2); run('mất 2 góc trái, nằm ngược', [0, 3], 180);
      run('mất góc trái và cả hàng dưới', [0, 3], 0, dai(-6 * du, 1 - 3 * dv, 1 + 6 * du, 1 + 3 * dv), true);
      run('mất nửa dãy vạch phải', [], 0, dai(1 - 2.5 * du, -3 * dv, 1 + 2.5 * du, 0.5)); run('cụt nửa cả dãy vạch phải', [], 0, dai(1, -3 * dv, 1 + 2.5 * du, 1 + 3 * dv));
      run('dãy vạch phải in rất mờ', [], 0, dai(1 - 2.5 * du, -3 * dv, 1 + 2.5 * du, 1 + 3 * dv, 'rgba(255,255,255,.7)')); run('mất cả dãy vạch phải', [], 0, dai(1 - 2.5 * du, -3 * dv, 1 + 2.5 * du, 1 + 3 * dv)); run('mất cả dãy vạch phải, nằm ngược', [], 180, dai(1 - 2.5 * du, -3 * dv, 1 + 2.5 * du, 1 + 3 * dv));
      return out; }, 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
    R.forEach(([t, ok, m]) => { console.log((ok ? 'OK   ' : 'FAIL ') + t + (m ? ' – ' + m : '')); if (!ok) process.exitCode = 1; });
  }
  await b.close();
})();
