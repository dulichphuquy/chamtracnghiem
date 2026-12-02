// Kiểm thử đọc phiếu của Bộ (Mẫu 6): node test_bo25.js <index.html tuyệt đối> <thư mục ảnh từ gen_bo25.py>
// Đếm: ô máy nhận chắc chắn mà khác đáp án thật (NHẬN SAI – phải bằng 0), câu nghi ngờ, ảnh không đọc được, SBD/mã đề/TLN sai
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , html, dir] = process.argv;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + html); await p.waitForTimeout(300); if (process.env.NOREF) await p.evaluate(() => window.__noRefine = 1);
  const c = { anh: 0, khongDoc: 0, q: 0, sai: 0, nghi: 0, nhat: 0, sbdSai: 0, sbdKhong: 0, maSai: 0, tlnSai: 0, tlnNghi: 0 };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort()) {
    const tr = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.jpg', '.json')))); c.anh++;
    const r = await p.evaluate(async d => { const i = new Image(); i.src = d; await i.decode();
      let w = i.naturalWidth, h = i.naturalHeight; const k = Math.min(1, 2600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const t0 = performance.now(); const r = window.__app.readImage(i, w, h, 'bo25'); const ms = Math.round(performance.now() - t0);
      return r.ok ? Object.assign(r.read, { ms }) : { err: r.reason, ms }; }, 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64'));
    if (r.err) { c.khongDoc++; console.log('  KHÔNG ĐỌC', f, r.err, JSON.stringify(tr.opt)); continue; }
    const bad = [];
    r.p1.forEach((x, i) => { c.q++; const t = tr.p1[i]; if (x.state === 'doubt') c.nghi++; if (x.light) c.nhat++;
      if (x.state === 'ok' && x.pick !== t) { c.sai++; bad.push('TN' + (i + 1) + ' máy ' + 'ABCD'[x.pick] + ' thật ' + t); }
      if (x.state === 'blank' && t >= 0 && !tr.doubt.includes('p1_' + i)) bad.push('TN' + (i + 1) + ' bỏ sót'); });
    r.p2.forEach((q, i) => q.forEach((x, j) => { c.q++; const t = tr.p2[i][j]; if (x.state === 'doubt') c.nghi++; if (x.light) c.nhat++;
      if (x.state === 'ok' && x.pick !== t) { c.sai++; bad.push('ĐS' + (i + 1) + 'abcd'[j] + ' máy ' + x.pick + ' thật ' + t); } }));
    r.p3.forEach((x, i) => { c.q++; const t = tr.p3[i]; if (x.state === 'doubt') { c.tlnNghi++; return; }
      if (x.state === 'ok' && x.str !== t) { c.tlnSai++; bad.push('TLN' + (i + 1) + ' máy ' + x.str + ' thật ' + t); } if (x.state === 'blank' && t) bad.push('TLN' + (i + 1) + ' bỏ sót ' + t); });
    if (r.sbd == null) c.sbdKhong++; else if (r.sbd !== tr.sbd) { c.sbdSai++; bad.push('SBD máy ' + r.sbd + ' thật ' + tr.sbd); }
    if (r.ma !== tr.ma) { c.maSai++; bad.push('mã đề máy ' + r.ma + ' thật ' + tr.ma); }
    console.log((bad.length ? '  ' : 'OK') + ' ' + f + ' ' + r.ms + ' ms ' + JSON.stringify(tr.opt) + (bad.length ? ' – ' + bad.join('; ') : ''));
  }
  console.log('TỔNG', JSON.stringify(c), 'lỗi JS', errs);
  await b.close();
})();
