// Kiểm thử cả app trong Chromium (Playwright): node test_app.js <đường dẫn tuyệt đối index.html> <thư mục ảnh có các thư mục con tn20_4 tn40_3 p3_2 tnds_3 tnl_2 leg>
// Ảnh: python3 gen_test2.py <mẫu> <thư mục>/<mẫu> 8 ; phiếu cũ: python3 gen_test.py <thư mục>/leg
// Kiểm thử app thật trong Chromium: chọn mẫu, nạp đáp án, tải ảnh, so kết quả đọc + điểm với đáp án đúng
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , html, imgRoot] = process.argv;
const T = ['tn20_4', 'tn40_3', 'p3_2', 'tnds_3', 'tnl_2', 'leg'];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 420, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('file://' + html);
  let total = 0, bad = 0;
  for (const t of T) {
    const dir = path.join(imgRoot, t), files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort();
    const truths = files.map(f => JSON.parse(fs.readFileSync(path.join(dir, f.replace('.jpg', '.json')))));
    const tid = t === 'leg' ? 'tn20_cu' : t;
    // đáp án ngẫu nhiên cho mỗi mã đề có trong bộ ảnh
    const rnd = n => Math.floor(Math.random() * n);
    const keyTxt = {};
    const lines = [...new Set(truths.map(x => x.ma))].map(m => {
      const tp = { tn20_4: [20, 0, 0], tn40_3: [40, 0, 0], p3_2: [20, 4, 6], tnds_3: [24, 8, 0], tnl_2: [24, 0, 8], tn20_cu: [20, 0, 0] }[tid];
      const n1 = tp[0] - rnd(3) * (tp[0] > 20 ? 2 : 0), k1 = Array.from({ length: n1 }, () => 'ABCD'[rnd(4)]).join('');
      const k2 = Array.from({ length: tp[1] * 4 }, () => 'ĐS'[rnd(2)]).join('');
      const k3 = Array.from({ length: tp[2] }, () => ['1,5', '-2', '12', '0,25', '3'][rnd(5)]);
      keyTxt[m] = { p1: k1, p2: k2, p3: k3 };
      return m + ': ' + k1 + (tp[1] ? ' | ' + k2.match(/.{4}/g).join(' ') : '') + (tp[2] ? (tp[1] ? ' | ' : ' | ') + k3.join(' ') : '');
    });
    await p.evaluate(([tid]) => window.__app.openEditor(null, true, { ten: 'Đợt ' + tid, tpl: tid }), [tid]);
    await p.evaluate(() => { const S = window.__app.S(); S.classes['10A2'] = Array.from({ length: 99 }, (_, i) => ({ stt: i + 1, ten: 'HS ' + (i + 1) })); S.cur = '10A2'; S.lops = ['10A2']; });
    await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', lines.join('\n')); await p.dispatchEvent('#keysTxt', 'change');
    await p.evaluate(([tid]) => { const S = window.__app.S(); S.ptsBy[tid] = Object.assign({}, S.ptsBy[tid], { c1: null, c2: null, c3: null }); }, [tid]); // đáp án ngẫu nhiên các mã dài khác nhau: chỉ so các mã với nhau
    const before = await p.evaluate(() => window.__app.R().length);
    await p.setInputFiles('#fileIn', files.map(f => path.join(dir, f)));
    await p.waitForFunction(n => window.__app.R().length >= n || /Đã chấm/.test(document.querySelector('#upMsg').textContent), before + files.length, { timeout: 120000 });
    const msg = await p.textContent('#upMsg');
    const out = await p.evaluate(([before, tid]) => window.__app.R().slice(before).map(r => {
      const s = window.__app.score(r); const cv = document.createElement('canvas');
      return { src: r.src, read: r.read, diem: s.diem, d: [s.d1, s.d2, s.d3], max: s.max, flags: window.__app.flags(r).map(x => x[0]), keys: window.__app.S().keysBy[tid] };
    }), [before, tid]);
    let tb = 0;
    for (const o of out) {
      total++; const tr = truths[files.indexOf(o.src)], K = keyTxt[tr.ma]; const e = [];
      if (o.read.stt !== tr.stt) e.push('stt');
      if (o.read.ma !== tr.ma) e.push('ma ' + tr.ma + '->' + o.read.ma);
      // điểm kỳ vọng (theo đáp án đúng của ảnh, bỏ qua câu nghi ngờ)
      const P = { tn20_cu: [0.5], tn20_4: [0.5], tn40_3: [0.25], p3_2: [0.25, 1, 0.25], tnds_3: [0.25, 1], tnl_2: [0.25, 0, 0.25] }[tid];
      const p1t = tid === 'tn20_cu' ? tr.ans.map(a => a ? 'ABCD'.indexOf(a) : -1) : tr.p1;
      let r1 = 0; for (let i = 0; i < K.p1.length; i++) if (p1t[i] === 'ABCD'.indexOf(K.p1[i])) r1++;
      let s2 = 0; (tr.p2 || []).forEach((q, i) => { if (i * 4 >= K.p2.length) return; let k = 0; q.forEach((a, j) => { if (a === 'ĐS'.indexOf(K.p2[i * 4 + j])) k++; }); s2 += [0, .1, .25, .5, 1][k] * P[1]; });
      let r3 = 0; (tr.p3 || []).forEach((v, i) => { if (i < K.p3.length && v !== '' && Math.abs(parseFloat(v.replace(',', '.')) - parseFloat(K.p3[i].replace(',', '.'))) < 1e-9) r3++; });
      const exp = Math.round((r1 * P[0] + s2 + r3 * (P[2] || 0)) * 100) / 100;
      const hasDoubt = o.flags.includes('doubt') || o.flags.includes('multi') || (tr.doubt || []).length;
      if (Math.abs(exp - o.diem) > 1e-9 && !hasDoubt) e.push(`điểm ${exp}->${o.diem}`);
      if (e.length) { tb++; console.log(t, o.src, e.join(', '), JSON.stringify(o.flags)); }
    }
    bad += tb + (files.length - out.length);
    console.log(t, 'ảnh', files.length, 'chấm được', out.length, 'sai', tb, '|', msg.slice(0, 160));
    // mở 1 bài xem, chạm sửa, chụp màn hình
    await p.click('nav button[data-tab="tKq"]');
    await p.click('#rsTable tr[data-id]');
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(imgRoot, '..', 'shot_' + t + '.png'), fullPage: false });
    const bx = await p.$('#rvCanvas').then(x => x.boundingBox());
    await p.mouse.click(bx.x + bx.width * 0.5, bx.y + bx.height * 0.5);
    await p.click('#rvSkip'); // bài cũ: hỏi xoá → dialog dismiss
    await p.click('nav button[data-tab="tSet"]');
  }
  // xuất Excel
  await p.click('nav button[data-tab="tKq"]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsxDot')]);
  await dl.saveAs(path.join(imgRoot, '..', 'diem.xlsx')); require('./test_goi')(path.join(imgRoot, '..', 'diem.xlsx'));
  console.log('TỔNG', total, 'bài lỗi', bad, 'lỗi JS', errs);
  await b.close();
})();
