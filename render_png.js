// Xuất ảnh mẫu tpl/<id>.png (10 px/mm) từ tpl/<id>.svg cho gen_test2.py.
// Chạy sau `node render.js tpl`. Cần Playwright + Chromium:  node render_png.js [thư_mục]
const { chromium } = require('playwright'); const fs = require('fs');
const dir = process.argv[2] || 'tpl';
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const id of ['tn20_4', 'tn40_3', 'p3_2', 'tnds_3', 'tnl_2']) {
    const t = JSON.parse(fs.readFileSync(`${dir}/${id}.json`)), svg = fs.readFileSync(`${dir}/${id}.svg`, 'utf8');
    const W = Math.round(t.W * 10), H = Math.round(t.H * 10);
    await p.setViewportSize({ width: W, height: H });
    await p.setContent(`<html><body style="margin:0">${svg.replace(/width="[^"]*mm" height="[^"]*mm"/, `width="${W}" height="${H}"`)}</body></html>`);
    await p.screenshot({ path: `${dir}/${id}.png`, clip: { x: 0, y: 0, width: W, height: H } });
    console.log(id, W, H);
  }
  await b.close();
})();
