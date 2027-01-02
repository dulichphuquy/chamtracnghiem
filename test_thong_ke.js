// Kiểm thử thống kê trong Excel (3.0.0): node test_thong_ke.js <index.html tuyệt đối>
// Đợt giả (dữ liệu bịa) với điểm tối đa 7 / 6 / 10, nhiều lớp; đọc lại file .xlsx xuất ra, đếm lại từng mức điểm từ cột điểm rồi so với số app ghi.
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const [, , html] = process.argv, out = fs.mkdtempSync(path.join(os.tmpdir(), 'tk-')) + '/';
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// đọc .xlsx: { tên trang: { rows: [[giá trị]], f: [công thức], charts } }
const doc = file => {
  const cat = n => execFileSync('unzip', ['-p', file, n], { maxBuffer: 1 << 28 }).toString(), ls = execFileSync('unzip', ['-Z1', file]).toString().split('\n');
  const names = [...cat('xl/workbook.xml').matchAll(/<sheet name="([^"]*)"/g)].map(m => un(m[1])), o = {};
  names.forEach((n, i) => { const x = cat(`xl/worksheets/sheet${i + 1}.xml`), rows = [], f = [];
    for (const r of x.matchAll(/<row r="(\d+)"[^>]*>(.*?)<\/row>/gs)) { const a = rows[r[1] - 1] = [];
      for (const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) { const k = [...c[1]].reduce((s, h) => s * 26 + h.charCodeAt(0) - 64, 0) - 1, b = c[3] || '', v = (b.match(/<v>(.*?)<\/v>/s) || b.match(/<t[^>]*>(.*?)<\/t>/s) || [])[1], fm = b.match(/<f[^>]*>(.*?)<\/f>/s);
        if (fm) f.push(un(fm[1])); a[k] = v == null ? '' : /t="(inlineStr|str|s)"/.test(c[2]) ? un(v) : +v; } }
    o[n] = { rows: Array.from(rows, r => r || []), f, ve: /<drawing /.test(x) }; });
  return { names, o, charts: ls.filter(n => /^xl\/charts\/chart\d+\.xml$/.test(n)).length }; };
// lỗi làm Excel đòi "sửa file": ô gộp chồng nhau, ngắt trang trùng, liên kết tới trang không có
const kiemXml = file => { const cat = n => execFileSync('unzip', ['-p', file, n], { maxBuffer: 1 << 28 }).toString(), names = [...cat('xl/workbook.xml').matchAll(/<sheet name="([^"]*)"/g)].map(m => un(m[1])), so = c => [...c].reduce((s, h) => s * 26 + h.charCodeAt(0) - 64, 0);
  if (new Set(names.map(n => n.toLowerCase())).size < names.length) return 'trùng tên trang';
  for (let i = 0; i < names.length; i++) { const x = cat(`xl/worksheets/sheet${i + 1}.xml`), da = new Set(); if (names[i].length > 31) return names[i];
    for (const [, a, b, c, d] of x.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)) for (let r = +b; r <= +d; r++) for (let k = so(a); k <= so(c); k++) { const t = r + ',' + k; if (da.has(t)) return names[i] + ' ' + t; da.add(t); }
    const bk = [...x.matchAll(/<brk id="(\d+)"/g)].map(m => +m[1]); if (bk.some((v, j) => v < 1 || j && v <= bk[j - 1])) return names[i] + ' ngắt trang ' + bk;
    for (const [, l] of x.matchAll(/<hyperlink [^>]*location="'([^"]*)'!A1"/g)) if (!names.includes(un(l).replace(/''/g, "'"))) return 'liên kết ' + l; }
  return ''; };
// mức điểm mong đợi: [từ, đến dưới]
const MUC = { ex7: [[7], [5, 7], [3.5, 5], [0, 3.5]], l6: null, l10: [[8], [6.5, 8], [5, 6.5], [3.5, 5], [0, 3.5]], l1: [[8], [6.5, 8], [5, 6.5], [3.5, 5], [0, 3.5]] };
const soi = (mode, w, soLop) => {
  ok(w.names[1] === 'Thong ke' && w.o['Thong ke'].ve && w.charts >= 2, `${mode}: trang Thong ke ngay sau trang tổng, có ${w.charts} đồ thị`);
  const xau = w.names.flatMap(n => w.o[n].f).filter(f => /[<>]=?\d+[.,]\d/.test(f)); ok(!xau.length, `${mode}: công thức không ghi số lẻ trong chuỗi điều kiện (Excel tiếng Việt đếm ra 0) ${xau[0] || ''}`);
  const lop = w.names.filter(n => /^Lop /.test(n)); ok(lop.length === soLop, `${mode}: ${lop.length} trang lớp`);
  const tk = w.o['Thong ke'].rows;
  for (const n of lop) { const R = w.o[n].rows, H = R[0], cd = H.findIndex(h => h === 'Điểm' || String(h).startsWith('Điểm TN')), z = R.findIndex(r => /^THỐNG KÊ/.test(r[0] || r[1] || ''));
    const d = R.slice(1, z).map(r => r[cd]).filter(v => typeof v === 'number'), i0 = R.findIndex((r, i) => i > z && r.includes('Mức điểm')), col = R[i0].indexOf('Mức điểm'), cs = R[i0].indexOf('Số lượng');
    const tong = R.findIndex((r, i) => i > i0 && r[col] === 'Tổng số HS có điểm'), got = R.slice(i0 + 1, tong).map(r => r[cs]);
    const muc = MUC[mode], exp = muc ? muc.map(([a, b]) => d.filter(v => v >= a && (b == null || v < b)).length) : null;
    const tb = Math.round(d.reduce((a, b) => a + b, 0) / d.length * 100) / 100, dong = t => (R.find((r, i) => i > i0 && r[col] === t) || [])[cs], cl = n.slice(4), t = tk.find(r => r[0] === cl) || [];
    ok(R[tong][cs] === d.length && got.reduce((a, b) => a + b, 0) === d.length && (!exp || String(got) === String(exp)), `${mode} ${n}: ${d.length} điểm, mức ${got.join('/')}`);
    ok(Math.abs(dong('Điểm trung bình') - tb) < .011 && dong('Cao nhất') === Math.max(...d) && dong('Thấp nhất') === Math.min(...d) && t[2] === d.length && t[5] === dong('Điểm trung bình'), `${mode} ${n}: TB ${tb}, cao nhất, thấp nhất đúng và khớp trang Thong ke`); }
};
const chay = async mode => { const b = await chromium.launch(), ctx = await b.newContext({ acceptDownloads: true }), p = await ctx.newPage(); p.on('pageerror', e => console.log('JS', e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  const cfg = { ex7: { tpl: 'bo25', ex: 1, n: 3, d: [.25, 1, .5], q: [12, 2, 4] }, l6: { tpl: 'bo25', n: 2, d: [.25, 1, .25], q: [12, 2, 4] }, l10: { tpl: 'tn20_4', n: 8, d: [.5, 0, 0], q: [20, 0, 0] }, l1: { tpl: 'tn20_4', n: 1, d: [.5, 0, 0], q: [20, 0, 0] } }[mode];
  await p.evaluate(c => window.__app.openEditor(null, true, { ten: 'Thử ' + c.tpl, tpl: c.tpl }), cfg);
  const k = c => 'ABCD'.repeat(9).slice(0, c.q[0]) + (c.q[1] ? ' | DSDS SDSD | 10 18,5 90 2' : '');
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', [101, 102, 103, 104].map(m => m + ': ' + k(cfg)).join('\n')); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await p.waitForTimeout(300);
  if (await p.isVisible('#askModal')) await p.click('#askModal [data-ask="0"]');
  await p.evaluate(c => { const a = window.__app, S = a.S(), R = a.R(); let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    Object.assign(S.ptsBy[c.tpl] = S.ptsBy[c.tpl] || {}, { d1: c.d[0], d2: c.d[1], d3: c.d[2] }); const tp = TPL.get(c.tpl), cls = [];
    if (c.ex) { S.classes['Khối 10'] = Array.from({ length: 98 }, (_, i) => ({ stt: i + 1, sbd: String(100001 + i), ten: 'Học sinh ' + (i + 1), lop: '10A' + (1 + i % c.n), phong: '1' })); cls.push('Khối 10'); }
    else for (let i = 0; i < c.n; i++) { S.classes['10A' + (i + 1)] = Array.from({ length: 35 }, (_, j) => ({ stt: j + 1, ten: 'Học sinh ' + (j + 1) })); cls.push('10A' + (i + 1)); }
    S.lops = cls; S.cur = cls[0]; const nq = tp.p2.length;
    cls.forEach((cl, ci) => S.classes[cl].forEach((st, i) => { if (i === 5) return; if (i === 6) { S.vang = S.vang || {}; (S.vang[cl] = S.vang[cl] || []).push(st.stt); return; }
      const g = .45 + .06 * ((ci * 3 + (c.ex ? i % c.n : 0)) % 7) + (i === 9 ? 9 : 0), pick = (key, n) => rnd() < g ? key : Math.floor(rnd() * n), K = ['10', '18,5', '90', '2'];
      const read = { stt: st.stt, sbd: st.sbd, ma: 101 + i % 4, lop: null, p1: tp.p1.map((q, j) => ({ pick: pick(j % 4, 4), state: 'ok' })), p2: tp.p2.map((q, a) => q.map((x, b) => ({ pick: pick((a % 2 ? [1, 0, 1, 0] : [0, 1, 0, 1])[b], 2), state: 'ok' }))),
        p3: tp.p3.map((q, a) => { const s = rnd() < g ? (K[a] || '1') : '7'; return { state: 'ok', str: s, cols: q.map(() => ({ pick: -1, state: 'blank' })) }; }) };
      const r = a.makeRec(read, cl, 'camera', c.tpl); r.read.stt = st.stt; r.ov = i === 2 && c.q[2] ? { p3s: { 2: '60' } } : {}; if (i === 2) r.nk = { 'p3:2': [Date.now(), 'Máy tính Windows · app đã cài'] }; R.push(r); }));
  }, cfg);
  await p.click('nav button[data-tab="tKq"]'); await p.waitForTimeout(500);
  const c0 = await p.evaluate(() => window.__app.S().cur); await p.selectOption('#rsCls', c0); await p.waitForTimeout(200);
  const tai = async (s, n) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.evaluate(s => document.querySelector(s).click(), s)]); await d.saveAs(out + mode + n); return doc(out + mode + n); };
  soi(mode, await tai('#btnXlsxDot', '_dot.xlsx'), cfg.n);
  { const w = doc(out + mode + '_dot.xlsx'), co = mode === 'ex7' || mode === 'l6', L = w.names.filter(n => /^Lop /.test(n)); ok(L.every(n => { const r = w.o[n].rows, H = r[0], i = H.findIndex(h => /^Điểm tự luận/.test(h)), so = r.slice(1, 1 + r.slice(1).findIndex(x => !x.length)).filter(x => typeof x[i - 1] === 'number').length; return co ? i > 0 && /^Điểm TN/.test(H[i - 1]) && /^Tổng/.test(H[i + 1]) && w.o[n].f.filter(f => /^IFERROR\(AVERAGEIFS\('Tong hop'/.test(f)).length >= so && so > 0 : i < 0 && H.includes('Điểm'); }), `${mode}: trang từng lớp ${co ? 'có cột Điểm tự luận, Tổng lấy từ Tong hop' : 'không có cột tự luận (trắc nghiệm đủ 10 điểm)'}`); }
  // mỗi lớp 1 file riêng: đủ lớp, điểm khớp trang lớp trong Excel cả đợt, không lẫn lớp khác
  { const ca = doc(out + mode + '_dot.xlsx'), L = ca.names.filter(n => /^Lop /.test(n)), nhieu = L.length > 1, dl = p.waitForEvent('download', { timeout: 60000 }); await p.evaluate(() => document.querySelector('#btnXlsxTung').click()); await p.waitForTimeout(200); if (await p.isVisible('#askModal')) { if (mode === 'ex7') await p.screenshot({ path: out + 'hoi.png' }); await p.click('#askModal [data-ask="0"]'); }
    const g = await dl, dir = out + mode + '_tung'; fs.mkdirSync(dir); await g.saveAs(dir + (nhieu ? '/a.zip' : '/a.xlsx')); if (nhieu) execFileSync('unzip', ['-q', '-o', dir + (nhieu ? '/a.zip' : '/a.xlsx'), '-d', dir]);
    const X = fs.readdirSync(dir).filter(f => f.endsWith('.xlsx')); let loi = ''; X.forEach(f => { const w = doc(dir + '/' + f), t = w.names[0], a = w.o[t] && w.o[t].rows, b = ca.o[t] && ca.o[t].rows; if (!b) { loi = f + ' thiếu ' + t; return; } const cd = r => r.findIndex(h => h === 'Điểm' || String(h).startsWith('Điểm TN')), lay = r => r.slice(1, r.findIndex(x => !x.length)).map(x => [x[0], x[cd(r[0])]]).join(';'), khac = L.filter(n => n !== t).map(n => n.slice(4));
      if (lay(a) !== lay(b)) loi = f + ' khác điểm'; const chu = JSON.stringify(w.names.map(n => w.o[n].rows)); khac.forEach(k => { if (chu.includes('"' + k + '"') || w.names.some(n => n.endsWith(' ' + k))) loi = f + ' lẫn ' + k; }); loi = loi || kiemXml(dir + '/' + f); });
    ok(X.length === L.length && !loi, `${mode}: Excel từng lớp ${X.length} file, điểm khớp, không lẫn lớp khác ${loi}`); }
  const w1 = await tai('#btnXlsx', '_lop.xlsx'); ok(w1.names.includes('Thong ke') && w1.charts >= 1, `${mode}: Excel lớp này cũng có trang Thong ke và đồ thị`);
  // phân tích: trang chung, so sánh lớp, mỗi lớp một trang "PT …", mỗi mã một trang; số bài và trung bình khớp trang Thong ke; Excel không báo lỗi file
  await p.click('nav button[data-tab="tPt"]'); await p.waitForTimeout(200); if (!cfg.ex && cfg.n > 1) await p.selectOption('#ptCls', { label: 'Tất cả các lớp' });
  const pt = await tai('#btnPtXlsx', '_pt.xlsx'), w = doc(out + mode + '_dot.xlsx'), tk = w.o['Thong ke'].rows, so = pt.o['So sanh lop'], n = cfg.n > 1 ? cfg.n : 0;
  for (const [t, f] of [['phân tích', pt], ['cả đợt', w]]) ok(f.names.filter(x => /^PT /.test(x)).length === n && f.names.filter(x => /^Ma /.test(x)).length === 4 && f.names.includes('Phan tich') && !!f.o['So sanh lop'] === n > 0, `${mode}: Excel ${t} đủ trang chung, ${n} trang PT, 4 trang mã đề`);
  if (n) { const cl = tk.slice(2, 2 + n), dong = so.rows.filter(r => /^\d+\. /.test(r[1] || '')); ok(dong.length === n && dong.every((r, i) => { const [, l] = r[1].match(/^\d+\. (.*)/), t = cl.find(c => c[0] === l), P = pt.o['PT ' + l].rows; return t && t[2] === r[2] && t[5] === r[7] && P.some(z => z[1] === t[2] && z[9] === t[5]) && (!i || dong[i - 1][7] >= r[7]); }), `${mode}: so sánh lớp xếp từ cao xuống thấp, số bài và trung bình khớp trang Thong ke`); }
  // mức 0,25 chia như Bộ: đếm lại từ cột điểm của trang tổng, so với trang So lieu và Thong ke
  { const R = w.o['Tong hop'].rows, H = R[0], cd = H.findIndex(h => h === 'Điểm' || String(h).startsWith('Điểm TN')), d = R.slice(1, 1 + R.slice(1).findIndex(r => !r.length || r[0] === '')).map(r => r[cd]).filter(v => typeof v === 'number'), bang = rows => { const i = rows.findIndex(r => /^Phổ điểm từng mức 0,25/.test(r[0] || '')), o = []; for (let k = i + 1; /^[[(]/.test(rows[k] && rows[k][0] || ''); k++) o.push([rows[k][0], rows[k][1]]); return o; };
    const so1 = s => +s.replace(',', '.'), A = bang(pt.o['So lieu'].rows), B = bang(tk), mong = A.map(([l]) => { const [a, b] = l.slice(1, -1).split('; ').map(so1); return d.filter(v => (l[0] === '[' ? v >= a : v > a) && v <= b).length; });
    ok(d.length > 30 && A.length >= 20 && String(A) === String(B) && String(A.map(x => x[1])) === String(mong) && mong.reduce((a, b) => a + b, 0) === d.length, `${mode}: phổ điểm từng mức 0,25 chia như Bộ, đủ ${d.length} bài, ${A[0][0]} … ${A[A.length - 1][0]}`); }
  for (const f of ['_pt.xlsx', '_dot.xlsx']) { const xau = kiemXml(out + mode + f); ok(!xau, `${mode}${f}: ô gộp không chồng nhau, liên kết và ngắt trang hợp lệ ${xau}`); }
  const [h] = await Promise.all([p.waitForEvent('download'), p.click('#btnPtHtml')]); await h.saveAs(out + mode + '.html'); const q = await ctx.newPage(); let jl = ''; q.on('pageerror', e => jl = e.message); q.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) jl = r.url(); });
  await q.goto('file://' + out + mode + '.html'); const kq = await q.evaluate(n => { const T = [...document.querySelectorAll('.bar button[data-t]:not([data-t=lop])')], G = document.querySelector('[data-t=lop]'), hien = () => [...document.querySelectorAll('section')].filter(s => !s.hidden).map(s => s.dataset.v), the = T.map(b => { b.click(); const h = hien(); return h.length === 1 && h[0] === b.dataset.t && b.classList.contains('on') && document.querySelectorAll('.bar .on').length === (G && /^l\d/.test(b.dataset.t) ? 2 : 1); }), m = document.querySelector('#m');
    m.value = m.options[1].value; m.onchange(); return [T.length, the.every(Boolean), m.options.length, [...document.querySelectorAll('[data-m]')].filter(d => !d.hidden).map(d => d.dataset.m).join() === m.value, !n || T.filter(b => /^l\d/.test(b.dataset.t)).length === n && !!G === n > 6 && [...document.querySelectorAll('td a')].length === n, document.body.textContent.includes('Học sinh 1')]; }, n);
  ok(!jl && String(kq) === String([2 + (n ? n + 1 : 0), true, 4, true, true, false]), `${mode}: báo cáo HTML có thẻ chung, thẻ từng lớp, chọn được mã đề, không gọi mạng, không có tên học sinh ${jl}`);
  // đợt đã chấm xong: xuất lại từ Lịch sử, đúng tên và số liệu của đợt đó dù app đang mở đợt khác
  await p.evaluate(async c => { const a = window.__app; await a.finishDot(a.S().dotId); await a.newDot({ ten: 'Đợt khác', tpl: 'tn40_3' }); }, cfg); const dk = await p.evaluate(() => window.__app.S().ten); await p.click('nav button[data-tab="tLs"]'); await p.waitForTimeout(400);
  const cu = await tai('#lsOut [data-ls=xlsx]', '_cu.xlsx'), hh = await Promise.all([p.waitForEvent('download'), p.click('#lsOut [data-ls=html]')]); await hh[0].saveAs(out + mode + '_cu.html');
  const bo = o => JSON.stringify(['Phan tich', 'So sanh lop', 'So lieu', 'Thong ke'].map(n => o.o[n] && o.o[n].rows)); ok(dk !== 'Thử ' + cfg.tpl && bo(cu) === bo(w) && fs.readFileSync(out + mode + '_cu.html', 'utf8') === fs.readFileSync(out + mode + '.html', 'utf8'), `${mode}: xuất lại đợt cũ từ Lịch sử giống hệt lúc đang chấm (app đang mở "${dk}")`);
  await b.close(); };
Promise.all(['ex7', 'l6', 'l10', 'l1'].map(chay)).catch(e => { console.log('FAIL', e.message); process.exitCode = 1; }).finally(() => process.env.GIU ? console.log(out) : fs.rmSync(out, { recursive: true, force: true }));
