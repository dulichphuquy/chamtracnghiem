// kiểm thử đọc phiếu theo mẫu tổng quát
const fs = require('fs'); require('./core.js'); require('./templates.js');
const dir = process.argv[2];
let n = 0, fail = 0, err = 0, tot = 0, dbt = 0, ms = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const t = JSON.parse(fs.readFileSync(`${dir}/${f}`)), g = new Uint8Array(fs.readFileSync(`${dir}/${f.replace('.json', '.gray')}`));
  const tp = TPL.get(t.tpl); const t0 = Date.now();
  const r = OMR.processT({ w: t.w, h: t.h, g }, tp); ms.push(Date.now() - t0); n++;
  if (!r.ok) { fail++; console.log(f, 'KHÔNG ĐỌC', r.reason, JSON.stringify(t.opt)); continue; }
  const e = [];
  const cmp = (lab, truth, x, isDoubt) => { tot++; if (x.state === 'doubt') { dbt++; if (!isDoubt) { e.push(lab + ':doubt'); err++; } return; }
    const got = x.state === 'ok' ? x.pick : x.state === 'blank' ? -1 : -2; if (isDoubt && got === truth) return; if (got !== truth) { e.push(`${lab}:${truth}->${got}`); err++; } };
  t.p1.forEach((a, i) => cmp('I' + (i + 1), a, r.p1[i], t.doubt.includes('p1_' + i)));
  t.p2.forEach((q, i) => q.forEach((a, j) => cmp('II' + (i + 1) + 'abcd'[j], a, r.p2[i][j], false)));
  t.p3.forEach((s, i) => { tot++; const x = r.p3[i]; const want = s === '' ? 'blank' : 'ok';
    if (x.state === 'doubt') { dbt++; e.push('III' + (i + 1) + ':doubt'); err++; return; }
    if (x.state !== want || (want === 'ok' && x.str !== s)) { e.push(`III${i + 1}:${s}->${x.str}(${x.state})`); err++; } });
  if (r.stt !== t.stt) e.push(`STT ${t.stt}->${r.stt}`), err++;
  if (r.ma !== t.ma) e.push(`MA ${t.ma}->${r.ma}`), err++;
  if (tp.lop.length && r.lop !== t.lop) e.push(`LOP ${t.lop}->${r.lop}`), err++;
  if (e.length) console.log(f, JSON.stringify(t.opt), e.join(' | '));
}
console.log(`Phiếu ${n}, không đọc được ${fail}, lỗi ${err}/${tot}, nghi ngờ ${dbt}, tb ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)} ms`);
