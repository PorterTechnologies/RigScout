// RigScout · Optional host capabilities, form wiring, routing and start-up.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== Optional capabilities: sync (db) and Claude listing reader (sample) =====
let ref=null,unsub=null,pushing=false,again=false,pushT=null,syncT=null,sampleFn=null,inited=false;
const setSync=m=>{const el=$('#syncMsg');if(el)el.textContent=m};
function queuePush(){if(!ref||!S.sync||!unsub)return;clearTimeout(pushT);pushT=setTimeout(doPush,1200)}
async function doPush(){if(pushing){again=true;return}pushing=true;
 try{await ref.set({v:1,ts:S.ts,P:S.P,saved:S.saved,pins:S.pins});setSync('Synced across your devices.')}catch(e){setSync('Sync write failed ('+((e&&e.code)||'error')+'); everything is still saved on this device.')}
 pushing=false;if(again){again=false;doPush()}}
function mergeSaved(a,b){const m=new Map();[...a,...b].forEach(x=>{const o=m.get(x.id);if(!o||(x.ts||0)>(o.ts||0))m.set(x.id,x)});return [...m.values()].sort((x,y)=>(y.ts||0)-(x.ts||0))}
function startSync(){if(!ref||unsub)return;setSync('Connecting…');
 syncT=setTimeout(()=>setSync('Can’t reach sync yet — still saving on this device.'),10000);
 unsub=ref.onSnapshot(snap=>{
  if(!snap.metadata.fromCache)clearTimeout(syncT);
  const d=snap.exists?snap.data():null;
  if(d&&(d.ts||0)>(S.ts||0)){
   if(d.P)S.P=merge(clone(DEF.P),d.P);
   S.saved=inited?(Array.isArray(d.saved)?d.saved:S.saved):mergeSaved(S.saved,Array.isArray(d.saved)?d.saved:[]);
   if(Array.isArray(d.pins))S.pins=d.pins.slice(0,3);
   S.ts=d.ts;try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}fillRig();renderAll();
  }else if(!inited&&!snap.metadata.fromCache&&(!d||(d.ts||0)<(S.ts||0))){setTimeout(()=>{save()},0)}
  if(!snap.metadata.fromCache){inited=true;setSync('Synced across your devices.')}
 },err=>{clearTimeout(syncT);unsub=null;setSync('Sync stopped ('+((err&&err.code)||'error')+') — still saving on this device.')});
}
async function initCaps(){const CL=window.claude;if(!CL||typeof CL.use!=='function')return;
 try{sampleFn=await CL.use('sample');if(sampleFn)$('#aiBtn').hidden=false}catch(e){}
 try{const db=await CL.use('db'),user=await CL.use('user'),id=user?await user.id():null;
  if(db&&id){ref=db.doc('data/users/'+id+'/rigscout');$('#syncBox').hidden=false;$('#syncNote').hidden=false;$('#syncOn').checked=!!S.sync;if(S.sync)startSync()}}catch(e){}
}
async function aiParse(){const t=$('#paste').value.trim(),note=$('#aiNote'),btn=$('#aiBtn');if(!t||!sampleFn)return;
 btn.disabled=true;note.textContent='Thinking…';
 const cat=DB.map(r=>({id:r.id,name:title(r)+((r.tw||[]).length?' (also '+r.tw.map(x=>x[0]+' '+x[1]).join(', ')+')':''),cfg:r.cfg.map((c,i)=>`${i}: ${c.e}, ${c.d}${c.p?', '+c.p:''}${c.a?', '+c.a+' axle':''}, ${c.t} lb`)}));
 const prompt=`You match a used-vehicle listing to a towing-spec catalog.\nReply with only JSON: {"id":string|null,"cfg":number|null,"year":number|null,"miles":number|null,"price":number|null,"towPackage":"yes"|"no"|"unknown","evidence":string,"confidence":"high"|"medium"|"low"}\nRules: id must be a catalog id whose years include the vehicle's model year; cfg is the index of the matching setup (engine and drive). If the listing doesn't say which tow package or axle it has, choose the matching setup with the LOWEST tow rating and set towPackage "unknown". evidence: the listing words that decided it, under 20 words. Never invent miles or price.\nCATALOG:\n${JSON.stringify(cat)}\nLISTING:\n${t.slice(0,6000)}`;
 try{const j=await sampleFn.json(prompt,{modelTier:'quick'}),r=j&&byId[String(j.id)];
  if(!r){note.textContent='Claude couldn’t match this to a vehicle in the tool.';return}
  const ci=Number.isInteger(j.cfg)&&r.cfg[j.cfg]?j.cfg:matchCfg(r,{});
  const pos=v=>Number.isFinite(+v)&&+v>0?Math.round(+v):null;
  S.lot.k=null;setLot(key(r,ci),{year:pos(j.year),miles:pos(j.miles),price:pos(j.price)});
  note.textContent=`Claude: ${title(r)} — ${r.cfg[ci].e}, ${r.cfg[ci].d}${r.cfg[ci].p?', '+r.cfg[ci].p:''}. Tow package: ${String(j.towPackage||'unknown')}. Confidence: ${String(j.confidence||'?')}.${j.evidence?' Evidence: “'+String(j.evidence).slice(0,160)+'”':''}`;
 }catch(e){const c=e&&e.code;note.textContent=({not_granted:'Claude access wasn’t allowed for this page.',sampling_disabled:'Claude isn’t available on this account.',rate_limited:'Claude is busy — try again in a bit.',invalid_json:'Claude’s answer didn’t parse — try once more.'})[c]||'Couldn’t read it with Claude right now.';if(c==='not_granted'||c==='sampling_disabled')btn.hidden=true}
 finally{btn.disabled=false}}

// ===== Rig form =====
function occRows(){$('#occList').innerHTML=S.P.occ.map((o,i)=>`<div class="occ"><input aria-label="Name" data-o="n" data-i="${i}" value="${esc(o.n)}" maxlength="20"><input aria-label="Weight (lb)" type="number" inputmode="numeric" min="0" data-o="w" data-i="${i}" value="${num(o.w)}"><label class="tg"><input type="checkbox" data-o="kid" data-i="${i}"${o.kid?' checked':''}> Under 13</label><button type="button" class="ghost mini" data-o="del" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}
function fillRig(){const P=S.P;$('#tname').value=P.tname;$('#trailer').value=num(P.trailer);$('#ttype').value=P.type;$('#tlen').value=num(P.tlen)||'';$('#twPct').value=P.twPct;$('#twLb').value=num(P.twLb)||'';$('#cargo').value=num(P.cargo);$('#hitch').value=num(P.hitch);$('#acc').value=num(P.acc);$('#thresh').value=P.thresh;$('#tgPct').value=P.tgPct;$('#best').checked=!!P.best;outs();occRows();fillTrailer()}
function outs(){const P=S.P,ta=tongueAdvice(P);$('#twOut').textContent=P.type==='fw'?'(fifth-wheel pin uses 20%)':`${P.twPct}% of trailer`;$('#twWarn').textContent=ta?ta.m:'';$('#thOut').textContent=`${P.thresh}% of rating`;$('#tgOut').textContent=`${P.tgPct}% of tow rating`}
function readRig(){const P=S.P;P.tname=$('#tname').value.slice(0,40);P.trailer=Math.max(0,num($('#trailer').value));P.type=$('#ttype').value;P.tlen=num($('#tlen').value);P.twPct=num($('#twPct').value);P.twLb=num($('#twLb').value);P.cargo=num($('#cargo').value);P.hitch=num($('#hitch').value);P.acc=num($('#acc').value);P.thresh=num($('#thresh').value);P.tgPct=num($('#tgPct').value);P.best=$('#best').checked?1:0;outs()}
// ===== Filters form =====
const BCH=[['','All'],['suv','3-row SUVs'],['hdsuv','HD SUVs'],['van','Vans'],['truck','Pickups'],['hdtruck','HD pickups'],['xover','Crossovers'],['minivan','Minivans']];
function fillFilters(){const F=S.F,L=S.L;
 $('#bodyChips').innerHTML=BCH.map(([k,l])=>`<button class="chip" data-b="${k}" aria-pressed="${k?F.bodies.includes(k):!F.bodies.length}">${l}</button>`).join('');
 const ys=[];for(let y=2000;y<=2026;y++)ys.push(y);
 $('#y0').innerHTML=ys.map(y=>`<option${y===F.y0?' selected':''}>${y}</option>`).join('');$('#y1').innerHTML=ys.map(y=>`<option${y===F.y1?' selected':''}>${y}</option>`).join('');
 $('#fmk').innerHTML='<option value="">Any make</option>'+makeList().map(m=>`<option${m===F.mk?' selected':''}>${esc(m)}</option>`).join('');
 $('#fmd').innerHTML='<option value="">Any model</option>'+modelList(F).map(([v,l])=>`<option value="${esc(v)}"${v===F.md?' selected':''}>${esc(l)}</option>`).join('');
 $('#q').value=F.q;$('#ftowAuto').checked=!!F.towAuto;$('#ftow').disabled=!!F.towAuto;$('#ftow').value=minTow()||'';$('#fmpg').value=F.mpg||'';$('#fleg').value=F.leg3||'';$('#fcargo').value=F.cargo3||'';$('#fcap').checked=!!F.cap;$('#fawd').checked=!!F.awd;
 ['gas','diesel','hybrid'].forEach(f=>$('#f'+f).checked=!!F.fuel[f]);$('#sort').value=F.sort;
 $('#zip').value=L.zip;$('#rad').value=L.rad;$('#lprice').value=L.price||'';$('#lmiles').value=L.miles||'';$('#cl').value=L.cl}
function readFilters(){const F=S.F,L=S.L;F.y0=+$('#y0').value;F.y1=+$('#y1').value;if(F.y0>F.y1)[F.y0,F.y1]=[F.y1,F.y0];F.q=$('#q').value.slice(0,60);F.mk=$('#fmk').value;F.md=$('#fmd').value;if(F.md&&!modelList(F).some(([m])=>m===F.md))F.md='';F.towAuto=$('#ftowAuto').checked?1:0;if(!F.towAuto)F.tow=num($('#ftow').value);F.mpg=num($('#fmpg').value);F.leg3=num($('#fleg').value);F.cargo3=num($('#fcargo').value);F.cap=$('#fcap').checked?1:0;F.awd=$('#fawd').checked?1:0;
 ['gas','diesel','hybrid'].forEach(f=>F.fuel[f]=$('#f'+f).checked?1:0);F.sort=$('#sort').value;
 L.zip=$('#zip').value.replace(/\D/g,'').slice(0,5);L.rad=num($('#rad').value)||150;L.price=num($('#lprice').value);L.miles=num($('#lmiles').value);L.cl=$('#cl').value.toLowerCase().replace(/[^a-z]/g,'').slice(0,24)}

// ===== Render scheduling, routing, events =====
let rq=0;const raf=window.requestAnimationFrame||(f=>setTimeout(f,16));
function renderAll(){renderRigs();renderCompare();renderSaved();renderLot();renderTrailer();if(!$('#v-start').hidden)renderStart()}
function schedule(){if(rq)return;rq=1;raf(()=>{rq=0;renderAll()})}
// With no hash, a visitor who hasn't answered the start page yet lands on it.
function route(){const v=location.hash.slice(1)||(S.done?'rigs':'start'),ok=['start','rigs','lot','compare','saved'].includes(v)?v:'rigs';
 $$('.view').forEach(s=>s.hidden=s.id!=='v-'+ok);$$('#tabs a').forEach(a=>a.setAttribute('aria-current',a.dataset.v===ok?'page':'false'));if(ok==='rigs')drawRig();if(ok==='start')fillStart()}
function pin(k){const i=S.pins.indexOf(k);if(i>=0)S.pins.splice(i,1);else{S.pins.push(k);if(S.pins.length>3)S.pins.shift()}save();schedule()}
document.addEventListener('click',ev_=>{const b=ev_.target.closest('[data-act],[data-b],[data-w],[data-o="del"]');if(!b)return;
 if(b.dataset.b!==undefined){const k=b.dataset.b,F=S.F;if(!k)F.bodies=[];else{const i=F.bodies.indexOf(k);i>=0?F.bodies.splice(i,1):F.bodies.push(k)}if(F.md&&!modelList(F).some(([m])=>m===F.md))F.md='';save();fillFilters();schedule();return}
 if(b.dataset.w!==undefined){S.P.trailer=num(b.dataset.w);$('#trailer').value=S.P.trailer;save();schedule();return}
 if(b.dataset.o==='del'){S.P.occ.splice(+b.dataset.i,1);occRows();save();schedule();return}
 const a=b.dataset.act,k=b.dataset.k;
 if(a==='sel'){S.sel=k;save(false);schedule();if(matchMedia('(max-width:999px)').matches)$('#fig').scrollIntoView({behavior:'smooth',block:'start'})}
 else if(a==='pin'||a==='unpin')pin(k);
 else if(a==='all'){S.F.all=S.F.all?0:1;save(false);schedule()}
 else if(a==='vin2trailer'){$('#tvin').value=decodeVin($('#vin').value).v;$('#rigedit').open=true;location.hash='#rigs';lookTrailer();setTimeout(()=>$('#tvin').scrollIntoView({block:'center'}),60)}
 else if(a==='tclass'){const g=S.P.tdec&&S.P.tdec.gv;if(g&&g.hi){S.P.trailer=g.hi;fillRig();save();schedule()}}
 else if(a==='tlabel'){const g=num((S.P.tl||{}).g);if(g){S.P.trailer=g;fillRig();save();schedule()}}
 else if(a==='tcat')pickTrailer(b.dataset.id,true);
 else if(a==='lotrec'){const r=byId[b.dataset.id];if(r)setLot(key(r,matchCfg(r,{})))}
 else if(a==='lotload'){const s=S.saved.find(x=>x.id===b.dataset.id);if(s){const st=s.st&&typeof s.st==='object'?s.st:{};S.lot.k=s.k;S.lot.st=Object.assign({},st);S.lot.meta={vin:s.vin,price:s.price,miles:s.miles};$('#stPay').value=st.pay||'';$('#stTow').value=st.t||'';$('#stG').value=st.g||'';$('#stGv').value=st.gvwr||'';$('#stTg').value=st.tg||'';$('#vin').value=s.vin||'';$('#vinNet').innerHTML='';$('#svUrl').value=s.url||'';$('#svNotes').value=s.notes||'';save();fillLotSelects();renderVin();renderLot();location.hash='#lot'}}
 else if(a==='del'){if(b.dataset.armed){S.saved=S.saved.filter(x=>x.id!==b.dataset.id);save();renderSaved()}else{b.dataset.armed='1';b.textContent='Tap again to delete';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Delete'}},3000)}}
});
$('#list').addEventListener('toggle',e=>{const d=e.target;if(!d.open||!d.dataset||!d.dataset.lz)return;const r=byId[d.dataset.id];if(r)$('.lz',d).innerHTML=d.dataset.lz==='links'?linksHTML(r):specsHTML(r)},true);
$('#list').addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.rf)return;const box=t.closest('.rt'),r=box&&byId[box.dataset.id];if(!r)return;
 const L=ratingList(r,+$('[data-rf="y"]',box).value||0,$('[data-rf="e"]',box).value);$('tbody',box).innerHTML=ratingRows(r,L);$('.rtc',box).textContent=`${L.length} of ${(RT[r.id]||[]).length}`});
$('#rigedit').addEventListener('input',e=>{const t=e.target;if(t.closest('[data-own]'))return;
 if(t.dataset.o){const o=S.P.occ[+t.dataset.i];if(!o)return;if(t.dataset.o==='n')o.n=t.value.slice(0,20);else if(t.dataset.o==='w')o.w=num(t.value);else if(t.dataset.o==='kid')o.kid=t.checked?1:0}
 else readRig();save();schedule()});
$('#addOcc').addEventListener('click',()=>{S.P.occ.push({n:'Person',w:150,kid:0});occRows();save();schedule()});
$('#rigReset').addEventListener('click',()=>{S.P=clone(DEF.P);fillRig();save();schedule()});
$('#fpanel').addEventListener('input',e=>{readFilters();if(['fmk','fmd','ftowAuto'].includes(e.target.id))fillFilters();save();schedule()});
$('#sort').addEventListener('change',()=>{readFilters();save();schedule()});
$('#fBtn').addEventListener('click',()=>{const p=$('#fpanel');p.hidden=!p.hidden;$('#fBtn').setAttribute('aria-expanded',String(!p.hidden))});
$('#fReset').addEventListener('click',()=>{S.F=clone(DEF.F);S.L=clone(DEF.L);fillFilters();save();schedule()});
$('#vin').addEventListener('input',()=>{renderVin();$('#vinNet').innerHTML=''});
$('#vinLook').addEventListener('click',lookVehicle);
$('#tvinBtn').addEventListener('click',lookTrailer);
const onEnter=f=>e=>{if(e.key==='Enter'){e.preventDefault();f()}};
$('#vin').addEventListener('keydown',onEnter(lookVehicle));
$('#tvin').addEventListener('keydown',onEnter(lookTrailer));
$('#tpick').addEventListener('change',e=>pickTrailer(e.target.value));
$('#tlab').addEventListener('input',()=>{readLabels();save();renderTrailer()});
$('#parseBtn').addEventListener('click',runParse);
$('#aiBtn').addEventListener('click',aiParse);
$('#lotRec').addEventListener('change',e=>{const r=byId[e.target.value];if(r)setLot(key(r,matchCfg(r,{})))});
$('#lotCfg').addEventListener('change',e=>{const g=getK(S.lot.k)||getK(key(DB[0],0));setLot(key(g.r,+e.target.value))});
['stPay','stTow','stG','stGv','stTg'].forEach(id=>$('#'+id).addEventListener('input',()=>{S.lot.st=stickVals();save(false);renderLot()}));
$('#svBtn').addEventListener('click',()=>{const g=getK(S.lot.k)||getK(key(DB[0],0)),m=S.lot.meta||{},url=$('#svUrl').value.trim(),v=decodeVin($('#vin').value);
 const item={id:'s'+Date.now().toString(36),ts:Date.now(),k:key(g.r,g.i),label:`${m.year||''} ${g.r.mk} ${g.r.md}`.trim(),vin:v.err?null:v.v,price:num($('#svPrice').value)||null,miles:num($('#svMiles').value)||null,url:/^https:\/\//i.test(url)?url:'',notes:$('#svNotes').value.slice(0,300),st:stickVals()};
 S.saved.unshift(item);save();renderSaved();$('#svMsg').textContent=url&&!item.url?'Saved — the link was left off because it doesn’t start with https://.':'Saved to your list.'});
$('#csvBtn').addEventListener('click',async()=>{const t=csv();try{await navigator.clipboard.writeText(t);$('#csvMsg').textContent='Copied — paste into a spreadsheet.'}catch(e){$('#csvMsg').textContent='Copy was blocked here; select the text below.';$('#savedList').insertAdjacentHTML('afterbegin',`<textarea readonly>${esc(t)}</textarea>`)}});
$('#syncOn').addEventListener('change',e=>{S.sync=e.target.checked?1:0;save(false);if(S.sync)startSync();else{if(unsub){unsub();unsub=null}inited=false;setSync('Sync off — saving on this device only.')}});
// ===== Start page =====
function startChanged(){save();fillRig();fillFilters();renderStart();schedule()}
$('#v-start').addEventListener('click',e=>{const b=e.target.closest('[data-tow],[data-sz],[data-vt]');if(!b||b.disabled)return;
 if(b.dataset.tow!==undefined)setTow(b.dataset.tow);
 else if(b.dataset.sz!==undefined)setTow(startState().tow,b.dataset.sz);
 else toggleType(b.dataset.vt);
 startChanged();if(b.dataset.vt===undefined)fillStart()});
$('#v-start').addEventListener('input',e=>{const t=e.target,id=t.id,P=S.P,F=S.F,L=S.L;
 if(id==='sW')P.trailer=Math.max(0,num(t.value));
 else if(id==='sLen')P.tlen=Math.max(0,num(t.value));
 else if(id==='sAd'||id==='sKd'){if(t.value==='')return;setRiders($('#sAd').value,$('#sKd').value)}
 else if(id==='sMk'){F.mk=t.value;if(F.md&&!modelList(F).some(([m])=>m===F.md))F.md=''}
 else if(id==='sMd')F.md=t.value;
 else if(id==='sY0'||id==='sY1'){F.y0=+$('#sY0').value;F.y1=+$('#sY1').value;if(F.y0>F.y1)[F.y0,F.y1]=[F.y1,F.y0]}
 else if(id==='sCap')F.cap=t.checked?1:0;
 else if(id==='sAwd')F.awd=t.checked?1:0;
 else if(/^s(gas|diesel|hybrid)$/.test(id))F.fuel[id.slice(1)]=t.checked?1:0;
 else if(id==='sMpg')F.mpg=num(t.value);
 else if(id==='sTow')F.tow=num(t.value);
 else if(id==='sTowAuto'){F.towAuto=t.checked?1:0;if(!F.towAuto){F.tow=minTowFor(P.trailer);$('#sTow').value=F.tow||''}}
 else if(id==='sPrice')L.price=num(t.value);
 else if(id==='sZip')L.zip=t.value.replace(/\D/g,'').slice(0,5);
 else if(id==='sSort')F.sort=t.value;
 else return;
 startChanged()});
const startDone=()=>{S.done=1;save();location.hash='#rigs';window.scrollTo(0,0)};
$('#sGo').addEventListener('click',startDone);
$('#sSkip').addEventListener('click',startDone);
window.addEventListener('hashchange',route);
try{new ResizeObserver(()=>drawRig()).observe($('#fig'))}catch(e){window.addEventListener('resize',drawRig)}
if(matchMedia('(min-width:1000px)').matches)$('#rigedit').open=true;
// A first visit starts from a neutral two-person rig with nothing picked; the start page asks the rest.
if(FRESH){setRiders(2,0);Object.assign(S.P,{trailer:0,tname:'',tpick:'',tlen:0})}startState();
fillPick();fillRig();fillFilters();fillLotSelects();route();renderAll();initCaps();
