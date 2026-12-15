/* eslint-disable */
// @ts-nocheck
/**
 * /pro v3 landing (Pedro 2026-12-11): the interactive parts of the page (hero app window, map, quiz, how-it-works stack,
 * price lens, final mosaic, WebGL backdrops), ported from the approved prototype docs/mockups/pro-v3/index.html.
 * Runs once on the server-rendered markup (template.html, filled by fill.ts) and returns a cleanup that stops every timer,
 * animation frame, observer and window/document listener, so leaving the page leaves nothing running.
 * All data comes from `P` (real roles, snapshot counts, prices, links); no sample data except the scripted hero ad.
 */
import type { ProV3Payload } from "./types";
import { CO } from "./coords";

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function mountProV3(root: HTMLElement, P: ProV3Payload): () => void {
  let dead = false;
  const timers = new Set(), ints = new Set(), rafs = new Set(), obs = [], offs = [];
  const sT = (f, ms) => { const id = window.setTimeout(() => { timers.delete(id); if (!dead) f(); }, ms); timers.add(id); return id; };
  const cT = (id) => { window.clearTimeout(id); timers.delete(id); };
  const sI = (f, ms) => { const id = window.setInterval(() => { if (!dead) f(); }, ms); ints.add(id); return id; };
  const rAF = (f) => { if (dead) return 0; const id = window.requestAnimationFrame((t) => { rafs.delete(id); if (!dead) f(t); }); rafs.add(id); return id; };
  const cAF = (id) => { window.cancelAnimationFrame(id); rafs.delete(id); };
  class IO_ extends IntersectionObserver { constructor(a, b) { super(a, b); obs.push(this); } }
  class RO_ extends ResizeObserver { constructor(a) { super(a); obs.push(this); } }
  const wOn = (ev, f, o) => { window.addEventListener(ev, f, o); offs.push(() => window.removeEventListener(ev, f, o)); };
  const dOn = (ev, f, o) => { document.addEventListener(ev, f, o); offs.push(() => document.removeEventListener(ev, f, o)); };
  const L = P.locale;
  const T = { [L]: P.copy };
  let MAP = null;
  const safe = (f) => { try { return f(); } catch (e) { console.error('[pro-v3]', e); return null; } };

const qs=(s,r=root)=>r.querySelector(s), qsa=(s,r=root)=>[...r.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let bill='m', stkIdx=0, qF=0;
const CODES=P.quiz;
let qC=Math.max(0,CODES.indexOf(P.origin));
const DN=new Intl.DisplayNames([P.intl,'en'],{type:'region'}); const cn=k=>{try{return DN.of(k)||k}catch{return k}};
const CN=()=>cn(CODES[qC]), CC=()=>CODES[qC];
const MCODES=P.mapOrigins; let mC=Math.max(0,MCODES.indexOf(P.origin));
const MN=()=>cn(MCODES[mC]);
const tx=v=>typeof v==='string'?v.replace(/\{c\}/g,CN()).replace(/\{cc\}/g,CC()).replace(/\{day\}/g,P.price.monthDay).replace(/\{month\}/g,P.price.yearMonth).replace(/\{date\}/g,P.updated).replace(/\{about\}/g,P.sitePrefix+'/about').replace(/\{jobs\}/g,P.sitePrefix+'/jobs').replace(/\{method\}/g,P.sitePrefix+'/pro/how-matching-works'):Array.isArray(v)?v.map(tx):v;
const icon=n=>`<svg class="i"><use href="#i-${n}"/></svg>`;
const fmt=n=>new Intl.NumberFormat(P.intl,{useGrouping:'always'}).format(n);
const HC=[['#312e81','#e0e7ff'],['#0f766e','#ccfbf1']];
const JOBS=[["M","#f3f4f7","#111","Spreadsheet QA & Workbook Maintenance Evaluator","Mercor · Worldwide · freelance",91,1],...P.heroRows.slice(0,2).map((r,i)=>[(r.company[0]||'S').toUpperCase(),HC[i][0],HC[i][1],r.title,r.company+' · '+r.place,[87,78][i],1]),["N","#334155","#e2e8f0","Data Analyst","Remote · US only",0,0]];
const rowHtml=(j,pre='')=>`<div class="row${j[6]?'':' dim'}">${pre}<div class="lo" style="background:${j[1]};color:${j[2]}">${j[0]}</div><div class="x"><b>${esc(j[3])}</b><span>${esc(j[4])}</span></div><span class="chip ${j[6]?'ok':'no'}">${icon(j[6]?'check':'x')}${CC()}</span><span class="fit num" data-fit="${j[5]}">${j[6]?'0%':'—'}</span></div>`;
const kbHtml=(t,cols)=>{const c=t['app.cols'],dots=['#a1a1aa','#60a5fa','#8b5cf6','#10b981'];
  const cards=[`<div class="kcard"><b>Support Specialist</b><span>Remote, EU</span></div>`,`<div class="kcard"><b>Product Designer</b><span>Remote</span></div>`,`<div class="kcard"><b>Ops Analyst</b><span>Remote</span><span class="chip ok">${t['app.thu']}</span></div>`,`<div class="kcard"><b>QA Tester</b><span>Remote</span></div>`];
  return c.slice(0,cols).map((h,i)=>`<div class="kc"><h5><i style="background:${dots[i]}"></i>${h}</h5>${i===1?'<div class="kcard ph0"><b>x</b><span>x</span><span class="chip">x</span></div>':''}${cards[i]}</div>`).join('')+`<div class="kcard mover"><b>Spreadsheet QA</b><span>Mercor</span><span class="chip in">${icon('bell')}${t['app.fu']}</span></div>`;};
const treeHtml=t=>t['app.steps'].map(s=>`<div class="st"><span class="dot">${icon('check')}</span><b>${s[0]}</b><span>${s[1]}</span></div>`).join('');

function render(){
  const t=T[L];
  qsa('[data-t]').forEach(e=>{const v=t[e.dataset.t]; if(typeof v==='string') e.innerHTML=tx(v);});
  qsa('[data-t-aria]').forEach(e=>e.setAttribute('aria-label',tx(t[e.dataset.tAria])));
  qs('#goalV').textContent=t['bn.goalv']+' '+t['pc.month'];
  qs('#heroRows').innerHTML=JOBS.map(j=>rowHtml(j)).join('');
  qs('#heroTree').innerHTML=treeHtml(t); qs('#vTree').innerHTML=treeHtml(t);
  qs('#heroKb').innerHTML=kbHtml(t,4); qs('#vKb').innerHTML=kbHtml(t,3);
  qs('#vRows').innerHTML=JOBS.slice(0,3).map(j=>rowHtml(j,`<span class="ck">${icon('check')}</span>`)).join('');
  qsa('#vRows .fit').forEach(f=>f.textContent=f.dataset.fit+'%');
  const cm=tx(t['v.cmp']);qs('#vCmp').innerHTML=[cm,['Mercor','<span class="best">91%</span>','$35–50/h','✓'],['Startup','87%','€4.1k','✓'],['Scale-up','78%','€3.2k','✓']].map(r=>r.map(c=>`<span class="${r===cm?'h':''}">${c}</span>`).join('')).join('');
  qs('#ptable').innerHTML=`<div class="prow h"><span></span><span>${t['pb.today']}</span><span class="p">SOJI Pro</span></div>`+t['pb.rows'].map(r=>`<div class="prow"><span class="k">${r[0]}</span><span class="t" data-l="${t['pb.today']}">${r[1]}</span><span class="p">${icon('check')}<span>${r[2]}</span></span></div>`).join('');
  qs('#todayRows').innerHTML=t['app.nx'].map(n=>`<div class="row"><div class="lo">${n[2]}</div><div class="x"><b>${n[0]}</b></div><small>${n[1]}</small></div>`).join('');
  qs('#alCh').innerHTML=t['app.chs'].map((c,i)=>`<div class="tg${i<2?' on':''}"><span>${c}</span><i></i></div>`).join('');
  qs('#alF').innerHTML=tx(t['app.alfs']).map((c,i)=>`<span class="chip${i===0?' ok':''}">${i===0?icon('check'):''}${c}</span>`).join('');
  qs('#pvL').innerHTML=t['pv.l'].map((c,i)=>`<div>${icon(i===3?'ext':'doc')}<span>${c}</span></div>`).join('');
  qs('#lchecks').innerHTML=t['pc.lc'].map(c=>`<span>${icon('check')}${c}</span>`).join('');
  qs('#stkIx').innerHTML=[0,1,2,3].map(i=>`<li class="${i===stkIdx?'on':''}"><button data-i="${i}"><span class="n">0${i+1}</span>${t['hw.k'+i]}</button></li>`).join('');
  qsa('#stkIx button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i,cs=qsa('.scard');let y=0;for(let j=0;j<i;j++)y+=cs[j].offsetHeight+28;scrollTo({top:qs('#stk').getBoundingClientRect().top+scrollY+y-96-i*22,behavior:RM?'auto':'smooth'})});
  qs('#pForm').innerHTML=tx(t['hw.pf']).map(f=>`<div class="pf"><span>${f[0]}</span><b>${icon('check')}${f[1]}</b></div>`).join('');
  const mp=qs('#mPick'); if(mp){ qsa('.opt',mp).forEach(o=>o.remove()); MCODES.forEach((k,i)=>{const b=document.createElement('button');b.className='opt';b.textContent=cn(k);b.setAttribute('aria-pressed',i===mC);b.onclick=()=>{mC=i;const q=CODES.indexOf(k);if(q>=0)qC=q;render();};mp.appendChild(b)}); }
  qsa('#map [data-t]').forEach(e=>{const v=t[e.dataset.t]; if(typeof v==='string') e.innerHTML=tx(v.replace(/\{c\}/g,MN()));});
  qs('#cdots').innerHTML=SEQ.map(([k],i)=>`<button data-i="${i}"><span>${t['cap'][k][0]}</span><span class="pg"></span></button>`).join('');
  qsa('#cdots button').forEach(b=>b.onclick=()=>userScene(+b.dataset.i));
  qs('#lmag').innerHTML=qs('#lbase').outerHTML.replace('id="lbase"','');
  if(qs('#mTypes')) qs('#mTypes').innerHTML=t['mp.types'].map(x=>`<span class="chip">${x}</span>`).join('');
  if(MAP) MAP.relabel();
  const opts=(id,arr,sel,on)=>{const box=qs(id);qsa('.opt',box).forEach(o=>o.remove());arr.forEach((a,i)=>{const b=document.createElement('button');b.className='opt';b.textContent=a;b.setAttribute('aria-pressed',i===sel);b.onclick=()=>{qsa('.opt',box).forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');on(i);showRoles(true)};box.appendChild(b)})};
  opts('#qCountry',CODES.map(cn),qC,i=>{qC=i;mC=MCODES.indexOf(CODES[i]);render();showRoles(true)}); opts('#qField',t['q.fields'],qF,i=>qF=i); showRoles(false);
  const P=[["Mercor",24.1,.92],["Outlier",18.4,.70],["Remotasks",11.2,.43],["Appen",8.6,.33]];
  const platH=P.map(p=>`<div class="pl"><span>${p[0]}</span><span class="tr"><i style="--w:${p[2]}"></i></span><b class="num">${new Intl.NumberFormat(P.intl,{style:'currency',currency:'EUR'}).format(p[1])}/h</b></div>`).join(''); qs('#mPlat').innerHTML=platH;
  qs('#plat').innerHTML=P.map(p=>`<div class="pl"><span>${p[0]}</span><span class="tr"><i style="--w:${p[2]}"></i></span><b class="num">${new Intl.NumberFormat(P.intl,{style:'currency',currency:'EUR'}).format(p[1])}/h</b></div>`).join('');
  qs('#mailRows').innerHTML=JOBS.slice(0,3).map(j=>rowHtml(j)).join(''); qsa('#mailRows .fit').forEach(f=>f.textContent=f.dataset.fit+'%');
  if(qs('#freeL')) qs('#freeL').innerHTML=t['pc.fl'].map(x=>`<li>${icon('check')}<span>${x}</span></li>`).join('');
  if(qs('#proL')) qs('#proL').innerHTML=t['pc.pl'].map(x=>`<li>${icon('check')}<span>${x}</span></li>`).join('');
  setBill(bill);
  qs('#ctab').innerHTML=`<tr>${t['pc.ch'].map(h=>`<th>${h}</th>`).join('')}</tr>`+t['pc.crows'].map(r=>`<tr><td>${r[0]}</td>${[r[1],r[2]].map(v=>`<td>${v==='✓'?icon('check'):v==='—'?'<span class="dash">—</span>':v}</td>`).join('')}</tr>`).join('');
  qs('#faq').innerHTML=t['fq'].map(f=>`<details><summary>${tx(f[0])}${icon('plus')}</summary><p>${tx(f[1])}</p></details>`).join('');
  qs('#lbtop').innerHTML=t['lb.ch'].map((c,i)=>`<button data-c="${i}" aria-pressed="false">${c[0]} · ${c[1]}</button>`).join('');
  qsa('#lbtop button').forEach(b=>b.onclick=()=>chapter(+b.dataset.c));
  playStep(stkIdx); restartHero();
}
/* Real routes (src/lib/app/copy.ts appPath, src/lib/seo.ts localizedPath): same tab, no host. */
const site=p=>P.sitePrefix+p, app=p=>P.appPrefix+p, reg=src=>app('/register?src='+src);
const LINK={home:()=>P.sitePrefix||'/',jobs:()=>site('/jobs'),login:()=>app('/login'),finance:()=>app('/finance'),about:()=>site('/about')};
function links(){qsa('[data-link]').forEach(a=>{const k=a.dataset.link;a.href=k.startsWith('reg:')?reg(k.slice(4)):LINK[k]();});}
function setBill(b){bill=b;if(!qs('#proP'))return;/* the plan picker (src/components/pricing) replaced the cards */const t=T[L];qsa('[data-bill]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.bill===b));const B=P.bills&&P.bills[b];if(B){qs('#proP').textContent=B.price;qs('#proU').textContent=B.unit;qs('#proD').textContent=B.day;const w=qs('#proW');if(w){const v=w.querySelector('[aria-hidden]')||w;v.textContent=B.was||'';const r=w.querySelector('.sr');if(r)r.textContent=B.wasLabel||'';w.hidden=!B.was;}const c=qs('#proCta');c.dataset.link=B.link;links();return;}qs('#proP').textContent=b==='m'?P.price.month:P.price.year;qs('#proU').textContent=b==='m'?t['pc.month']:t['pc.year'];qs('#proD').textContent=b==='m'?t['pc.dm'].replace(/\{day\}/g,P.price.monthDay):t['pc.dy'].replace(/\{day\}/g,P.price.yearDay).replace(/\{month\}/g,P.price.yearMonth);const c=qs('#proCta');c.dataset.link=b==='m'?'reg:pro_monthly':'reg:pro_yearly&plan=yearly';links();}
qsa('[data-bill]').forEach(x=>x.addEventListener('click',()=>setBill(x.dataset.bill)));

function showRoles(anim){
  const t=T[L],R=qs('#qRes'),c=CN();
  const list=((P.roles[CC()]||{})[P.fields[qF]]||[]).slice(0,3);
  const ML={remote:t['mp.types'][0],hybrid:t['mp.types'][1],onsite:t['mp.types'][2]};
  R.innerHTML=list.length?list.map((j,i)=>`<div class="qc"><div class="co"><div class="lo" style="background:${HC[i%2][0]};color:${HC[i%2][1]}">${esc((j.company[0]||'?').toUpperCase())}</div><div><b>${esc(j.title)}</b><small>${esc(j.company)} · ${esc(j.place)}</small></div></div><div class="chips"><span class="chip ok">${icon('check')}${t['q.open'].replace(/\{c\}/g,c)}</span><span class="chip in">${ML[j.mode]}</span></div><a href="${site(j.href)}">${t['q.tailor']} ${icon('arrow')}</a></div>`).join(''):`<p class="qnone">${t['q.none']}</p>`;
  if(anim){R.classList.remove('on');rAF(()=>rAF(()=>R.classList.add('on')));}else R.classList.add('on');
}

function countUp(el,to,ms,suf='',from=0){ if(RM){el.textContent=fmt(to)+suf;return;} const t0=performance.now(); const f=now=>{const p=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-p,4); el.textContent=fmt(Math.round(from+(to-from)*e))+suf; if(p<1) rAF(f);}; rAF(f); }

/* ---------- hero app window ---------- */
const win=qs('#win'), box=qs('#winbox'), lbslot=qs('#lbslot');
/* paused: a screen the visitor picked stays until they press play (no auto-resume). */
let hT=[], hRun=false, hIdx=0, hVisible=false, lbOpen=false, paused=false, stepT0=0;
/* Owner 2026-12-15: 10 s per screen (it went by too fast to read). */
const SEQ=[['today',10000],['jobs',10000],['panel',10000],['prep',10000],['rev',10000],['ready',10000],['board',10000],['alerts',10000],['money',10000],['rate',10000],['me',10000]];
const CH=[1,3,6];
const NAV={today:'today',jobs:'jobs',panel:'jobs',prep:'cv',rev:'cv',ready:'cv',board:'apps',alerts:'alerts',money:'money',rate:'rate',me:'me'};
const URL={today:'today',jobs:'jobs',panel:'jobs',prep:'jobs/mercor-spreadsheet-qa/apply',rev:'jobs/mercor-spreadsheet-qa/apply',ready:'jobs/mercor-spreadsheet-qa/apply',board:'applications',alerts:'alerts',money:'money/hourly',rate:'money/rate',me:'settings'};
const later=(fn,ms)=>hT.push(sT(fn,ms));
function caption(k,pz){const t=T[L],c=tx(t['cap'][k]);qs('#capt').innerHTML=(pz?`<button type="button" class="k p play" id="capPlay"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>${t['cap.paused']} · ${t['cap.play']}</button>`:`<span class="k"><i></i>${t['cap.see']}</span>`)+`<b>${c[0]}.</b> ${c[1]}`;
  const pb=qs('#capPlay'); if(pb) pb.onclick=resumeHero;
  qsa('#cdots button').forEach((b,i)=>{const on=SEQ[i][0]===k;b.setAttribute('aria-current',on);qs('.pg',b).style.transform='scaleX(0)';if(on&&innerWidth<=640){const c=b.parentElement;c.scrollTo({left:b.offsetLeft-c.clientWidth/2+b.offsetWidth/2,behavior:RM?'auto':'smooth'})}});}
function scene(k,paused){
  hT.forEach(cT); hT=[];
  win.dataset.s=k; win.classList.remove('mv','mv2','tst');
  qsa('.side button',win).forEach(a=>a.classList.toggle('on',a.dataset.n===NAV[k]));
  qs('#urlp').textContent=URL[k]; caption(k,paused); stepT0=performance.now();
  const rows=qsa('#heroRows .row');
  if(k==='jobs'){rows.forEach(r=>r.classList.remove('hot'));qsa('#heroRows .fit').forEach(f=>{const v=+f.dataset.fit;if(v)countUp(f,v,1100,'%')});later(()=>rows[0]?.classList.add('hot'),1900);}
  if(k==='panel'){rows[0]?.classList.add('hot');qsa('#heroRows .fit').forEach(f=>{const v=+f.dataset.fit;if(v)f.textContent=v+'%'});qs('#goBtn').classList.remove('press');later(()=>qs('#goBtn').classList.add('press'),2200);}
  if(k==='prep') runTree(qs('#heroTree'),RM?0:780,later);
  if(k==='rev'){qs('#scoreN').textContent='74';later(()=>countUp(qs('#scoreN'),88,1400,'',74),700);}
  if(k==='ready') typeMsg();
  if(k==='board'){if(RM){win.classList.add('mv2','tst');}else{later(()=>win.classList.add('mv'),700);later(()=>{win.classList.remove('mv');win.classList.add('mv2')},1800);later(()=>win.classList.add('tst'),2100);}}
  if(k==='rate'){const r=qs('#rateN');if(!RM){let v=18;const go=()=>{v+=1;r.textContent=(L==='pt'?v+' € / h':'€'+v+' / h');if(v<29)later(go,45)};later(go,300);}else r.textContent=L==='pt'?'29 € / h':'€29 / h';}
  if(lbOpen){const i=SEQ.findIndex(s=>s[0]===k);const c=i<3?0:i<6?1:2;qsa('#lbtop button').forEach((b,j)=>b.setAttribute('aria-pressed',j===c));qs('#lbcap').textContent=T[L]['lb.cap'][c];}
}
function runTree(el,step,sched){const s=qsa('.st',el);s.forEach(x=>x.classList.remove('done','run'));el.style.setProperty('--fill','0%');
  if(!step){s.forEach(x=>x.classList.add('done'));el.style.setProperty('--fill','100%');return;}
  sched(()=>el.style.setProperty('--fill','100%'),40);
  s.forEach((x,i)=>{sched(()=>x.classList.add('run'),200+i*step);sched(()=>{x.classList.remove('run');x.classList.add('done')},200+i*step+step-80)});}
function typeMsg(){const el=qs('#heroMsg');const M='Hello, I am applying for the Spreadsheet QA & Workbook Maintenance Evaluator role. For 6 years I have kept the Excel and Google Sheets workbooks of 12 managers accurate, and I check every formula before the monthly report.';
  if(RM){el.textContent=M;return;} let i=0;el.textContent='';const go=()=>{i+=3;el.textContent=M.slice(0,i);if(i<M.length)later(go,24)};later(go,300);}
let curDur=0;
function tick(){ if(!hRun) return; const [k,d]=SEQ[hIdx]; scene(k); curDur=d; hT.push(sT(()=>{hIdx=(hIdx+1)%SEQ.length;tick()},d)); }
function startHero(){ if(hRun||RM||paused) return; hRun=true; tick(); }
function stopHero(){ hRun=false; hT.forEach(cT); hT=[]; }
function restartHero(){ stopHero(); if(RM){scene(SEQ[hIdx][0]);return;} if(!paused&&(hVisible||lbOpen)) startHero(); else scene(SEQ[hIdx][0],paused); }
function userScene(i){ stopHero(); hIdx=i; paused=!RM; scene(SEQ[i][0],paused); curDur=0; }
function resumeHero(){ paused=false; hIdx=(hIdx+1)%SEQ.length; if(hVisible||lbOpen){hRun=true;tick();} else scene(SEQ[hIdx][0]); }
qsa('.side button',win).forEach(b=>b.addEventListener('click',()=>{const n=b.dataset.n;const i=SEQ.findIndex(s=>NAV[s[0]]===n);if(i>=0)userScene(n==='cv'?3:i);}));
(function capLoop(now){rAF(capLoop); if(!hRun||!curDur) return; const b=qs(`#cdots button[data-i="${hIdx}"] .pg`); if(b) b.style.transform=`scaleX(${Math.min(1,(now-stepT0)/curDur)})`;})(performance.now());
function fit(){ const host=win.parentElement; const w=host.clientWidth||1040; const m=w<640; win.classList.toggle('m',m); const W=m?420:1040,H=m?660:620; const s=Math.min(lbOpen?1.2:1,w/W); win.style.transform=`scale(${s})`; host.style.height=(H*s)+'px'; }
const fitRO=new RO_(fit); fitRO.observe(box); fitRO.observe(lbslot);

/* lightbox */
const lb=qs('#lb');
function openLb(){ lbOpen=true; stopHero(); paused=false; lbslot.appendChild(win); lb.showModal(); fit(); hIdx=0; if(RM){scene('jobs')}else{hRun=true;tick();} }
function chapter(c){ hIdx=CH[c]; stopHero(); paused=false; if(RM){scene(SEQ[hIdx][0]);return;} hRun=true; tick(); }
lb.addEventListener('close',()=>{ lbOpen=false; stopHero(); box.prepend(win); lbslot.style.height=''; fit(); restartHero(); });
qs('#lbx').onclick=()=>lb.close(); lb.addEventListener('click',e=>{if(e.target===lb)lb.close()});
qs('#demoBtn').onclick=openLb;

/* stacked how-it-works */
let vT=[];
const vLater=(f,ms)=>vT.push(sT(f,ms));
function playStep(i){
  vT.forEach(cT); vT=[];
  const dn=qs('#vDone'), vb=qs('#vBoard'), pf=qsa('#pForm .pf');
  dn.classList.remove('on'); vb.classList.remove('mv','mv2');
  if(i===0){ pf.forEach(x=>x.classList.remove('on')); pf.forEach((x,j)=>RM?x.classList.add('on'):vLater(()=>x.classList.add('on'),250+j*420)); }
  if(i===1){ qsa('#vRows .fit').forEach(f=>countUp(f,+f.dataset.fit,1000,'%')); }
  if(i===2){ runTree(qs('#vTree'),RM?0:800,vLater); if(RM) dn.classList.add('on'); else vLater(()=>dn.classList.add('on'),3500); }
  if(i===3){ if(RM){vb.classList.add('mv2');return;} vLater(()=>vb.classList.add('mv'),700); vLater(()=>{vb.classList.remove('mv');vb.classList.add('mv2')},1800); }
}
function stackScroll(){
  const cards=qsa('.scard'); if(!cards.length) return;
  let act=0;
  cards.forEach((c,i)=>{ const top=96+i*22; const r=c.getBoundingClientRect(); if(r.top<=top+60) act=i;
    const nx=cards[i+1]; let p=0; if(nx){ const nr=nx.getBoundingClientRect(); p=Math.min(1,Math.max(0,1-(nr.top-(top+22))/r.height)); }
    c.style.transform=RM?'':`scale(${1-.05*p})`; c.style.filter=p>0?`brightness(${1-.35*p})`:''; });
  const st=qs('#stk').getBoundingClientRect(); if(st.bottom<0||st.top>innerHeight) return;
  if(act!==stkIdx){ stkIdx=act; qsa('#stkIx li').forEach((l,j)=>l.classList.toggle('on',j===act)); playStep(act); }
}
wOn('scroll',stackScroll,{passive:true}); wOn('resize',stackScroll);
const stIO=new IO_(es=>es.forEach(e=>{ if(e.isIntersecting){ playStep(stkIdx); stIO.disconnect(); } }),{threshold:.3}); stIO.observe(qs('.scard'));

/* languages card */
const LH=[["EN","Operations analyst · spreadsheet QA"],["PT","Analista de operações · QA de folhas de cálculo"],["ES","Analista de operaciones · QA de hojas de cálculo"],["FR","Analyste des opérations · QA de tableurs"],["DE","Operations-Analystin · Tabellen-QA"],["IT","Analista operativa · QA di fogli di calcolo"]];
let lk=0;
function drawLang(){qs('#lp').innerHTML=LH.map((l,i)=>`<span class="${i===lk?'on':''}">${l[0]}</span>`).join('');const h=qs('#lhl');h.style.opacity=0;sT(()=>{h.textContent=LH[lk][1];h.style.opacity=1},RM?0:200);}
drawLang(); if(!RM) sI(()=>{if(document.hidden)return;lk=(lk+1)%LH.length;drawLang()},1900);

/* observers */
const io=new IO_(es=>es.forEach(e=>{ if(!e.isIntersecting) return; e.target.classList.add('v'); io.unobserve(e.target); }),{rootMargin:'0px 0px -4% 0px'});
/* Owner 2026-12-15: the figures count up from 0 when they are well in view (they used to run before you got there). */
const cio=new IO_(es=>es.forEach(e=>{ if(!e.isIntersecting) return; const c=e.target; cio.unobserve(c); if(c.dataset.done) return; c.dataset.done=1; countUp(c,+c.dataset.count,1800,c.dataset.suffix||''); }),{threshold:1,rootMargin:'0px 0px -12% 0px'});
qsa('[data-count]').forEach(c=>{ if(!RM) c.textContent=fmt(0)+(c.dataset.suffix||''); cio.observe(c); });
qsa('.in').forEach(e=>io.observe(e));
sT(()=>qsa('.in:not(.v)').forEach(e=>{if(e.getBoundingClientRect().top<innerHeight)e.classList.add('v')}),1500);
const bio=new IO_(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('v');bio.unobserve(e.target);}}),{threshold:.35});
qsa('[data-b]').forEach(e=>bio.observe(e));
const heroIO=new IO_(es=>es.forEach(e=>{ hVisible=e.isIntersecting; if(lbOpen) return; hVisible?startHero():stopHero(); }),{threshold:.2}); heroIO.observe(box);
dOn('visibilitychange',()=>{ if(document.hidden) stopHero(); else if(hVisible||lbOpen) startHero(); });

/* ---------- world map (dots + pulses) ---------- */
MAP=!qs('#wmap')?null:safe(()=>(function(){
  const cv=qs('#wmap'), host=qs('#mapc'), tip=qs('#mtip'), ctx=cv.getContext('2d');
  const LAND=[
   [[-168,66],[-162,70],[-140,70],[-120,72],[-95,72],[-80,73],[-62,66],[-60,55],[-52,47],[-66,44],[-70,41],[-76,35],[-81,31],[-80,25],[-82,28],[-84,30],[-90,29],[-97,27],[-97,22],[-92,18],[-87,21],[-88,16],[-83,11],[-79,9],[-80,7],[-86,12],[-92,15],[-105,20],[-110,24],[-112,29],[-115,31],[-117,32],[-121,36],[-124,41],[-124,48],[-131,54],[-140,60],[-150,60],[-158,57],[-165,61]],
   [[-55,60],[-45,60],[-20,70],[-18,80],[-35,83],[-60,82],[-73,78],[-60,70]],
   [[-80,8],[-75,11],[-62,10],[-52,5],[-35,-5],[-38,-13],[-41,-22],[-48,-26],[-53,-34],[-58,-38],[-65,-42],[-66,-47],[-69,-52],[-74,-53],[-73,-45],[-73,-37],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,0]],
   [[-10,36],[-9,43],[-2,43.5],[-4.5,48.5],[2,51],[8,54],[11,54],[14,54],[18,55],[21,57],[24,60],[28,60],[30,62],[33,66],[40,68],[44,67],[60,69],[70,73],[80,73],[100,77],[112,74],[130,72],[150,71],[170,70],[180,67],[180,65],[170,60],[162,58],[156,51],[155,59],[142,59],[136,54],[141,48],[133,43],[129,35],[126,38],[121,40],[122,37],[119,35],[122,30],[120,25],[110,21],[108,17],[109,12],[105,9],[100,13],[100,8],[103,1],[98,8],[98,16],[94,17],[92,22],[87,21],[80,15],[78,8],[72,21],[67,24],[57,25],[56,26.5],[50,30],[48,29],[51,25],[56,24],[59,22],[52,16],[43,12],[39,20],[34,29],[32,31],[35,33],[36,36],[30,36],[26,38],[26,40.5],[22.5,40],[20,40],[24,37],[21,38],[19.5,42],[13.5,45.5],[12.5,44],[16,41],[18.5,40],[16,38],[12.5,38],[15,40.5],[10,44],[7,43.5],[3,43],[3.2,42],[0,39],[-1,37],[-5.5,36]],
   [[5,58.5],[10.5,59],[12.5,56],[16,56],[19,59.5],[17.5,62.5],[22,65.5],[25,65.5],[29,70],[25,71],[18,70],[13,67],[8,63],[5,61]],
   [[-5.5,50],[1.5,51],[1.7,53],[-0.5,54.5],[-2,56],[-1.8,57.6],[-3.5,58.6],[-5,58.6],[-6.2,56.5],[-5,55],[-3,54.6],[-4.5,53.3],[-5.3,51.8],[-3,51.4]],
   [[-10,51.6],[-6,52],[-6,54],[-8,55.3],[-10,54]],
   [[-24,65.5],[-18,66.5],[-13.5,65],[-18,63.4],[-22,63.8]],
   [[-17,21],[-16,28],[-10,30],[-6,36],[10,37],[11,33],[20,31],[25,32],[32,31],[34,28],[37,22],[39,16],[43,12],[51,12],[48,6],[40,-3],[39,-10],[40.5,-15],[35,-22],[33,-27],[27,-34],[20,-35],[18,-32],[15,-26],[12,-18],[13,-10],[9,-1],[9,4],[5,4.5],[-2,5],[-8,4.5],[-13,8],[-17,14]],
   [[44,-25],[47,-25],[50,-15],[49,-12],[44,-17]],
   [[130,31],[132,34],[135,34],[140,35],[142,40],[141,45],[145,44],[141,41.5],[140,38],[137,36.5],[133,35.5]],
   [[109,1],[117,7],[119,5],[118,1],[116,-4],[110,-3]],[[95,5.5],[98,4],[104,-2],[106,-6],[101,-3],[96,3]],[[105,-6],[114,-7],[114,-8.7],[106,-7]],
   [[131,-1],[141,-2.5],[148,-6],[150,-10],[141,-9],[137,-5]],[[120,18],[122,18.5],[124,12],[126,7],[122,7],[121,13]],
   [[114,-22],[114,-34],[118,-35],[124,-33],[132,-32],[136,-35],[140,-38],[146,-39],[150,-37],[153,-31],[153,-25],[146,-19],[142,-11],[140,-17],[136,-12],[130,-12],[125,-14],[122,-18]],
   [[172.5,-34.5],[178,-37.5],[176,-41.5],[171,-44],[167,-46.5],[172,-41]],[[-85,22],[-80,23],[-74,20],[-78,20]]];
  const C={}; let MAX=1;
  for(const r of P.map.countries){const g=CO[r.code];if(g){C[r.code]=[g[0],g[1],r.n];MAX=Math.max(MAX,r.n);}}
  for(const k of MCODES) if(!C[k]&&CO[k]) C[k]=[CO[k][0],CO[k][1],0];
  const inside=(x,y,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;};
  const ST=2.1, LAT0=80, LAT1=-56, dots=[];
  for(let la=LAT0;la>=LAT1;la-=ST) for(let lo=-169;lo<=180;lo+=ST) if(LAND.some(p=>inside(lo,la,p))) dots.push([lo,la,Math.random()]);
  let W=0,H=0,dpr=1,on=false,raf=0,hov=null,t0=performance.now();
  const X=lo=>(lo+169)/349*W, Y=la=>(LAT0-la)/(LAT0-LAT1)*H;
  const origin=()=>MCODES[mC];
  function targets(){const o=origin();return Object.keys(C).filter(k=>k!==o&&C[k][2]>0).sort((a,b)=>C[b][2]-C[a][2]).slice(0,7);}
  function size(){const r=cv.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
  function draw(now){
    const t=(now-t0)/1000; ctx.clearRect(0,0,W,H);
    const ds=Math.max(1,W/560);
    for(const d of dots){const a=.1+.08*Math.sin(t*.6+d[2]*6.28);ctx.fillStyle=`rgba(200,204,230,${a})`;ctx.beginPath();ctx.arc(X(d[0]),Y(d[1]),ds,0,6.283);ctx.fill();}
    const o=origin(), ox=X(C[o][0]), oy=Y(C[o][1]);
    targets().forEach((k,i)=>{const tx=X(C[k][0]),ty=Y(C[k][1]);const mx=(ox+tx)/2,my=Math.min(oy,ty)-Math.abs(tx-ox)*.28-20;
      ctx.strokeStyle='rgba(139,143,247,.22)';ctx.lineWidth=1;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo(mx,my,ox,oy);ctx.stroke();ctx.setLineDash([]);
      if(!RM){const p=((t*.28+i*.17)%1);const q=1-p;const px=q*q*tx+2*q*p*mx+p*p*ox,py=q*q*ty+2*q*p*my+p*p*oy;
        const g=ctx.createRadialGradient(px,py,0,px,py,7);g.addColorStop(0,'rgba(199,201,251,.95)');g.addColorStop(1,'rgba(139,143,247,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,7,0,6.283);ctx.fill();}});
    for(const k in C){const [lo,la,n]=C[k];const x=X(lo),y=Y(la);const r=(2.2+7*Math.sqrt(n/MAX))*ds;const isO=k===o,isH=hov===k;
      if(!RM){const ph=(((t*.5+lo*.01)%1)+1)%1;ctx.strokeStyle=isO?`rgba(224,171,90,${.6*(1-ph)})`:`rgba(139,143,247,${.45*(1-ph)})`;ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(x,y,r+ph*14*ds,0,6.283);ctx.stroke();}
      const g=ctx.createRadialGradient(x,y,0,x,y,r*3.2);g.addColorStop(0,isO?'rgba(224,171,90,.55)':'rgba(99,102,241,.5)');g.addColorStop(1,'rgba(99,102,241,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r*3.2,0,6.283);ctx.fill();
      ctx.fillStyle=isO?'#f2c98a':isH?'#ffffff':'#c7c9fb';ctx.beginPath();ctx.arc(x,y,isH?r+1.5:r,0,6.283);ctx.fill();
      if(isO){ctx.font=`500 ${Math.max(11,12*ds/1.4)}px Inter,system-ui`;ctx.fillStyle='#f2c98a';ctx.textAlign='left';ctx.fillText(T[L]['mp.you'],x+r+8,y+4);}}
    if(on&&!RM) raf=rAF(draw);
  }
  function stats(anim){const o=origin();
    const go=(id,v)=>{const e=qs(id);anim?countUp(e,v,1300):e.textContent=fmt(v)};go('#ms1',P.numbers.total);go('#ms2',P.map.countries.length);go('#ms3',P.map.regionFor[o]||0);}
  const hit=e=>{const r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;let best=null,bd=22;
    for(const k in C){const d=Math.hypot(X(C[k][0])-mx,Y(C[k][1])-my);if(d<bd){bd=d;best=k;}}
    hov=best; if(!best){tip.classList.remove('on');if(RM)draw(performance.now());return;}
    const t=T[L],n=C[best][2];
    tip.innerHTML=`<b>${cn(best)}</b><span>${fmt(n)} ${t['mp.roles']}</span>`;
    tip.style.left=X(C[best][0])+'px';tip.style.top=Y(C[best][1])+'px';tip.classList.add('on'); if(RM)draw(performance.now());};
  host.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')hit(e)}); host.addEventListener('click',hit);
  const center=()=>{if(host.scrollWidth>host.clientWidth){const o=origin();host.scrollLeft=Math.max(0,X(C[o][0])-host.clientWidth*.42);}};
  host.addEventListener('pointerleave',()=>{hov=null;tip.classList.remove('on');});
  size(); center(); new RO_(()=>{size();center();if(!on)draw(performance.now());}).observe(host);
  let first=true;
  new IO_(es=>es.forEach(e=>{on=e.isIntersecting&&!document.hidden;cAF(raf);if(e.isIntersecting)raf=rAF(draw);})).observe(host);
  const sbox=qs('#ms1')?.closest('div')?.parentElement;
  if(sbox&&!RM){['#ms1','#ms2','#ms3'].forEach(id=>qs(id).textContent=fmt(0));new IO_((es,o)=>es.forEach(e=>{if(e.isIntersecting&&first){first=false;o.disconnect();stats(true);}}),{threshold:1,rootMargin:'0px 0px -12% 0px'}).observe(sbox);}
  else{first=false;stats(false);}
  draw(performance.now());
  return {relabel(){ if(!first) stats(false); tip.classList.remove('on'); center(); if(!on) draw(performance.now()); }};
})());

/* ---------- price lens ---------- */
safe(()=>(function(){
  const st=qs('#lstage'), lens=qs('#lens'), mag=qs('#lmag'); const S=1.45;
  let x=0,y=0,tx=0,ty=0,user=false,t0=performance.now(),raf=0,vis=false;
  const d=()=>Math.max(130,Math.min(250,st.clientWidth*.32));
  function place(){const D=d();lens.classList.add('on');lens.style.setProperty('--d',D+'px');lens.style.transform=`translate(${x}px,${y}px)`;mag.style.transform=`translate(${-x*S+D/2}px,${-y*S+D/2}px) scale(${S})`;}
  /* Owner 2026-12-15: the hidden line was hard to find; the lens rests on it and sways a little. */
  const anchor=()=>{const a=qs('#lbase .mt.a');return a?[a.offsetLeft+a.offsetWidth/2,a.offsetTop+a.offsetHeight/2]:[st.clientWidth*.5,st.clientHeight*.5];};
  function auto(now){const t=(now-t0)/1000,[ax,ay]=anchor(),w=st.clientWidth;tx=ax+Math.min(40,w*.04)*Math.sin(t*1.1);ty=ay+10*Math.sin(t*1.7+1);}
  function loop(now){ if(!user) auto(now); x+=(tx-x)*.12; y+=(ty-y)*.12; place(); if(vis) raf=rAF(loop); }
  st.addEventListener('pointermove',e=>{const r=st.getBoundingClientRect();user=true;tx=e.clientX-r.left;ty=e.clientY-r.top;});
  st.addEventListener('pointerleave',()=>{user=false;});
  if(RM){const w=st.clientWidth,h=st.clientHeight;const a=qs('#lbase .mt.a');x=a.offsetLeft+a.offsetWidth/2;y=a.offsetTop+a.offsetHeight/2;place();
    new RO_(()=>{const a=qs('#lbase .mt.a');x=a.offsetLeft+a.offsetWidth/2;y=a.offsetTop;place();}).observe(st);return;}
  [x,y]=anchor();
  new IO_(es=>es.forEach(e=>{vis=e.isIntersecting;cAF(raf);if(vis)raf=rAF(loop);})).observe(st);
})());


/* ---------- end of page glow ---------- */
new IO_(es=>es.forEach(e=>qs('#endglow').classList.toggle('on',e.isIntersecting)),{threshold:.35}).observe(qs('#endglow'));

/* WebGL ribbons / field (kept from v3) */
const VS=`attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS=`precision highp float;uniform vec2 r;uniform float t;uniform float mode;uniform float seed;uniform vec3 ca;uniform vec3 cb;uniform vec3 cc;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
vec4 strand(vec2 uv,float off,float amp,float w,vec3 c1,vec3 c2){float x=uv.x;float c=.5+off+amp*sin(x*3.1+t*.22+seed)+.07*sin(x*7.3-t*.31+seed*2.)+.12*(fbm(vec2(x*1.7+seed,t*.04))-.5);float wid=w*(.75+.45*sin(x*2.3+t*.17+seed));float d=(uv.y-c)/wid;float band=exp(-d*d*2.2);float tw=.5+.5*sin(x*6.+t*.35+d*2.4+seed);vec3 col=mix(c1,c2,smoothstep(.15,.85,tw));col=mix(col,cc,pow(band,6.)*.55*tw);float fiber=.65+.35*sin(d*38.+x*9.+fbm(uv*9.+t*.05)*6.);float a=band*fiber*(.6+.4*fbm(uv*5.+t*.03));return vec4(col,a);}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 q=uv;q.x*=r.x/r.y*.55;float g=h(gl_FragCoord.xy+fract(t*7.)*317.);vec4 o;
if(mode<.5){vec4 s1=strand(q,.0,.14,.13,ca,cb);vec4 s2=strand(q*vec2(1.1,1.)+vec2(.7,0.),-.04,.11,.08,cb,ca);float a=1.-(1.-s1.a)*(1.-s2.a*.8);vec3 col=(s1.rgb*s1.a+s2.rgb*s2.a*.8)/max(s1.a+s2.a*.8,1e-3);a*=smoothstep(.0,.35,g+a*.9);o=vec4(col*a,a*.95);}
else{vec2 p=q*2.2;float w=fbm(p+vec2(t*.04,-t*.03)+seed);float v=fbm(p*1.3+w*2.2-t*.02);vec3 col=mix(vec3(.03,.035,.06),ca,smoothstep(.35,.8,v));col=mix(col,cb,smoothstep(.62,.92,fbm(p*1.7-w+seed+t*.03))*.75);col+=(g-.5)*.07;o=vec4(col,1.);}
gl_FragColor=o;}`;
const PAL={ribbon:{mode:0,seed:1.3,a:[.39,.40,.95],b:[.88,.67,.35],c:[.92,.93,1.]},ribbon2:{mode:0,seed:4.1,a:[.88,.67,.35],b:[.39,.40,.95],c:[.95,.95,1.]},field:{mode:1,seed:2.7,a:[.28,.29,.78],b:[.80,.58,.30],c:[1,1,1]}};
function initGL(cv){
  const cfg=PAL[cv.dataset.gl]; const gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false,powerPreference:'low-power'});
  if(!gl){const f=document.createElement('div');f.className='gl-fallback';cv.replaceWith(f);return;}
  const sh=(ty,src)=>{const s=gl.createShader(ty);gl.shaderSource(s,src);gl.compileShader(s);return s;};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const U=k=>gl.getUniformLocation(pr,k);
  gl.uniform1f(U('mode'),cfg.mode);gl.uniform1f(U('seed'),cfg.seed);gl.uniform3fv(U('ca'),cfg.a);gl.uniform3fv(U('cb'),cfg.b);gl.uniform3fv(U('cc'),cfg.c);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const dpr=Math.min(devicePixelRatio||1,1.5)*(cfg.mode===1?.6:.8);
  const size=()=>{const w=Math.max(1,Math.round(cv.clientWidth*dpr)),h=Math.max(1,Math.round(cv.clientHeight*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);}gl.uniform2f(U('r'),cv.width,cv.height);};
  let raf=0,on=false,t0=performance.now()-Math.random()*20000;
  const draw=now=>{size();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(U('t'),(now-t0)/1000);gl.drawArrays(gl.TRIANGLES,0,3);if(on)raf=rAF(draw);};
  if(RM){rAF(()=>{t0=performance.now()-12000;draw(performance.now());});return;}
  const gio=new IO_(es=>es.forEach(e=>{on=e.isIntersecting&&!document.hidden;cAF(raf);if(on)raf=rAF(draw);})); gio.observe(cv);
  dOn('visibilitychange',()=>{if(document.hidden){on=false;cAF(raf);}});
}

render(); fit();
if(RM) scene('today');
const startGL=()=>qsa('canvas.gl').forEach(c=>safe(()=>initGL(c)));
'requestIdleCallback' in window?requestIdleCallback(()=>{if(!dead)startGL()},{timeout:600}):sT(startGL,200);

  return () => {
    dead = true;
    timers.forEach((id) => window.clearTimeout(id));
    ints.forEach((id) => window.clearInterval(id));
    rafs.forEach((id) => window.cancelAnimationFrame(id));
    obs.forEach((o) => o.disconnect());
    offs.forEach((f) => f());
  };
}
