// node test_doi_dot.js <index.html tuyệt đối> <số gieo> <số bước, vd 40> <1|2 cửa sổ>. Không ai bấm xoá: một hoặc hai cửa sổ đổi đợt, chấm, tải lại ngẫu nhiên → bài có mất không
const fs=require('fs');const P=__dirname+'/test_sync.js';const [, , html, seed0, N0, mode]=process.argv;
const src=fs.readFileSync(P,'utf8').split('const hist = p')[0].replace(/const \[, , html.*?;/,'const imgRoot="",shots="",oldHtml="";').split('8766').join(String(8800+ +seed0));
eval(src+'\n;('+main+')()');
async function main(){
 let sd=+seed0*7919; const rnd=n=>{sd=(sd*1103515245+12345)%2147483648;return Math.floor(sd/65536)%n};
 const b=await chromium.launch();
 const A=await device(b,'A',{viewport:{width:900,height:700}});
 const pages0=mode;
 const add=(p,n,tag)=>p.evaluate(([n,tag])=>{const a=window.__app,S=a.S(),out=[];for(let i=0;i<n;i++){const id=tag+'_'+i;a.R().push({id,tpl:'tn20_4',cls:'11A1',stt:'01',ma:'101',t:Date.now(),read:{stt:'01',ma:'101',p1:[],p2:[],p3:[]},edits:{}});out.push(id)}S.sound=!S.sound;document.dispatchEvent(new Event('x'));return [S.dotId,out]},[n,tag]);
 // lưu qua đường thật: nút/ô bất kì gọi saveRes: dùng hook tự chèn
 await A.evaluate(()=>{});
 const ids=[];const want=new Map();
 for(const ten of ['Li 10','Li 11','Toan 12']){const id=await A.evaluate(async t=>{const a=window.__app;await a.newDot({ten:t,tpl:'tn20_4',keysBy:{tn20_4:{101:{p1:'ABCDABCDABCDABCDABCD',p2:[],p3:[]}}}});a.S().classes['11A1']=[{stt:'01',ten:'x'}];return a.S().dotId},ten);
  const [d,o]=await add(A,10,ten.replace(' ',''));o.forEach(x=>want.set(x,d));await A.evaluate(()=>window.__app.rac.luu());ids.push(id);}
 
 const A2=await A.ctx.newPage();A2.on('dialog',d=>d.accept());await A2.goto(URL0);await A2.waitForTimeout(400);
 const B=A;const pages=mode==='1'?[A]:[A,A2];if(mode==='1')await A2.close();const log=[];
 const xem=async p=>p.evaluate(async()=>{const a=window.__app,m={};(await a.histAll()).forEach(d=>m[d.id]=[d.ten,(d.R||[]).map(r=>r.id)]);m[a.S().dotId]=[a.S().ten,a.R().map(r=>r.id)];return m});
 const dem=m=>{const s=new Set();Object.values(m).forEach(x=>x[1].forEach(i=>s.add(i)));return s};
 let k=0;
 for(let i=0;i<+N0;i++){const p=pages[rnd(pages.length)],q=rnd(10),nm=p===A?'A':p===A2?'A2':'B';
  const act=async(p,d)=>p.evaluate(d=>window.__app.activate(d),d).catch(()=>{});
  if(q<5){const d=ids[rnd(3)];log.push(nm+' mở '+ids.indexOf(d));const w=act(p,d);if(rnd(2))await w;else{const p2=pages[rnd(pages.length)],d2=ids[rnd(3)];log.push(' cùng lúc '+ids.indexOf(d2));await Promise.all([w,act(p2,d2)])}}
  else if(q<7){const [d,o]=await add(p,1,'c'+(k++));await p.evaluate(()=>window.__app.rac.luu());o.forEach(x=>want.set(x,d));log.push(nm+' chấm '+ids.indexOf(d))}
  else if(q<8){log.push(nm+' tải lại'+(rnd(2)?' giữa lúc đổi đợt':''));if(log.at(-1).includes('giữa')){p.evaluate(d=>{window.__app.activate(d)},ids[rnd(3)]).catch(()=>{})}await p.reload().catch(()=>{});await p.waitForTimeout(150)}
  else {log.push(nm+' đồng bộ');await p.evaluate(()=>{window.__sync.syncNow()}).catch(()=>{})}
  if(rnd(3)===0)await A.waitForTimeout(rnd(500));
  if(i%10===9){await A.waitForTimeout(500);
   const m=await xem(A),mb=await xem(B),s=dem(m),sb=dem(mb);const miss=[...want.keys()].filter(x=>!s.has(x)),mb2=[...want.keys()].filter(x=>!sb.has(x));
   if(miss.length||mb2.length){console.log('seed',seed0,'bước',i+1,'MẤT A:',miss.length,'B:',mb2.length,'/',want.size);console.log('  A',Object.values(m).map(x=>x[0]+':'+x[1].length).join(', '),'| B',Object.values(mb).map(x=>x[0]+':'+x[1].length).join(', '));console.log(await B.evaluate(()=>[window.__sync.SY.st,window.__sync.SY.err,!!window.__sync.SY.dk]),A.errs);console.log('  '+log.slice(-14).join(' > '));process.exitCode=1;break}
  }}
 if(!process.exitCode)console.log('seed',seed0,'đủ',want.size);
 await b.close();srv.close();process.exit();
}
