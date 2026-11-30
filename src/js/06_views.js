// RigScout · Views: rigs, compare, saved, and the At-the-lot VIN/listing/sticker checks.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== Rigs view =====
function renderRigs(){
 const list=evalAll();list.sort(SORTS[S.F.sort]||SORTS.fit);
 const [h,sub]=headline(list);$('#headline').textContent=h;$('#subline').textContent=sub;
 const g=S.sel&&getK(S.sel);
 if(g){CUR=Object.assign(ev(g.r,g.c,S.P),{i:g.i})}
 else{const top=[...list].sort(SORTS.fit)[0];CUR=top?top.best:null}
 drawRig();renderTicket();rigSummary();
 const ok=list.filter(x=>x.best.v!=='over'),over=list.filter(x=>x.best.v==='over');
 const fitN=list.filter(x=>x.best.v==='fit').length;
 $('#count').textContent=list.length?`${fitN} fit · ${ok.length-fitN} tight · ${over.length} over${list.length<DB.length?` · ${DB.length-list.length} hidden by filters`:''}`:'Loosen a filter to see vehicles.';
 let html=ok.map(cardHTML).join('');
 if(over.length){
  const shown=S.F.all?over:(ok.length?[]:[...over].sort(SORTS.fit).slice(0,5));
  if(shown.length)html+=`<p class="closest">${S.F.all?'Over a rating with your numbers':'Closest misses'}</p>`+shown.map(cardHTML).join('');
  html+=`<button class="ghost" data-act="all">${S.F.all?'Hide the ones that don’t fit':`Show all ${over.length} that don’t fit — and why`}</button>`;
 }
 $('#list').innerHTML=html||'<p class="empty">No vehicles match these filters.</p>';
}
function rigSummary(){const P=S.P,T=num(P.trailer);
 $('#rigsum').textContent=(T?`${P.tname||'Trailer'} ${n(T)} lb · ${num(P.twLb)>0?n(P.twLb)+' lb tongue':(P.type==='fw'?'20% pin':P.twPct+'% tongue')}`:'No trailer')+` · ${P.occ.length} people ${n(occW(P))} lb`}

// ===== Compare =====
function renderCompare(){
 const items=S.pins.map(getK).filter(Boolean);$('#pinN').textContent=items.length||'';
 const el=$('#cmp');
 if(!items.length){el.innerHTML='<p class="empty">Pin up to three setups with the Compare button on any vehicle.</p>';return}
 const es=items.map(({r,c,i})=>Object.assign(ev(r,c,S.P),{i}));
 const rows=[['Verdict',e=>`<span class="vd ${e.v}">${VL[e.v]}</span>`],['Setup',e=>`${esc(e.c.e)}<br>${e.c.d}${e.c.p?' · '+esc(e.c.p):''}`],['Tow rating',e=>n(e.t)+' lb'],['Trailer use',e=>e.T?pct(e.towPct):'—'],
  ['Payload typical / max',e=>{const p=e.c.pay||e.r.pay;return `${n(p.t)} / ${n(p.m)}`}],['Payload left',e=>`<b class="${lvl(e.used/e.cap)}">${sg(e.margin)} lb</b>`],['Tongue vs hitch limit',e=>e.T&&!e.fw?`${n(e.tw)} / ${n(e.tgLim)}`:'—'],['GCWR margin',e=>e.gm!=null?sg(e.gm)+' lb':'—'],
  ['Curb weight',e=>e.r.curb?`${n(e.r.curb[0])}–${n(e.r.curb[1])}`:'—'],['GVWR',e=>e.r.gvwr?n(e.r.gvwr):'—'],['Wheelbase',e=>e.r.wb?e.r.wb+' in':'—'],['Seats',e=>seatTxt(e.r)],['Captain’s chairs',e=>e.r.cap?'Available':'No'],
  ['3rd-row legroom',e=>e.r.leg3?e.r.leg3+' in':'—'],['Cargo 3rd / 2nd / max (cu ft)',e=>cargoTxt(e.r)],['MPG city / hwy',e=>mpgTxt(e.r,e.c)],['Tank / towing range',e=>e.r.tank?`${e.r.tank} gal${rangeOf(e.r,e.c)?` · ≈${n(rangeOf(e.r,e.c))} mi`:''}`:'—'],['Axle',e=>e.c.a||'—'],
  ['Confidence',e=>`Tow ${cfTag(e.c.c||e.r.conf.tow)} Payload ${cfTag(e.r.conf.pay)}`],['Known issues',e=>(e.r.iss||[]).map(z=>z[0]).join(' ')||'—']];
 el.innerHTML=`<div class="scroll"><table class="cmpt"><thead><tr><th></th>${es.map(e=>`<th>${title(e.r)}<br><button class="mini" data-act="unpin" data-k="${key(e.r,e.i)}">Remove</button></th>`).join('')}</tr></thead><tbody>${rows.map(([l,f])=>`<tr><th scope="row">${l}</th>${es.map(e=>`<td>${f(e)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ===== Saved =====
const stickerOv=st=>{const o={};if(!st)return o;['pay','t','g','gvwr','tg'].forEach(k=>{if(num(st[k])>0)o[k]=num(st[k])});return o};
function renderSaved(){
 $('#savedN').textContent=S.saved.length||'';const el=$('#savedList');
 if(!S.saved.length){el.innerHTML='<p class="empty">Nothing saved yet. In At the lot, read a VIN or listing, check its stickers, then save it.</p>';return}
 el.innerHTML=S.saved.map(s=>{const g=getK(s.k),ov=stickerOv(s.st),e=g?ev(g.r,g.c,S.P,ov):null,href=/^https:\/\//i.test(s.url||'')?s.url:null;
  return `<article class="card"><div class="ch"><div><h3>${esc(s.label||'Saved vehicle')}</h3><div class="meta">${[s.price?'$'+n(s.price):'',s.miles?n(s.miles)+' mi':'',s.vin?esc(s.vin):''].filter(Boolean).join(' · ')||'No price or miles entered'}</div></div>${e?`<span class="vd ${e.v}">${VL[e.v]}</span>`:''}</div>
  ${e?`<p class="meta">${esc(g.c.e)} · ${g.c.d}${g.c.p?' · '+esc(g.c.p):''} — ${e.reasons[0]?esc(e.reasons[0].m):'inside every rating'}${ov.pay?' (door-sticker payload)':''}</p>`:''}
  ${s.notes?`<p>${esc(s.notes)}</p>`:''}
  <div class="acts">${href?`<a class="btn" href="${esc(href)}">Open listing</a>`:''}<button data-act="lotload" data-id="${esc(s.id)}">Open in At the lot</button><button class="ghost" data-act="del" data-id="${esc(s.id)}">Delete</button></div></article>`}).join('');
}
// Text a spreadsheet would run as a formula (=, +, -, @, tab, CR) gets a leading apostrophe; plain numbers stay numbers.
const csvCell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s)&&!/^[+-]?\d+(\.\d+)?$/.test(s))s="'"+s;return `"${s.replace(/"/g,'""')}"`};
function csv(){const q=csvCell;
 const head=['Vehicle','Setup','Verdict','Price','Miles','VIN','Payload left (lb)','Trailer use','Link','Notes'];
 const rows=S.saved.map(s=>{const g=getK(s.k),e=g?ev(g.r,g.c,S.P,stickerOv(s.st)):null;return [s.label,g?`${g.c.e} ${g.c.d} ${g.c.p||''}`:'',e?VL[e.v]:'',s.price||'',s.miles||'',s.vin||'',e?Math.round(e.margin):'',e&&e.T?pct(e.towPct):'',s.url||'',s.notes||''].map(q).join(',')});
 return [head.map(q).join(','),...rows].join('\n')}

// ===== At the lot =====
const VT={A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9};
const VW=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2],YC='ABCDEFGHJKLMNPRSTVWXY123456789';
function vinCheck(v){let s=0;for(let i=0;i<17;i++){const ch=v[i],x=/\d/.test(ch)?+ch:VT[ch];if(x==null)return null;s+=x*VW[i]}const m=s%11;return m===10?'X':String(m)}
function vinYear(v){const i=YC.indexOf(v[9]);if(i<0)return null;return 1980+i+(i<21&&/[A-Z]/.test(v[6])?30:0)}
function decodeVin(raw){const v=String(raw).toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(v.length!==17)return {v,err:`${v.length} of 17 characters`};
 if(/[IOQ]/.test(v))return {v,err:'VINs never use I, O or Q — it’s probably a 1 or 0'};
 const cd=vinCheck(v);return {v,ok:cd===v[8],cd,w:WMI[v.slice(0,3)]||null,y:vinYear(v),plant:v[10],serial:v.slice(11)}}
const brandMatch=(r,b)=>(GROUP[b]||[b]).some(x=>makes(r).includes(x));
function stickerLinks(b,v){const L=[];
 if(b==='Ford'||b==='Lincoln')L.push(['Ford window sticker (recent builds)',`https://www.windowsticker.forddirect.com/windowsticker.pdf?vin=${v}`]);
 if(b==='Jeep'||b==='Stellantis')L.push(['Jeep window sticker (2013+)',`https://www.jeep.com/hostd/windowsticker/getWindowStickerPdf.do?vin=${v}`]);
 if(['Stellantis','Chrysler','Dodge','Ram'].includes(b))L.push(['Stellantis window sticker (2013+)',`https://www.chrysler.com/hostd/windowsticker/getWindowStickerPdf.do?vin=${v}`]);
 if(b==='Kia')L.push(['Kia window sticker (2012+)',`https://www.kia.com/us/services/en/windowsticker/load/${v}`]);
 if(b==='Hyundai')L.push(['Hyundai window sticker (2014+)',`https://www.hyundaiusa.com/var/hyundai/services/inventory/monroney.pdf?model=Palisade&vin=${v}`]);
 return L}
function renderVin(){const raw=$('#vin').value,out=$('#vinOut');if(!raw.trim()){out.innerHTML='';return}
 const d=decodeVin(raw);if(d.err){out.innerHTML=`<p class="warn">${esc(d.err)}</p>`;return}
 const b=d.w?d.w[0]:null,type=d.w?{mpv:'SUV / multipurpose',truck:'truck',bus:'passenger van',inc:'chassis / incomplete',car:'car'}[d.w[1]]:'';
 const cands=DB.filter(r=>d.y>=r.y[0]&&d.y<=r.y[1]&&(!d.w||(brandMatch(r,b)&&(TYPES[d.w[1]]||[]).includes(r.body))));
 const sl=b?stickerLinks(b,d.v):[];
 out.innerHTML=`<div class="vinbox">${row('Check digit',`<b class="${d.ok?'ok':'bad'}">${d.ok?'Valid':'Fails — expected '+d.cd}</b>`)}${row('Maker',b?esc(b)+' · '+type:'Not in this tool’s maker list')}${row('Model year',d.y||'?')}${row('Plant · serial',esc(d.plant+' · '+d.serial))}</div>
 ${d.ok?'':'<p class="dim">A failed check digit almost always means a typo (it’s enforced on North American VINs).</p>'}
 <div class="lrow"><a href="https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${d.v}?format=json">NHTSA full decode</a><a href="https://www.nhtsa.gov/recalls?vin=${d.v}">Open recalls (NHTSA)</a>${sl.map(([t,u])=>`<a href="${u}">${t}</a>`).join('')}<a href="https://www.nicb.org/vincheck">NICB theft/salvage check</a></div>
 <p class="dim">The window sticker is the easiest proof of axle ratio and tow package. Copy the NHTSA decode text into the box below and the tool reads engine and drive from it.</p>
 ${cands.length?`<p>Matches in this tool:</p><div class="lrow">${cands.map(r=>`<button class="mini" data-act="lotrec" data-id="${r.id}">${title(r)}</button>`).join('')}</div>`:'<p class="dim">No vehicle in this tool matches that maker and year.</p>'}
 ${b&&BRAND_AX[b]?`<p class="tip">${AX[BRAND_AX[b]]}</p>`:''}`;
}
// One NHTSA vPIC result (pasted JSON or a live lookup) -> the facts the matcher reads.
function fromNhtsa(R,vin){const o={src:'NHTSA decode'};o.year=+R.ModelYear||null;o.h=`${R.Make} ${R.Model} ${R.Series||''} ${R.Trim||''}`;o.disp=+R.DisplacementL||null;
 o.drive=/4WD|4x4|AWD|All/i.test(R.DriveType||'')?'4x4':(R.DriveType?'4x2':null);o.fuel=/diesel/i.test(R.FuelTypePrimary||'')?'diesel':(/hybrid/i.test((R.ElectrificationLevel||'')+(R.OtherEngineInfo||''))?'hybrid':null);
 const v=String(vin||'').trim().toUpperCase();o.vin=/^[A-HJ-NPR-Z0-9]{17}$/.test(v)?v:null;return o}
function parseText(t){const o={};
 const i=t.indexOf('{'),j=t.lastIndexOf('}');
 if(i>=0&&j>i){try{const js=JSON.parse(t.slice(i,j+1)),R=js.Results&&js.Results[0];if(R&&R.Make)return fromNhtsa(R,String(js.SearchCriteria||'').replace(/^VIN:?/i,''))}catch(e){}}
 o.src='listing text';o.h=t;
 const ym=t.match(/\b(19[89]\d|20[0-3]\d)\b/);o.year=ym?+ym[1]:null;
 const dm=t.match(/\b([1-8]\.\d)\s?-?\s?(l|liter|litre)?\b/i);o.disp=dm?+dm[1]:null;
 o.drive=/\b(4x4|4wd|awd|four[- ]wheel|all[- ]wheel)\b/i.test(t)?'4x4':(/\b(4x2|2wd|rwd|fwd|rear[- ]wheel|front[- ]wheel|two[- ]wheel)\b/i.test(t)?'4x2':null);
 o.fuel=/diesel|duramax|power ?stroke|cummins|ecodiesel/i.test(t)?'diesel':(/hybrid|powerboost|i-?force max/i.test(t)?'hybrid':null);
 const am=t.match(/\b(3\.08|3\.15|3\.21|3\.23|3\.31|3\.42|3\.55|3\.73|3\.92|4\.10|4\.30)\b/);o.axle=am?am[1]:null;
 o.pkg=/max(imum)?\s*trailer(ing)?|heavy[- ]duty trailer tow|hd trailer tow|max tow|tow n go|\bnht\b/i.test(t)?'max':(/trailer tow|tow(ing)? (package|pkg)|tow hitch/i.test(t)?'basic':null);
 o.hdpp=/heavy[- ]duty payload|\bhdpp\b/i.test(t);
 const mi=t.match(/([\d][\d,.]{0,7})\s*(k)?\s*(mi|miles)\b/i);if(mi){let m=parseFloat(mi[1].replace(/,/g,''));if(mi[2])m*=1000;if(m>=500)o.miles=Math.round(m)}
 const pr=t.match(/\$\s?([\d,]{4,8})/);o.price=pr?+pr[1].replace(/,/g,''):null;
 const vn=t.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/);o.vin=vn?vn[0]:null;
 return o}
function matchRecs(o){const h=norm(o.h);let c=DB.filter(r=>(r.mm||[]).some(t=>h.includes(t))&&!(r.mx||[]).some(t=>h.includes(t)));
 if(o.year){const cy=c.filter(r=>o.year>=r.y[0]&&o.year<=r.y[1]);if(cy.length)c=cy}return c}
function matchCfg(r,o){let best=0,bs=-1e9;
 r.cfg.forEach((c,i)=>{let s=0;const cd=/4x4|AWD/.test(c.d)?'4x4':'4x2',both=c.d.includes('/');
  if(o.drive)s+=(both||cd===o.drive)?2:-2;
  if(o.disp)s+=[].concat(c.disp).some(d=>Math.abs(d-o.disp)<0.06)?3:-1;
  if(o.fuel)s+=((c.f||r.f)===o.fuel)?1:-1;
  const isMax=/Max|Heavy-Duty Trailer|Tow N Go/i.test(c.p||''),isStd=/Standard/i.test(c.p||'');
  if(o.pkg==='max')s+=isMax?2:(isStd?-2:0);
  if(o.axle&&c.a)s+=c.a.split('/').includes(o.axle)?2:-1;
  if(o.hdpp)s+=/Payload/i.test(c.p||'')?2:0;
  if(s>bs||(s===bs&&!o.pkg&&c.t<r.cfg[best].t)){bs=s;best=i}});
 return best}
function setLot(k,meta){const prev=getK(S.lot.k),next=getK(k);
 if(!prev||!next||prev.r!==next.r){S.lot.st={};['stPay','stTow','stG','stGv','stTg'].forEach(id=>{$('#'+id).value=''});if(meta)S.lot.meta={}}
 S.lot.k=k;if(meta)S.lot.meta=Object.assign({},S.lot.meta,meta);save();fillLotSelects();renderLot();
 const m=S.lot.meta||{};$('#svPrice').value=m.price||'';$('#svMiles').value=m.miles||''}
function fillLotSelects(){const g=getK(S.lot.k)||getK(key(DB[0],0));
 $('#lotRec').innerHTML=DB.map(r=>`<option value="${r.id}"${r===g.r?' selected':''}>${title(r)}</option>`).join('');
 $('#lotCfg').innerHTML=g.r.cfg.map((c,i)=>`<option value="${i}"${i===g.i?' selected':''}>${esc(c.e)} · ${c.d}${c.p?' · '+esc(c.p):''} · ${n(c.t)} lb</option>`).join('')}
function renderLot(){const g=getK(S.lot.k)||getK(key(DB[0],0)),st=S.lot.st||{};
 const ph={stPay:(g.c.pay||g.r.pay).t,stTow:g.c.t,stG:g.c.g||'',stGv:g.r.gvwr||'',stTg:g.c.tg||''};
 for(const id in ph){$('#'+id).placeholder=ph[id]?'average '+n(ph[id]):'not on file'}
 const ov=stickerOv(st),e=ev(g.r,g.c,S.P,ov);
 $('#stOut').innerHTML=`<div class="panel" style="margin:12px 0 0;background:var(--bg2)">${ticketHTML(e,ov)}</div>${ov.pay?'':'<p class="dim">Enter the placard payload to replace the trim average.</p>'}`}
function stickVals(){return {pay:num($('#stPay').value),t:num($('#stTow').value),g:num($('#stG').value),gvwr:num($('#stGv').value),tg:num($('#stTg').value)}}
function runParse(){const t=$('#paste').value.trim(),out=$('#parseOut');if(!t){out.innerHTML='';return}
 applyParsed(parseText(t),out)}
// Match parsed facts to a vehicle and setup, load it into the sticker check, and say what was read.
function applyParsed(o,out){const c=matchRecs(o);
 const facts=[o.year&&`year ${o.year}`,o.disp&&`${o.disp}L`,o.drive,o.fuel,o.axle&&`${o.axle} axle`,o.pkg==='max'?'top tow package mentioned':o.pkg==='basic'?'basic tow package mentioned':'no tow package mentioned',o.miles&&`${n(o.miles)} mi`,o.price&&`$${n(o.price)}`,o.vin&&`VIN ${o.vin}`].filter(Boolean);
 if(!c.length){out.innerHTML=`<p class="warn">Couldn’t match a vehicle in this tool. Read: ${esc(facts.join(', '))}.</p>`;return false}
 const r=c[0],i=matchCfg(r,o);
 if(o.vin){$('#vin').value=o.vin;renderVin()}
 S.lot.k=null;setLot(key(r,i),{year:o.year,miles:o.miles,price:o.price,vin:o.vin});
 out.innerHTML=`<p>From the ${o.src}: <b>${title(r)}</b> — ${esc(r.cfg[i].e)}, ${r.cfg[i].d}${r.cfg[i].p?', '+esc(r.cfg[i].p):''}.</p><p class="meta">Read: ${esc(facts.join(', '))}.${o.pkg?'':' With no package mentioned, the lower rating is assumed.'}${c.length>1?` Also possible: ${c.slice(1).map(x=>esc(title(x))).join('; ')}.`:''}</p>`;return true}
