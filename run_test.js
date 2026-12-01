// Chạy lõi trên ảnh giả lập, so với đáp án đúng
const fs = require('fs');
require('./core.js');
const dir = process.argv[2] || 'tests';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
let nSheet = 0, nFail = 0, qErr = 0, qTot = 0, sttErr = 0, maErr = 0, doubtFlag = 0, missedDoubt = 0, tms = [];
for (const f of files) {
  const t = JSON.parse(fs.readFileSync(`${dir}/${f}`));
  const g = new Uint8Array(fs.readFileSync(`${dir}/${f.replace('.json', '.gray')}`));
  const t0 = Date.now();
  const r = OMR.process({ w: t.w, h: t.h, g });
  tms.push(Date.now() - t0);
  nSheet++;
  if (!r.ok) { nFail++; console.log(f, 'KHÔNG ĐỌC ĐƯỢC', r.reason, JSON.stringify(t.opt)); continue; }
  const errs = [];
  t.ans.forEach((a, i) => {
    const x = r.ans[i]; qTot++;
    const got = x.state === 'ok' ? 'ABCD'[x.pick] : x.state === 'blank' ? '' : x.state === 'multi' ? '*' : 'D?';
    if (x.state === 'doubt') { doubtFlag++; if (t.doubt.includes(i)) return; errs.push(`c${i + 1}:doubt(${a}) r=${x.rs.map(v => v.toFixed(2))}`); qErr++; return; }
    if (a.startsWith('?')) { missedDoubt++; if (got !== a[1]) { errs.push(`c${i + 1}:${a}->${got}`); qErr++; } return; }
    if (t.doubt.includes(i) && got === a) return;
    if (got !== a) { errs.push(`c${i + 1}:${a}->${got} r=${x.rs.map(v => v.toFixed(2))}`); qErr++; }
  });
  if (r.stt !== t.stt) { sttErr++; errs.push(`STT ${t.stt}->${r.stt}(${r.sttState})`); }
  if (r.ma !== t.ma) { maErr++; errs.push(`MA ${t.ma}->${r.ma}(${r.maState})`); }
  if (errs.length) console.log(f, JSON.stringify(t.opt), errs.join(' | '));
}
console.log(`\nPhiếu: ${nSheet}, không đọc được: ${nFail}; câu sai: ${qErr}/${qTot}; STT sai: ${sttErr}; mã đề sai: ${maErr}; câu bị đánh dấu nghi ngờ: ${doubtFlag}; ô nhạt chấm thẳng (không báo nghi ngờ): ${missedDoubt}`);
console.log('thời gian xử lý trung bình (ms):', Math.round(tms.reduce((a, b) => a + b, 0) / tms.length), 'max', Math.max(...tms));
