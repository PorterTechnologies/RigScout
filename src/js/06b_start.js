// RigScout · Start page: what you tow first, then the vehicle you want.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later
// The start page is a friendlier editor of the same state the Rigs view uses: picking what you
// tow sets the rig (S.P) and the tow defaults, and the vehicle picks set the filters (S.F, S.L).

// ===== What you tow =====
// sizes are TSIZE ids (03_trailers.js); def is the size picked first.
const TOWK=[
 {k:'tt',n:'Travel trailer',d:'Bumper-pull camper',sizes:['s-small','s-mid','s-bunk','s-bigbunk'],def:'s-mid'},
 {k:'fw',n:'Fifth wheel',d:'Hitches in a pickup bed',sizes:['s-fw','s-bigfw'],def:'s-fw'},
 {k:'pop',n:'Pop-up or teardrop',d:'Light camper',sizes:['s-tear','s-popup'],def:'s-popup'},
 {k:'toy',n:'Toy hauler',d:'Camper with a garage',sizes:['s-toy'],def:'s-toy'},
 {k:'boat',n:'Boat',d:'Boat on its trailer',sizes:['s-boat'],def:'s-boat'},
 {k:'util',n:'Utility or cargo trailer',d:'Open or enclosed',sizes:['s-util'],def:'s-util'},
 {k:'car',n:'Car hauler',d:'With a car on it',sizes:['s-car'],def:'s-car'},
 {k:'horse',n:'Horse trailer',d:'Bumper-pull, loaded',sizes:['s-horse'],def:'s-horse'},
 {k:'none',n:'Nothing',d:'Just people and cargo',sizes:[],def:''}
];
const TOWBY=Object.fromEntries(TOWK.map(t=>[t.k,t]));
// ===== What you drive =====
const VTYPE=[['suv','3-row SUV'],['hdsuv','Heavy-duty SUV'],['xover','3-row crossover'],['minivan','Minivan'],['van','Passenger van'],['truck','Half-ton pickup'],['hdtruck','Heavy-duty pickup, ¾ ton and up']];
const PICKUPS=['truck','hdtruck'];
// The tow-rating floor the start page sets: the loaded trailer, rounded up to the next 500 lb.
// Vehicles rated near it still show, marked Tight; ones rated below it are hidden.
const minTowFor=w=>{w=num(w);return w>0?Math.ceil(w/500)*500:0};
const minTow=()=>S.F.towAuto?minTowFor(S.P.trailer):num(S.F.tow);
const typeMax=b=>Math.max(0,...DB.filter(r=>r.body===b).flatMap(r=>r.cfg.map(c=>c.t)));
const modelsOf=r=>[r.mk+'|'+r.md,...(r.tw||[]).map(t=>t[0]+'|'+t[1])];
const makeList=()=>[...new Set(DB.flatMap(makes))].sort();
// Models on offer for the chosen make and vehicle types, newest generation first, one entry per name.
function modelList(F){const seen=new Map();
 for(const r of [...DB].sort((a,b)=>b.y[1]-a.y[1]))if(!F.bodies.length||F.bodies.includes(r.body))
  for(const m of modelsOf(r)){const [mk,md]=m.split('|');if(F.mk&&mk!==F.mk)continue;if(!seen.has(m))seen.set(m,F.mk?md:mk+' '+md)}
 return [...seen].sort((a,b)=>a[1].localeCompare(b[1]))}
// What a saved rig tows, for visitors who set their rig up before the start page existed.
function towKindOf(P){if(!pos(P.trailer))return {k:'none',size:''};
 const s=TSIZE.find(x=>x.id===P.tpick);if(s){const t=TOWK.find(x=>x.sizes.includes(s.id));return {k:t.k,size:s.id}}
 const c=TCAT.find(x=>x.id===P.tpick);
 if(c)return {k:c.type==='fw'?'fw':/toy/.test(c.kind)?'toy':/tent/.test(c.kind)?'pop':'tt',size:''};
 return {k:P.type==='fw'?'fw':'tt',size:''}}
function startState(){if(!S.start||typeof S.start!=='object')S.start=clone(DEF.start);
 if(LEGACY){LEGACY=false;if(!S.start.tow){const t=towKindOf(S.P);S.start.tow=t.k;S.start.size=t.size}}
 return S.start}
// Pick what you tow (and optionally its size): sets the rig and the tow-rating floor.
function setTow(k,sz){const P=S.P,F=S.F,K=TOWBY[k];if(!K)return;const st=startState();
 const wasFw=st.fwAuto;st.tow=k;st.fwAuto=0;
 Object.assign(P,{twLb:0,tvin:'',tdec:null,tl:{g:0,u:0,h:0}});
 if(k==='none'){st.size='';Object.assign(P,{trailer:0,tpick:'',tname:'',tlen:0,type:'tt'});F.towAuto=0;F.tow=0}
 else{const s=TBY[K.sizes.includes(sz)?sz:K.def];st.size=s.id;
  Object.assign(P,{tpick:s.id,trailer:s.w,tname:SHORT[s.id]||K.n.toLowerCase(),tlen:s.len,type:s.type});if(s.type==='tt')P.twPct=s.tw;
  F.towAuto=1}
 // A fifth wheel needs a pickup bed, so only pickups stay in the search; undo that when switching away.
 if(P.type==='fw'){const pk=F.bodies.filter(b=>PICKUPS.includes(b));if(pk.length)F.bodies=pk;else{F.bodies=PICKUPS.slice();st.fwAuto=1}}
 else if(wasFw&&F.bodies.length===2&&PICKUPS.every(b=>F.bodies.includes(b)))F.bodies=[];
 if(F.md&&!modelList(F).some(([m])=>m===F.md))F.md=''}
// Riders by count: keeps the weights already entered, adds sample weights for anyone new.
const AW=[190,150,170,160],KW=[90,70,55,45];
function setRiders(a,k){a=Math.max(1,Math.min(15,Math.round(num(a))||1));k=Math.max(0,Math.min(15-a,Math.round(num(k))));
 const ad=S.P.occ.filter(o=>!o.kid),kd=S.P.occ.filter(o=>o.kid);
 while(ad.length<a)ad.push({n:'Adult',w:AW[ad.length]||170,kid:0});
 while(kd.length<k)kd.push({n:'Child',w:KW[kd.length]||60,kid:1});
 S.P.occ=[...ad.slice(0,a),...kd.slice(0,k)]}
function toggleType(b){const F=S.F;if(!b){F.bodies=S.P.type==='fw'?PICKUPS.slice():[];return}
 if(S.P.type==='fw'&&!PICKUPS.includes(b))return;
 const i=F.bodies.indexOf(b);i>=0?F.bodies.splice(i,1):F.bodies.push(b);S.start.fwAuto=0;
 if(F.md&&!modelList(F).some(([m])=>m===F.md))F.md=''}
function startCountText(list){
 const fit=list.filter(x=>x.best.v==='fit').length,tight=list.filter(x=>x.best.v==='tight').length,hid=DB.length-list.length;
 if(!list.length)return 'Nothing matches these choices yet. Try another type, make or year range.';
 return `${fit} ${fit===1?'vehicle fits':'vehicles fit'} and ${tight} ${tight===1?'is':'are'} tight with these answers${hid?`; ${hid} ${hid===1?'is':'are'} left out by your choices`:''}.`}

// ===== Start page rendering (browser only) =====
function renderStart(){const st=startState(),P=S.P,F=S.F,K=TOWBY[st.tow],fw=P.type==='fw',T=num(P.trailer);
 $('#towTiles').innerHTML=TOWK.map(t=>`<button type="button" class="tile" data-tow="${t.k}" aria-pressed="${st.tow===t.k}"><b>${esc(t.n)}</b><span>${esc(t.d)}</span></button>`).join('');
 const more=K&&K.k!=='none';$('#towMore').hidden=!more;
 $('#towSizes').innerHTML=more&&K.sizes.length>1?K.sizes.map(id=>{const s=TBY[id];return `<button type="button" class="chip mini" data-sz="${id}" aria-pressed="${st.size===id}">${esc(s.n)} · ${n(s.w)} lb</button>`}).join(''):'';
 $('#towNote').textContent=more?(fw?'A fifth wheel rides in a pickup bed and puts about 20% of its weight on the hitch, so only pickups are searched.':`Planning weight for a typical ${(SHORT[st.size]||K.n).toLowerCase()}, loaded. Use your trailer’s GVWR, the most it may weigh, if you know it.`):'';
 $('#vTypes').innerHTML=`<button type="button" class="tile" data-vt="" aria-pressed="${fw?F.bodies.length===2&&PICKUPS.every(b=>F.bodies.includes(b)):!F.bodies.length}"><b>Any type</b><span>${fw?'Any pickup':'Show them all'}</span></button>`+
  VTYPE.map(([b,l])=>{const mx=typeMax(b),off=fw&&!PICKUPS.includes(b),low=!off&&T>0&&mx<T;
   return `<button type="button" class="tile${low?' low':''}" data-vt="${b}" aria-pressed="${F.bodies.includes(b)}"${off?' disabled':''}><b>${esc(l)}</b><span>${off?'No bed for a fifth wheel':`Rated up to ${n(mx)} lb${low?', under your trailer':''}`}</span></button>`}).join('');
 const mk=$('#sMk');mk.innerHTML='<option value="">Any make</option>'+makeList().map(m=>`<option${m===F.mk?' selected':''}>${esc(m)}</option>`).join('');
 const ml=modelList(F);$('#sMd').innerHTML='<option value="">Any model</option>'+ml.map(([v,l])=>`<option value="${esc(v)}"${v===F.md?' selected':''}>${esc(l)}</option>`).join('');
 const tw=$('#sTow');tw.disabled=!!F.towAuto;if(F.towAuto)tw.value=minTow()||'';
 $('#sTowAuto').checked=!!F.towAuto;$('#sTowAuto').disabled=!T;
 $('#sCount').textContent=startCountText(evalAll());
 $('#sGo').textContent=st.tow?'Show matching vehicles':'Show vehicles without a trailer picked'}
// Typed fields: filled when the page opens or the state changes elsewhere, never while typing.
function fillStart(){const P=S.P,F=S.F,L=S.L;
 $('#sW').value=num(P.trailer)||'';$('#sLen').value=num(P.tlen)||'';
 $('#sAd').value=P.occ.filter(o=>!o.kid).length;$('#sKd').value=P.occ.filter(o=>o.kid).length;
 const ys=[];for(let y=2000;y<=2026;y++)ys.push(y);
 $('#sY0').innerHTML=ys.map(y=>`<option${y===F.y0?' selected':''}>${y}</option>`).join('');$('#sY1').innerHTML=ys.map(y=>`<option${y===F.y1?' selected':''}>${y}</option>`).join('');
 $('#sCap').checked=!!F.cap;$('#sAwd').checked=!!F.awd;['gas','diesel','hybrid'].forEach(f=>$('#s'+f).checked=!!F.fuel[f]);
 $('#sMpg').value=F.mpg||'';$('#sTow').value=minTow()||'';$('#sSort').innerHTML=$('#sort').innerHTML;$('#sSort').value=F.sort;
 $('#sPrice').value=L.price||'';$('#sZip').value=L.zip;renderStart()}
