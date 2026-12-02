// RigScout · Lookups, saved state and the tow math.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== Lookups =====
const BODY={suv:'3-row SUV',hdsuv:'Heavy-duty SUV',van:'Passenger van',truck:'Crew-cab pickup',hdtruck:'HD crew-cab pickup',xover:'3-row crossover',minivan:'Minivan'};
const CONF={v:'Verified',m:'Partly verified',rep:'Owner-reported',r:'Unverified'};
const cfTag=c=>`<span class="cf ${c}">${CONF[c]||c}</span>`;
const AX={
 ford:'Ford: the driver door-jamb certification label carries an AXLE code — decode it in Ford’s RV &amp; Trailer Towing Guide for that year, or read the axle ratio and “Heavy-Duty Trailer Tow” / “Max Trailer Tow” straight off the window sticker.',
 gm:'GM: the glovebox Service Parts ID label (older models) lists RPO codes — GU4 3.08, GU5 3.23, GU6 3.42, GT4 3.73, GT5 4.10, NHT Max Trailering Package, Z82 trailering package, G80 locking rear diff. Newer Tahoe, Suburban and Silverado carry a Trailering Information Label on the door frame with that vehicle’s exact ratings.',
 stellantis:'Ram, Jeep, Dodge, Chrysler: pull the window sticker by VIN (At the lot) — it prints the rear-axle ratio and the Trailer Tow Group / Max Tow Package. On a Ram 1500 crew cab, 3.21 vs 3.92 gears is roughly 8,200 vs 11,300 lb.',
 toyota:'Toyota: ratings follow trim and drivetrain more than options (Sequoia and Tundra come with the hitch and wiring), so confirm the exact trim on the window sticker or door label.',
 nissan:'Nissan: the Armada is 8,500 lb in every trim; on the NV passenger van it’s V8 vs V6 (8,700 vs 6,200 lb).',
 kia:'Kia/Hyundai: the 5,000-lb rating needs the factory tow hitch and trailer pre-wiring — the window sticker by VIN lists both.'
};
const WMI={'1FM':['Ford','mpv'],'1FT':['Ford','truck'],'1FD':['Ford','inc'],'1FB':['Ford','bus'],'1FC':['Ford','inc'],'1FA':['Ford','car'],'5LM':['Lincoln','mpv'],'1LN':['Lincoln','car'],
 '1GN':['Chevrolet','mpv'],'3GN':['Chevrolet','mpv'],'1GC':['Chevrolet','truck'],'2GC':['Chevrolet','truck'],'3GC':['Chevrolet','truck'],'1GB':['Chevrolet','inc'],'1GA':['Chevrolet','bus'],
 '1GK':['GMC','mpv'],'1GT':['GMC','truck'],'2GT':['GMC','truck'],'3GT':['GMC','truck'],'1GJ':['GMC','bus'],'1GD':['GMC','inc'],'1GY':['Cadillac','mpv'],
 '5TD':['Toyota','mpv'],'5TF':['Toyota','truck'],'5TB':['Toyota','truck'],'JTM':['Toyota','mpv'],'JTE':['Toyota','mpv'],'JTJ':['Lexus','mpv'],
 '5N1':['Nissan','mpv'],'JN8':['Nissan','mpv'],'1N6':['Nissan','truck'],'5BZ':['Nissan','bus'],'JN1':['Nissan','car'],'5N3':['INFINITI','mpv'],
 '1C4':['Stellantis','mpv'],'2C4':['Chrysler','mpv'],'1C6':['Ram','truck'],'3C6':['Ram','truck'],'1D7':['Dodge','truck'],'1D4':['Dodge','mpv'],'1J4':['Jeep','mpv'],'1J8':['Jeep','mpv'],
 '5XY':['Kia','mpv'],'KND':['Kia','mpv'],'KNA':['Kia','car'],'KM8':['Hyundai','mpv'],'5NM':['Hyundai','mpv'],'5FN':['Honda','mpv'],'1V2':['Volkswagen','mpv'],'4S4':['Subaru','mpv'],'JF2':['Subaru','mpv'],
 'W1W':['Mercedes-Benz','bus'],'WD4':['Mercedes-Benz','bus']};
const GROUP={Stellantis:['Jeep','Dodge','Chrysler','Ram'],Lincoln:['Lincoln','Ford'],Cadillac:['Cadillac'],INFINITI:['INFINITI','Nissan'],Lexus:['Lexus','Toyota']};
const TYPES={mpv:['suv','hdsuv','xover','minivan'],truck:['truck','hdtruck'],bus:['van'],inc:['truck','hdtruck','van'],car:[]};
const BRAND_AX={Ford:'ford',Lincoln:'ford',Chevrolet:'gm',GMC:'gm',Cadillac:'gm',Stellantis:'stellantis',Jeep:'stellantis',Dodge:'stellantis',Chrysler:'stellantis',Ram:'stellantis',Toyota:'toyota',Lexus:'toyota',Nissan:'nissan',INFINITI:'nissan',Kia:'kia',Hyundai:'kia'};
const SLUG={'Nissan|NV Passenger':[null,null],'Ford|Transit Passenger':[null,null],'Chevrolet|Suburban 2500':['chevrolet-suburban_2500','chevrolet/suburban'],'GMC|Yukon XL 2500':['gmc-yukon_xl_2500','gmc/yukon-xl']};
const byId=Object.fromEntries(DB.map(r=>[r.id,r]));
const key=(r,i)=>r.id+':'+i;
const getK=k=>{const [id,i]=String(k||'').split(':');const r=byId[id];if(!r)return null;const ix=r.cfg[+i]?+i:0;return {r,c:r.cfg[ix],i:ix}};
const title=r=>`${r.y[0]}–${r.y[1]} ${r.mk} ${r.md}`;
const makes=r=>[r.mk,...(r.tw||[]).map(t=>t[0])];
const isTruck=r=>r.body==='truck'||r.body==='hdtruck';
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');

// ===== State (this browser; optional sync) =====
const LS='rigscout.v1';
const DEF={P:{tname:'',trailer:8500,type:'tt',twPct:12,twLb:0,tlen:0,tgPct:10,occ:[{n:'Adult',w:190,kid:0},{n:'Adult',w:150,kid:0},{n:'Child',w:90,kid:1},{n:'Child',w:70,kid:1},{n:'Child',w:55,kid:1},{n:'Child',w:45,kid:1}],cargo:150,hitch:100,acc:0,thresh:80,best:0,tpick:'',tvin:'',tdec:null,tl:{g:0,u:0,h:0}},
 F:{bodies:[],mk:'',md:'',y0:2000,y1:2025,cap:0,awd:0,fuel:{gas:1,diesel:1,hybrid:1},leg3:0,cargo3:0,mpg:0,tow:0,towAuto:0,q:'',sort:'fit',all:0},
 L:{zip:'',rad:150,price:0,miles:0,cl:''},pins:[],saved:[],sel:null,sync:0,ts:0,lot:{k:null,st:{},meta:{}},start:{tow:'',size:'',fwAuto:0},done:0};
const clone=o=>JSON.parse(JSON.stringify(o));
function merge(a,b){for(const k in b){const x=b[k];if(x&&typeof x==='object'&&!Array.isArray(x)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))merge(a[k],x);else if(x!==undefined)a[k]=x}return a}
let S=clone(DEF);
// FRESH: nothing stored yet (a first visit). LEGACY: a rig saved before the start page existed,
// so the start page fills in what it tows from that rig once.
let FRESH=true,LEGACY=false;
try{const raw=localStorage.getItem(LS);if(raw){FRESH=false;const o=JSON.parse(raw);LEGACY=!!o&&typeof o==='object'&&!o.start;S=merge(clone(DEF),o)}}catch(e){}
function save(push=true){S.ts=Date.now();try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}if(push)queuePush()}

// ===== Tow math =====
const pos=v=>Math.max(0,num(v));
const occW=P=>P.occ.reduce((s,o)=>s+pos(o.w),0);
function ev(r,c,P,ov){
 ov=ov||{};
 const N=P.occ.length,K=P.occ.filter(o=>o.kid).length,ow=occW(P),T=Math.max(0,num(P.trailer)),fw=P.type==='fw';
 const twPct=fw?20:num(P.twPct)||12;
 const tw=T?(pos(P.twLb)>0?pos(P.twLb):Math.round(T*twPct/100)):0;
 const pay=c.pay||r.pay;
 let cap=ov.pay||(P.best?pay.m:pay.t);
 // A fifth-wheel/gooseneck rating, where one is published, replaces the conventional one.
 const t=ov.t||(fw&&c.fw)||c.t, g=ov.g||c.g||null;
 const curb=c.curb||r.curb;
 let cw=curb?(P.best?curb[0]:curb[1]):null;
 if(ov.pay&&ov.gvwr)cw=ov.gvwr-ov.pay;
 const other=ow+pos(P.cargo)+pos(P.hitch)+pos(P.acc);
 const used=other+tw, margin=cap-used;
 const towPct=T&&t?T/t:0;
 const tgLim=ov.tg||c.tg||Math.round(t*(num(P.tgPct)||10)/100), tgAssumed=!(ov.tg||c.tg);
 const gcw=cw!=null?cw+other+T:null, gm=(g&&gcw!=null)?g-gcw:null;
 const R=[];
 const total=S.F.cap&&r.cap?r.seats[0]:r.seats[1];
 const rear=r.rows>=3?total-2:3;
 let seatBad=false;
 if(N>total){R.push({k:'seat',s:2,m:`Seats ${total}; you need ${N}`});seatBad=true}
 else if(K>rear){R.push({k:'seat',s:2,m:`${K} kids under 13 need back seats; it has ${rear}`});seatBad=true}
 else if(r.rows===2&&N>5)R.push({k:'seat',s:1,m:'Someone 13 or older rides in the front-middle seat'});
 if(fw&&!isTruck(r))R.push({k:'fw',s:2,m:'A fifth-wheel hitch needs a pickup bed'});
 const pm=cap?margin/cap:-1;
 if(margin<0)R.push({k:'pay',s:2,m:`Payload over by ${n(-margin)} lb`});
 else if(pm<0.05)R.push({k:'pay',s:1,m:`Only ${n(margin)} lb of payload left`});
 let tm=1,gx=1;
 if(T){
  if(towPct>1)R.push({k:'tow',s:2,m:`Trailer is ${pct(towPct)} of the ${n(t)} lb rating`});
  else if(towPct>num(P.thresh)/100)R.push({k:'tow',s:1,m:`Trailer uses ${pct(towPct)} of the rating (guideline ${num(P.thresh)}%)`});
  if(!fw){tm=(tgLim-tw)/tgLim;if(tw>tgLim)R.push({k:'tg',s:2,m:`Tongue ${n(tw)} lb tops the ${n(tgLim)} lb hitch limit`});else if(tm<0.05)R.push({k:'tg',s:1,m:`Tongue within ${n(tgLim-tw)} lb of the hitch limit`})}
  if(gm!=null){gx=gm/g;if(gm<0)R.push({k:'gcwr',s:2,m:`Combined weight over GCWR by ${n(-gm)} lb`});else if(gx<0.03)R.push({k:'gcwr',s:1,m:`Only ${n(gm)} lb under GCWR`})}
  const L=num(P.tlen);if(L>0&&r.wb){const need=110+4*Math.max(0,L-20);if(r.wb<need)R.push({k:'wb',s:1,m:`${r.wb}-in wheelbase is short for a ${L}-ft trailer (rule of thumb ${need} in)`})}
 }
 R.sort((a,b)=>b.s-a.s);
 const worst=R.reduce((m,x)=>Math.max(m,x.s),0);
 const xs=[pm,T?1-towPct:1,tm,gx];
 const score=(seatBad||(fw&&!isTruck(r))?-9:0)+Math.min(...xs);
 return {r,c,tw,twPct,ow,N,K,T,cap,used,margin,t,towPct,tgLim,tgAssumed,cw,gcw,g,gm,fw,reasons:R,v:worst===2?'over':worst===1?'tight':'fit',score};
}
// Bumper-pull tongue weight belongs at 10–15% of the loaded trailer (5% floor for a boat):
// lighter invites sway, heavier overloads the hitch and rear axle. Applies to the rig, not one vehicle.
const pct1=x=>(Math.round(x*1000)/10)+'%';
function tongueAdvice(P){const T=pos(P.trailer);if(!T||P.type==='fw')return null;
 const lb=pos(P.twLb)>0?pos(P.twLb):T*(num(P.twPct)||12)/100,p=lb/T,lo=P.tpick==='s-boat'?0.05:0.10;
 if(p<lo)return {k:'twlow',s:1,p,m:`Tongue is ${pct1(p)} of the trailer, under the ${pct(lo)} minimum: expect sway. Load heavy gear ahead of the trailer axles.`};
 if(p>0.15)return {k:'twhigh',s:1,p,m:`Tongue is ${pct1(p)} of the trailer, over the usual 15%: it loads the hitch and rear axle. Shift weight back or re-weigh.`};
 return null}
// Which of this setup's figures have no published source behind them yet.
function unconfirmed(r,c){const u=[];if((c.c||r.conf.tow)==='r')u.push('tow rating');if(r.conf.pay==='r')u.push('payload');return u}
const unconfHTML=(r,c)=>{const u=unconfirmed(r,c);return u.length?`<p class="unconf" role="note"><b>Unconfirmed ${u.join(' and ')}.</b> No published source checked yet, so treat ${u.length>1?'these numbers':'this number'} as an estimate${u.includes('payload')?': read the payload off the door-jamb Tire and Loading label':''}${u.includes('tow rating')?`${u.includes('payload')?', and':': confirm'} the tow rating on the window sticker or owner’s manual`:''}.</p>`:''};
const VR={fit:0,tight:1,over:2};
const better=(a,b)=>VR[a.v]-VR[b.v]||b.score-a.score;
const mpgOf=(r,c)=>c.mpg||r.mpg||null;
const rangeOf=(r,c)=>{const m=mpgOf(r,c);return m&&r.tank?Math.round(r.tank*m[1]*0.5):null};

// ===== Filters =====
function cfgOK(r,c){const F=S.F,f=c.f||r.f;if(!F.fuel[f])return false;if(F.awd&&!/4x4|AWD/.test(c.d))return false;const mt=minTow();if(mt&&c.t<mt)return false;if(F.mpg){const m=mpgOf(r,c);if(!m||m[2]<F.mpg)return false}return true}
function recOK(r){const F=S.F;
 if(F.bodies.length&&!F.bodies.includes(r.body))return false;
 if(F.mk&&!makes(r).includes(F.mk))return false;
 if(F.md&&!modelsOf(r).includes(F.md))return false;
 if(r.y[1]<F.y0||r.y[0]>F.y1)return false;
 if(F.cap&&!r.cap)return false;
 if(F.leg3&&!(r.leg3>=F.leg3))return false;
 if(F.cargo3&&!(r.cargo&&r.cargo[0]>=F.cargo3))return false;
 if(F.q){const h=(title(r)+' '+(r.tw||[]).map(t=>t[0]+' '+t[1]).join(' ')+' '+r.gen+' '+BODY[r.body]+' '+r.cfg.map(c=>c.e+' '+(c.f||r.f)).join(' ')).toLowerCase();if(!F.q.toLowerCase().split(/\s+/).filter(Boolean).every(w=>h.includes(w)))return false}
 return true}
function evalAll(){const out=[];for(const r of DB){if(!recOK(r))continue;const es=r.cfg.map((c,i)=>Object.assign(ev(r,c,S.P),{i})).filter(e=>cfgOK(r,e.c));if(!es.length)continue;es.sort(better);out.push({r,best:es[0],all:es})}return out}
const SORTS={fit:(a,b)=>better(a.best,b.best),pay:(a,b)=>b.best.margin-a.best.margin,tow:(a,b)=>a.best.towPct-b.best.towPct,
 mpg:(a,b)=>((mpgOf(b.r,b.best.c)||[0,0,0])[2])-((mpgOf(a.r,a.best.c)||[0,0,0])[2]),range:(a,b)=>(rangeOf(b.r,b.best.c)||0)-(rangeOf(a.r,a.best.c)||0),
 leg:(a,b)=>(b.r.leg3||0)-(a.r.leg3||0),cargo:(a,b)=>((b.r.cargo||[0])[0]||0)-((a.r.cargo||[0])[0]||0),year:(a,b)=>b.r.y[1]-a.r.y[1]||b.r.y[0]-a.r.y[0]};

function headline(list){
 const P=S.P,N=P.occ.length,T=num(P.trailer);
 const fit=list.filter(x=>x.best.v==='fit').length,tight=list.filter(x=>x.best.v==='tight').length,tot=list.length,over=tot-fit-tight;
 const load=T?`${N} people and the ${n(T)}-lb ${P.tname||'trailer'}`:`${N} people`;
 let h;
 if(!tot)h='No vehicles match these filters';
 else if(fit)h=`${fit} of ${tot} rigs ${fit===1?'carries':'carry'} ${load} comfortably`;
 else if(tight)h=`Nothing carries ${load} comfortably — ${tight} ${tight===1?'stays':'stay'} inside every rating`;
 else h=`None of ${tot} rigs can carry ${load} within their ratings`;
 const cnt={};list.filter(x=>x.best.v==='over').forEach(x=>{const k=x.best.reasons[0]&&x.best.reasons[0].k;cnt[k]=(cnt[k]||0)+1});
 const lab={pay:'payload',tg:'the hitch tongue limit',tow:'the tow rating',seat:'seating',gcwr:'GCWR',fw:'no pickup bed'};
 const parts=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${lab[k]||k} stops ${v}`);
 const passing=list.filter(x=>x.best.v!=='over');
 const weak=passing.length&&passing.every(x=>['rep','r'].includes(x.best.c.c||x.r.conf.tow))?` ${passing.length===1?'The one that passes rests':'Every pass rests'} on owner-reported or unverified ratings — confirm on the stickers.`:'';
 const sub=(over?`Of the ${over} that miss, ${parts.join(', ')}.`:'Every listed rig stays inside its ratings with your numbers.')+weak+' Every number recomputes as you edit the rig.';
 return [h,sub];
}
