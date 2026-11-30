// RigScout · Rig picture, scale ticket, result cards and listing-site links.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== Rig picture =====
let CUR=null;
const COL={ok:'var(--ok)',warn:'var(--warn)',bad:'var(--bad)'};
const lvl=(p,guide)=>p>1?'bad':(guide!=null&&p>guide)||p>0.95?'warn':'ok';
function bodyShape(kind,x,y,w,h){
 const f=(a,b)=>`${(x+a*w).toFixed(1)},${(y+b*h).toFixed(1)}`;
 if(kind==='truck')return {p:`M${f(0,.86)} L${f(0,.52)} Q${f(0,.40)} ${f(.05,.38)} L${f(.22,.36)} L${f(.33,.05)} L${f(.62,.04)} L${f(.64,.38)} L${f(1,.38)} L${f(1,.86)} Z`,
  g:`M${f(.345,.11)} L${f(.60,.10)} L${f(.61,.34)} L${f(.29,.34)} Z`,pil:[.47]};
 if(kind==='van')return {p:`M${f(0,.86)} L${f(0,.56)} L${f(.11,.24)} Q${f(.16,.03)} ${f(.26,.03)} L${f(.97,.03)} Q${f(1,.03)} ${f(1,.10)} L${f(1,.86)} Z`,
  g:`M${f(.27,.10)} L${f(.94,.10)} L${f(.94,.33)} L${f(.17,.33)} Z`,pil:[.40,.55,.70,.83]};
 return {p:`M${f(0,.86)} L${f(0,.52)} Q${f(0,.40)} ${f(.05,.38)} L${f(.22,.36)} L${f(.36,.03)} L${f(.94,.02)} Q${f(1,.02)} ${f(1,.12)} L${f(1,.86)} Z`,
  g:`M${f(.375,.09)} L${f(.93,.08)} L${f(.935,.33)} L${f(.31,.34)} Z`,pil:[.56,.75]};
}
function drawRig(){
 const fig=$('#fig'),s=$('#rigsvg');if(!fig||!s)return;
 const W=fig.clientWidth,H=fig.clientHeight;if(!W||!H)return;
 const e=CUR;if(!e){s.innerHTML='';return}
 const r=e.r,nar=W<520,gy=H-28;
 const kind=isTruck(r)?'truck':r.body==='van'?'van':'suv';
 const tvx=W*0.035,tvw=W*(e.T?0.39:0.5),tvh=Math.min(tvw*(kind==='van'?0.56:0.47),H*0.46),tvy=gy-tvh;
 const wr=tvh*0.22,w1=tvx+tvw*0.19,w2=tvx+tvw*0.81;
 const pp=e.cap?e.used/e.cap:0,ps=lvl(pp);
 const sq=Math.max(0,Math.min(3.5,(pp-0.55)*5));
 const b=bodyShape(kind,tvx,tvy,tvw,tvh);
 const ly=tvy+tvh*0.42,lh=tvh*0.38,lx=tvx+tvw*0.03,lw=tvw*0.94,fh=Math.min(pp,1)*lh;
 const wheel=(cx,rr)=>`<circle cx="${cx}" cy="${gy-rr}" r="${rr}" fill="#0b0d0f" stroke="#2d353c" stroke-width="2"/><circle cx="${cx}" cy="${gy-rr}" r="${rr*0.45}" fill="#5b666f"/>`;
 let out=`<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="#2f3840" stroke-width="2"/>`;
 // trailer
 const hx=tvx+tvw+3,hy=gy-wr*1.35;
 if(e.T){
  const tx0=hx+W*0.055,tx1=W*0.975,tw=tx1-tx0,th=Math.min(H*0.58,tw*0.40),twr=wr*0.85,ty=gy-twr*1.9-th;
  const tp=e.towPct,ts=lvl(tp,num(S.P.thresh)/100),fw=Math.min(tp,1)*tw;
  out+=`<defs><clipPath id="tc"><rect x="${tx0}" y="${ty}" width="${tw}" height="${th}" rx="${th*0.2}"/></clipPath></defs>
  <line x1="${tx0}" y1="${ty+th*0.9}" x2="${hx}" y2="${hy}" stroke="#7d8a95" stroke-width="4" stroke-linecap="round"/>
  <rect x="${tx0}" y="${ty}" width="${tw}" height="${th}" rx="${th*0.2}" fill="var(--rv)"/>
  <rect x="${tx0}" y="${ty}" width="${fw}" height="${th}" fill="${COL[ts]}" opacity=".42" clip-path="url(#tc)"/>
  <line x1="${tx0+tw*num(S.P.thresh)/100}" x2="${tx0+tw*num(S.P.thresh)/100}" y1="${ty+4}" y2="${ty+th-4}" stroke="#16130a" stroke-dasharray="4 4" opacity=".55"/>
  <rect x="${tx0+tw*0.07}" y="${ty+th*0.2}" width="${tw*0.16}" height="${th*0.24}" rx="4" fill="var(--glass)"/>
  <rect x="${tx0+tw*0.34}" y="${ty+th*0.26}" width="${tw*0.08}" height="${th*0.66}" rx="3" fill="#b9c0c6"/>
  <rect x="${tx0+tw*0.62}" y="${ty+th*0.2}" width="${tw*0.22}" height="${th*0.22}" rx="4" fill="var(--glass)"/>
  <line x1="${tx0+6}" x2="${tx1-6}" y1="${ty+th*0.6}" y2="${ty+th*0.6}" stroke="#9aa3aa" stroke-width="3"/>
  ${wheel(tx0+tw*0.55,twr)}${wheel(tx0+tw*0.67,twr)}
  <text x="${tx0}" y="${Math.max(16,ty-10)}" fill="${COL[ts]}" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="600" font-size="15">${nar?`Trailer ${pct(tp)} of ${n(e.t)}`:`Trailer ${n(e.T)} lb · ${pct(tp)} of ${n(e.t)} rating`}</text>`;
  if(!e.fw){const gs=lvl(e.tw/e.tgLim);out+=`<circle cx="${hx}" cy="${hy}" r="4" fill="#cfd6db"/><text x="${hx}" y="${H-8}" text-anchor="middle" fill="${COL[gs]}" font-family="Barlow, Arial, sans-serif" font-size="13">Tongue ${n(e.tw)} / ${n(e.tgLim)}</text>`}
 }else{
  out+=`<text x="${W*0.97}" y="${gy-12}" text-anchor="end" fill="var(--dim)" font-family="Barlow, Arial, sans-serif" font-size="14">No trailer</text>`;
 }
 out+=`<g transform="rotate(${sq.toFixed(2)} ${tvx+tvw*0.5} ${gy-wr})">
  <defs><clipPath id="lc"><rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="6"/></clipPath></defs>
  <path d="${b.p}" fill="var(--steel)" stroke="var(--steelhi)" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="${b.g}" fill="var(--glass)"/>
  ${b.pil.map(p=>`<line x1="${tvx+tvw*p}" x2="${tvx+tvw*(p-0.01)}" y1="${tvy+tvh*0.08}" y2="${tvy+tvh*0.35}" stroke="var(--steel)" stroke-width="4"/>`).join('')}
  <rect x="${lx}" y="${ly+lh-fh}" width="${lw}" height="${fh}" fill="${COL[ps]}" opacity=".6" clip-path="url(#lc)"/>
  <line x1="${lx+6}" x2="${lx+lw-6}" y1="${ly+1.5}" y2="${ly+1.5}" stroke="var(--ink)" stroke-dasharray="5 4" opacity=".6"/>
 </g>${wheel(w1,wr)}${wheel(w2,wr)}
 <text x="${tvx}" y="${Math.max(16,tvy-12)}" fill="${COL[ps]}" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="600" font-size="15">${nar?`Payload ${n(e.used)}/${n(e.cap)}`:`Payload ${n(e.used)} of ${n(e.cap)} lb`}</text>`;
 s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=out;
 s.setAttribute('aria-label',`${title(r)}: ${VL[e.v]}. Payload ${n(e.used)} of ${n(e.cap)} lb${e.T?`, trailer ${pct(e.towPct)} of the ${n(e.t)} lb tow rating`:', no trailer'}.`);
}

// ===== Scale ticket =====
const row=(l,v,cls='')=>`<div class="row ${cls}"><span class="l">${l}</span><span class="dots"></span><span class="v">${v}</span></div>`;
function ticketHTML(e,stk){
 const r=e.r,c=e.c,P=S.P,th=num(P.thresh)/100;
 const tong=e.T?(num(P.twLb)>0?'Tongue (measured)':(e.fw?`Pin weight ${e.twPct}% × ${n(e.T)}`:`Tongue ${e.twPct}% × ${n(e.T)}`)):'Tongue';
 const capLab=stk&&stk.pay?'Payload on the door sticker':`Payload rating (${P.best?'best-case':'typical'} trim)`;
 return `<div class="tk-h"><div><div class="tk-veh">${title(r)}</div><div class="meta">${esc(c.e)} · ${c.d}${c.p?' · '+esc(c.p):''}${c.a?' · '+c.a+' axle':''}</div></div><span class="vd ${e.v}">${VL[e.v]}</span></div>
 ${row(`Occupants (${e.N})`,n(e.ow))}${row('Cargo in the vehicle',n(num(P.cargo)))}${row(tong,n(e.tw))}${row('Hitch &amp; WD bars',n(num(P.hitch)))}${num(P.acc)?row('Accessories',n(num(P.acc))):''}
 ${row('Payload used',n(e.used)+' lb','tot')}${row(capLab,n(e.cap)+' lb')}
 ${row('Left over',`<b class="${lvl(e.used/e.cap)}">${sg(e.margin)} lb</b>`)}
 ${e.T?row('Trailer ÷ tow rating',`${n(e.T)} ÷ ${n(e.t)} = <b class="${lvl(e.towPct,th)}">${pct(e.towPct)}</b>`):''}
 ${e.T&&!e.fw?row(`Hitch tongue limit${e.tgAssumed?` (${num(P.tgPct)}% of rating)`:''}`,`${n(e.tw)} vs <b class="${lvl(e.tw/e.tgLim)}">${n(e.tgLim)}</b>`):''}
 ${e.T&&e.gcw!=null?row('Combined weight',e.g?`${n(e.gcw)} vs <b class="${lvl(e.gcw/e.g)}">${n(e.g)}</b> GCWR`:`${n(e.gcw)} (GCWR not on file)`):''}
 <ul class="why" style="margin-top:8px">${e.reasons.length?e.reasons.map(x=>`<li class="s${x.s}">${esc(x.m)}</li>`).join(''):'<li>Inside every rating with your numbers</li>'}${(ta=>ta?`<li class="s1">${esc(ta.m)}</li>`:'')(e.T&&!e.fw?tongueAdvice(P):null)}</ul>
 ${stk&&stk.pay&&stk.t?'':unconfHTML(r,c)}`;
}
function renderTicket(){const el=$('#ticket');if(!CUR){el.innerHTML='<p class="dim">No vehicle matches your filters.</p>';return}
 el.innerHTML=ticketHTML(CUR)+`<p class="tk-note">Averages by trim. The stickers on the actual vehicle overrule them — check those in <a href="#lot">At the lot</a>.</p>`}

// ===== Result cards =====
const seatTxt=r=>(r.cap?`${r.seats[0]}–${r.seats[1]}`:(r.seats[0]===r.seats[1]?`${r.seats[1]}`:`${r.seats[0]}–${r.seats[1]}`))+(r.rows===2?' (6 with front bench)':'');
const cargoTxt=r=>r.cargo?r.cargo.map(x=>x==null?'—':x).join(' / '):'—';
const mpgTxt=(r,c)=>{const m=mpgOf(r,c);return m?`${m[0]} / ${m[1]}`:'not on file'};
const st=(l,v)=>`<div class="st"><span>${l}</span><b>${v}</b></div>`;
function meter(lab,val,max,guide){const p=max?val/max:0,cls=lvl(p,guide);
 return `<div><div class="ml"><span>${lab}</span><b>${n(val)} / ${n(max)}</b></div><div class="bar"><i class="${cls}" style="width:${(Math.min(p,1)*100).toFixed(1)}%"></i>${guide!=null?`<u style="left:${(guide*100).toFixed(0)}%"></u>`:''}${p>1?`<s>+${Math.round((p-1)*100)}%</s>`:''}</div></div>`}
function cardHTML(x){
 const r=x.r,e=x.best,c=e.c,k=key(r,e.i),on=CUR&&CUR.r===r&&CUR.i===e.i,pinned=S.pins.includes(k),pay=c.pay||r.pay;
 const tw=(r.tw||[]).length?` · also ${(r.tw||[]).map(t=>t[0]+' '+t[1]).join(', ')}`:'';
 const rg=rangeOf(r,c);
 return `<article class="card${on?' sel':''}">
 <div class="ch"><div><h3>${title(r)}</h3><div class="meta">${BODY[r.body]} · ${r.gen}${tw}</div></div><span class="vd ${e.v}">${VL[e.v]}</span></div>
 <div class="cfgline">${esc(c.e)} · ${c.d}${c.p?' · '+esc(c.p):''}${c.a?' · '+c.a+' axle':''}${x.all.length>1?` <span class="dim">(best of ${x.all.length} setups)</span>`:''}</div>
 <div class="cg"><div class="plac"><small>Occupants + cargo should never exceed</small><strong>${n(e.cap)} lb</strong><em>${S.P.best?'best-case trim':'typical trim'} · up to ${n(pay.m)}</em></div>
  <div class="meters">${meter('Payload used',e.used,e.cap,null)}${e.T?meter('Trailer vs tow rating',e.T,e.t,num(S.P.thresh)/100):''}${e.T&&!e.fw?meter('Tongue vs hitch limit',e.tw,e.tgLim,null):''}</div></div>
 <ul class="why">${e.reasons.slice(0,3).map(z=>`<li class="s${z.s}">${esc(z.m)}</li>`).join('')||'<li>Inside every rating with your numbers</li>'}</ul>
 <div class="cfl">Data: tow ${cfTag(c.c||r.conf.tow)} payload ${cfTag(r.conf.pay)} dimensions ${cfTag(r.conf.dims)}</div>${unconfHTML(r,c)}
 <div class="stats">${st('Tow rating',n(c.t))}${st('GCWR',c.g?n(c.g):'—')}${st('Curb (lb)',r.curb?`${n(r.curb[0])}–${n(r.curb[1])}`:'—')}${st('Seats',seatTxt(r))}${st('Captain’s chairs',r.cap?'Available':'No')}${st('3rd-row legroom',r.leg3?r.leg3+' in':'—')}${st('Cargo 3rd / 2nd / max',cargoTxt(r))}${st('Wheelbase',r.wb?r.wb+' in':'—')}${st('MPG city / hwy',mpgTxt(r,c))}${st('Tank',r.tank?r.tank+' gal'+(rg?` · ≈${n(rg)} mi towing`:''):'—')}</div>
 <div class="acts"><button data-act="sel" data-k="${k}"${on?' aria-pressed="true"':''}>${on?'On the rig':'Show on rig'}</button><button data-act="pin" data-k="${k}" aria-pressed="${pinned}">${pinned?'Pinned':'Compare'}</button></div>
 <details class="more" data-lz="links" data-id="${r.id}"><summary>Find listings</summary><div class="lz"></div></details>
 <details class="more" data-lz="specs" data-id="${r.id}"><summary>Every setup, notes &amp; sources</summary><div class="lz"></div></details>
 </article>`;
}
function specsHTML(r){
 const rows=r.cfg.map((c,i)=>{const e=ev(r,c,S.P);return `<tr><td>${esc(c.e)}${c.c?' '+cfTag(c.c):''}</td><td>${c.d}</td><td>${esc(c.p||'—')}</td><td class="n">${c.a||'—'}</td><td class="n">${n(c.t)}</td><td class="n">${c.g?n(c.g):'—'}</td><td class="n">${n(e.cap)}</td><td><span class="vd ${e.v}">${VL[e.v]}</span></td><td><button class="mini" data-act="sel" data-k="${key(r,i)}">Rig</button></td></tr>`}).join('');
 return `<div class="scroll"><table><thead><tr><th>Engine</th><th>Drive</th><th>Package</th><th class="n">Axle</th><th class="n">Tow</th><th class="n">GCWR</th><th class="n">Payload</th><th>Verdict</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
 ${r.note?`<p>${r.note}</p>`:''}
 ${ratingsHTML(r)}
 ${r.iss&&r.iss.length?`<h4>Known issues</h4><ul>${r.iss.map(([t,cf])=>`<li>${t} ${cfTag(cf)}</li>`).join('')}</ul>`:''}
 <h4>Confirming the axle ratio and package</h4><p>${AX[r.ax]||''}</p>
 <h4>Data confidence</h4><p>Tow ${cfTag(r.conf.tow)} · Payload ${cfTag(r.conf.pay)} · Dimensions ${cfTag(r.conf.dims)}</p>
 ${r.src&&r.src.length?`<h4>Sources</h4><ul class="src">${r.src.map(s=>SRC[s]?`<li><a href="${SRC[s][1]}">${SRC[s][0]}</a></li>`:'').join('')}</ul>`:'<p class="dim">No source checked yet for this one — treat every number as a starting point.</p>'}`;
}
// Every published rating found for the vehicle (02b_ratings.js), each scored against the rig.
// A row becomes a setup for ev(): its own tow, fifth-wheel/gooseneck, GCWR and tongue limit, and
// its printed max payload where there is one (the typical-trim figure never exceeds it). A tongue
// limit above 15% of the tow rating is the receiver's own rating, so the verdict caps it at 15%.
const rtCfg=(r,x)=>({e:x.e,d:x.d,p:x.pk,a:x.a,t:x.t,fw:x.fw||x.gn||0,g:x.g||null,tg:(x.tg||x.tgn)&&x.t?Math.min(x.tg||x.tgn,Math.round(x.t*0.15)):x.tg||x.tgn||0,c:x.c,
 pay:x.pm?{t:Math.min(r.pay.t,x.pm),m:x.pm}:null});
const ratingList=(r,yr,en)=>(RT[r.id]||[]).filter(x=>(!yr||(x.y[0]<=yr&&yr<=x.y[1]))&&(!en||x.e===en));
function ratingRows(r,L){
 if(!L.length)return '<tr><td colspan="10" class="dim">No published rating matches that year and engine.</td></tr>';
 return L.map(x=>{const c=rtCfg(r,x),fwT=S.P.type==='fw',has=fwT?(c.fw||c.t):c.t,e=has?ev(r,c,S.P):null,s=SRC[x.s];
  const yrs=x.y[0]===x.y[1]?x.y[0]:x.y[0]+'–'+x.y[1];
  const fw=x.fw&&x.gn&&x.fw!==x.gn?`${n(x.fw)} / ${n(x.gn)}`:(x.fw||x.gn)?n(x.fw||x.gn):'—';
  const tg=x.tg?n(x.tg)+(x.tgn&&x.tgn!==x.tg?` <span class="dim">(${n(x.tgn)} no WD)</span>`:''):x.tgn?`${n(x.tgn)} <span class="dim">no WD</span>`:'—';
  return `<tr><td>${yrs}</td><td><b>${esc(x.e)}</b> · ${esc(x.d)}${x.a?' · '+esc(x.a)+' axle':''}<br>${esc(x.cf)}${x.pk?' · '+esc(x.pk):''}${x.nt?`<br><small class="dim">${esc(x.nt)}</small>`:''}</td><td class="n">${x.t?n(x.t):'—'}</td><td class="n">${fw}</td><td class="n">${x.g?n(x.g):'—'}</td><td class="n">${x.gv?n(x.gv):'—'}</td><td class="n">${x.pm?n(x.pm):'—'}</td><td class="n">${tg}</td><td>${e?`<span class="vd ${e.v}">${VL[e.v]}</span>`:'—'}</td><td>${s?`<a href="${esc(s[1])}">${esc(s[0])}</a> `:''}${cfTag(x.c)}</td></tr>`}).join('');
}
function ratingsHTML(r){
 const L=RT[r.id];if(!L||!L.length)return '<p class="dim">No per-trim ratings on file for this one yet.</p>';
 const yrs=[];for(let y=r.y[0];y<=r.y[1];y++)if(L.some(x=>x.y[0]<=y&&y<=x.y[1]))yrs.push(y);
 const sel=(k,lab,o)=>`<label class="f">${lab} <select data-rf="${k}"><option value="">All</option>${o.map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>`;
 return `<h4>Every published rating <span class="dim">(${L.length})</span></h4>
 <p class="dim">One row per year range, engine, drive, cab and box, package and axle, from the source named. Tongue is the hitch limit with weight distribution. The verdict scores your rig against that row's own figures.</p>
 <div class="rt" data-id="${r.id}"><div class="rtf">${sel('y','Year',yrs)}${sel('e','Engine',[...new Set(L.map(x=>x.e))])}<span class="rtc dim" aria-live="polite">${L.length} of ${L.length}</span></div>
 <div class="scroll"><table><thead><tr><th>Years</th><th>Setup</th><th class="n">Tow</th><th class="n">5th wheel / gooseneck</th><th class="n">GCWR</th><th class="n">GVWR</th><th class="n">Max payload</th><th class="n">Tongue</th><th>Verdict</th><th>Source</th></tr></thead><tbody>${ratingRows(r,L)}</tbody></table></div></div>`;
}
const slugC=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const slugA=s=>s.toLowerCase().replace(/\bf-(\d{3})\b/,'f$1').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
function listingModels(r){
 const base=(r.lm||[[r.mk,r.md]]).concat(r.tw||[]);
 return base.map(([mk,md,note,q])=>{const o=SLUG[mk+'|'+md],ms=slugA(mk);return {mk,md,note,q:q||`${mk} ${md}`,ms,cars:o?o[0]:`${ms}-${slugC(md)}`,at:o?o[1]:`${ms}/${slugA(md)}`}});
}
function linksHTML(r){
 const L=S.L,F=S.F,a=Math.max(r.y[0],F.y0),b=Math.min(r.y[1],F.y1);
 const z=/^\d{5}$/.test(L.zip)?L.zip:'',rad=Math.max(10,num(L.rad)||150),pr=num(L.price),mi=num(L.miles),cl=/^[a-z]{2,24}$/.test(L.cl)?L.cl:'';
 const rows=listingModels(r).map(m=>{const q=encodeURIComponent(m.q),ls=[];
  if(m.cars)ls.push(['Cars.com',`https://www.cars.com/shopping/results/?stock_type=used&makes%5B%5D=${m.ms}&models%5B%5D=${m.cars}&year_min=${a}&year_max=${b}`+(z?`&zip=${z}&maximum_distance=${rad}`:'')+(pr?`&list_price_max=${pr}`:'')+(mi?`&mileage_max=${mi}`:'')]);
  if(m.at)ls.push(['Autotrader',`https://www.autotrader.com/cars-for-sale/used-cars/${m.at}?startYear=${a}&endYear=${b}`+(z?`&zip=${z}&searchRadius=${rad}`:'')+(pr?`&maxPrice=${pr}`:'')]);
  ls.push(['Facebook',`https://www.facebook.com/marketplace/search/?query=${q}&minYear=${a}&maxYear=${b}`+(pr?`&maxPrice=${pr}`:'')+(mi?`&maxMileage=${mi}`:'')+'&exact=false']);
  if(cl)ls.push(['Craigslist',`https://${cl}.craigslist.org/search/cta?query=${q}&min_auto_year=${a}&max_auto_year=${b}`+(pr?`&max_price=${pr}`:'')+(mi?`&max_auto_miles=${mi}`:'')+(z?`&postal=${z}&search_distance=${rad}`:'')]);
  ls.push(['eBay Motors',`https://www.ebay.com/sch/6001/i.html?_nkw=${q}`]);
  ls.push(['Google',`https://www.google.com/search?q=${encodeURIComponent(`used ${a}-${b} ${m.q} for sale${z?' near '+z:''}`)}`]);
  return `<div class="lrow"><b>${esc(m.mk+' '+m.md)}${m.note?` <span class="dim">(${esc(m.note)})</span>`:''}</b>${ls.map(([t,u])=>`<a href="${esc(u)}">${t}</a>`).join('')}</div>`}).join('');
 return `<p class="dim">${a}–${b}${z?` · within ${rad} mi of ${z}`:' · add your ZIP under Filters'}${pr?` · under $${n(pr)}`:''}${mi?` · under ${n(mi)} mi`:''}</p>${rows}
 ${r.kw?`<p class="tip">Put “${r.kw}” in a site’s keyword box — that’s what the top rating needs, and most listings never mention axle ratio.</p>`:''}<p class="dim">Sites change their link formats; if one opens empty, use its own filters or the Google link.</p>`;
}
