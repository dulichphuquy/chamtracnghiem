// Tạo các file tải về cho giáo viên (thư mục tai_ve/):
//   phieu_<mẫu>_A4.pdf   – cả tờ A4 ghép nhiều phiếu, có đường cắt, in phát cho học sinh
//   phieu_<mẫu>_1phieu.png – 1 phiếu 300 dpi để chèn cuối đề (mẫu Word do tai_ve.py tạo)
// Chạy: node tai_ve.js && python3 tai_ve.py
require('./templates.js'); const { chromium } = require('playwright'); const fs = require('fs');
const out = 'tai_ve'; fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [id, name] of TPL.LIST) {
    if (id === 'tn20_cu') continue; const t = TPL.get(id); if (t.official) continue; // phiếu Bộ: dùng nguyên file PDF của Bộ (tai_ve/phieu_bo25_A4.pdf)
    const svg = TPL.page(t, { footer: name.replace(/ \(.*\)$/, '') + ' · in đúng cỡ 100% (Actual size), cắt theo đường nét đứt' });
    await p.setContent(`<html><head><style>@page{size:A4;margin:0}html,body{margin:0}svg{display:block}</style></head><body>${svg}</body></html>`);
    await p.pdf({ path: `${out}/phieu_${id}_A4.pdf`, width: '210mm', height: '297mm', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    // 1 phiếu: cắt sát 4 ô góc + lề trắng 5 mm (giống nút tải trong app)
    const c = t.corner, h2 = c.size / 2, m = 5, x0 = Math.max(0, c.pts[0][0] - h2 - m), y0 = Math.max(0, c.pts[0][1] - h2 - m), x1 = Math.min(t.W, c.pts[2][0] + h2 + m), y1 = Math.min(t.H, c.pts[2][1] + h2 + m);
    const one = TPL.svg(t, {}).replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" width="${x1 - x0}mm" height="${y1 - y0}mm"`);
    const k = 300 / 25.4, W = Math.round((x1 - x0) * k), H = Math.round((y1 - y0) * k);
    await p.setViewportSize({ width: W, height: H });
    await p.setContent(`<html><body style="margin:0;background:#fff">${one.replace(/width="[^"]*mm" height="[^"]*mm"/, `width="${W}" height="${H}"`)}</body></html>`);
    await p.screenshot({ path: `${out}/phieu_${id}_1phieu.png`, clip: { x: 0, y: 0, width: W, height: H } });
    fs.writeFileSync(`${out}/phieu_${id}_1phieu.json`, JSON.stringify({ id, name, wmm: x1 - x0, hmm: y1 - y0, per: t.per }));
    console.log(id, W + 'x' + H);
  }
  await b.close();
})();
