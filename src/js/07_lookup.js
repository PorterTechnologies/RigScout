// RigScout · NHTSA VIN lookups for the vehicle and the trailer, and the trailer picker.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== NHTSA vPIC (online, only when someone presses Look up) =====
// Sends only the VIN to NHTSA's free public decoder. Results are kept for this visit.
const VPIC='https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/';
const vpicMemo={};
const vv=s=>{s=String(s??'').trim();return s&&!/^(not applicable|null)$/i.test(s)?s:''};
async function vpic(vin){
 if(vpicMemo[vin])return vpicMemo[vin];
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),15000);
 try{
  const r=await fetch(VPIC+vin+'?format=json',{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw new Error('NHTSA answered '+r.status);
  const j=await r.json(),d=j&&Array.isArray(j.Results)?j.Results[0]:null;
  if(!d||typeof d!=='object')throw new Error('NHTSA sent no result');
  return vpicMemo[vin]=d;
 }finally{clearTimeout(tm)}
}
const netErr=e=>e&&e.name==='AbortError'?'it took too long':(e&&e.message&&/NHTSA/.test(e.message)?e.message:'the request was blocked or offline');
// NHTSA's own caveats (bad check digit, partial decode); "0" alone means a clean decode.
function nhtsaNote(d){const codes=String(d.ErrorCode||'0').split(/[,\s]+/).filter(c=>c&&c!=='0');
 return codes.length&&vv(d.ErrorText)?`<p class="dim">NHTSA notes: ${esc(vv(d.ErrorText).slice(0,300))}</p>`:''}
// "Class 2H: 9,001 - 10,000 lb (4,082 - 4,536 kg)" -> {c:'2H',lo:9001,hi:10000}
function gvClass(s){s=vv(s);const N=x=>+String(x).replace(/,/g,'');
 let m=s.match(/Class\s*([0-9][A-Z]?)\s*:\s*([\d,]+)\s*(?:lb\s*)?(?:-|to)\s*([\d,]+)\s*lb/i);if(m)return{c:m[1],lo:N(m[2]),hi:N(m[3])};
 m=s.match(/Class\s*([0-9][A-Z]?)\s*:\s*([\d,]+)\s*lb\s*or\s*less/i);if(m)return{c:m[1],lo:0,hi:N(m[2])};
 m=s.match(/Class\s*([0-9][A-Z]?)\s*:\s*([\d,]+)\s*lb\s*and\s*above/i);if(m)return{c:m[1],lo:N(m[2]),hi:null};
 return null}
const gvTxt=g=>g?`GVWR class ${esc(g.c)} (${g.hi?(g.lo?n(g.lo)+'–':'up to ')+n(g.hi):n(g.lo)+' and up'} lb)`:'';
// "FOREST RIVER, INC." -> "Forest River"; short all-caps names (KZ, GMC) stay as they are.
function tidyName(s){s=vv(s);for(let i=0;i<3;i++)s=s.replace(/,?\s+(inc|llc|corp|corporation|co|company|mfg|manufacturing|industries|rv)\.?$/i,'').trim();
 return s.split(/\s+/).map(w=>/^[A-Z0-9]{1,3}$/.test(w)?w:w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ')}

// ===== Vehicle VIN (At the lot) =====
async function lookVehicle(){const btn=$('#vinLook'),out=$('#vinNet'),d0=decodeVin($('#vin').value);
 if(!$('#vin').value.trim()){out.innerHTML='<p class="warn">Type or paste the VIN first.</p>';return}
 if(d0.err){out.innerHTML=`<p class="warn">${esc(d0.err)}</p>`;return}
 btn.disabled=true;out.innerHTML='<p class="meta">Asking NHTSA…</p>';
 try{const d=await vpic(d0.v);
  if(decodeVin($('#vin').value).v!==d0.v)return;
  const isT=/trailer/i.test(vv(d.VehicleType)+' '+vv(d.BodyClass));
  const disp=num(d.DisplacementL),cyl=vv(d.EngineCylinders);
  const facts=[vv(d.ModelYear),tidyName(d.Make),vv(d.Model),vv(d.Series),vv(d.Trim)].filter(Boolean).join(' ');
  const more=[vv(d.BodyClass).split('/')[0],disp?disp.toFixed(1)+'L'+(cyl?' '+cyl+'-cyl':''):'',vv(d.FuelTypePrimary),vv(d.DriveType).split('/')[0],gvTxt(gvClass(d.GVWR))].filter(Boolean);
  let h=`<div class="tcard"><p><b>NHTSA:</b> ${esc(facts||'no make or model on file')}</p>${more.length?`<p class="meta">${more.map(esc).join(' · ')}</p>`:''}${nhtsaNote(d)}`;
  if(isT){out.innerHTML=h+`<p>This VIN belongs to a trailer. <button class="mini" type="button" data-act="vin2trailer">Use it as my trailer</button></p></div>`;return}
  out.innerHTML=h+'<div id="vinMatch"></div></div>';
  applyParsed(fromNhtsa(d,d0.v),$('#vinMatch'));
 }catch(e){out.innerHTML=`<p class="warn">Couldn’t reach NHTSA from here (${esc(netErr(e))}). Open “NHTSA full decode” below, copy the page, and paste it into Read the listing.</p>`}
 finally{btn.disabled=false}
}

// ===== Trailer VIN (Your rig) =====
function trailerFacts(d,vin,ok){const conn=vv(d.TrailerType),body=vv(d.TrailerBodyType),len=num(d.TrailerLength);
 return{vin,ok,year:+vv(d.ModelYear)||null,make:tidyName(d.Make),model:vv(d.Model),series:vv(d.Series),conn,body,len:len>0&&len<70?len:0,
  isTrailer:/trailer/i.test(vv(d.VehicleType)+' '+vv(d.BodyClass)),vtype:tidyName(d.VehicleType),
  fw:/fifth|king ?pin|gooseneck/i.test(conn+' '+body),gv:gvClass(d.GVWR),note:nhtsaNote(d)}}
async function lookTrailer(){const btn=$('#tvinBtn'),info=$('#tinfo'),raw=$('#tvin').value,d0=decodeVin(raw);
 if(!raw.trim()){info.innerHTML='<p class="warn">Type or paste the trailer’s VIN first.</p>';return}
 if(d0.err){info.innerHTML=`<p class="warn">${esc(d0.err)}</p>`;return}
 btn.disabled=true;info.innerHTML='<p class="meta">Asking NHTSA…</p>';
 try{const d=await vpic(d0.v),f=trailerFacts(d,d0.v,d0.ok),P=S.P;
  P.tvin=d0.v;P.tdec=f;
  if(f.isTrailer){const nm=[f.year,f.make,f.model].filter(Boolean).join(' ');if(nm)P.tname=nm.slice(0,40);P.type=f.fw?'fw':'tt';if(f.len)P.tlen=f.len;
   const t=TBY[P.tpick];if(t&&!catMatches(f).includes(t))P.tpick=''}
  save();fillRig();schedule();
 }catch(e){info.innerHTML=`<p class="warn">Couldn’t reach NHTSA from here (${esc(netErr(e))}). The weights that matter are on the trailer’s own labels — enter them below.</p>`}
 finally{btn.disabled=false}
}
// Catalog floorplans from the same maker and model line as a decoded VIN.
function catMatches(f){const mk=norm(f.make),md=norm(f.model);if(!mk)return[];
 return TCAT.filter(t=>{const a=norm(t.mk),b=norm(t.md).replace(/slx\d*$/,'');return(mk.includes(a)||a.includes(mk))&&(!md||md.includes(b)||b.includes(md))})}

// ===== Trailer picker =====
const SHORT={'s-tear':'teardrop','s-popup':'pop-up camper','s-small':'small trailer','s-mid':'travel trailer','s-bunk':'bunkhouse trailer','s-bigbunk':'big bunkhouse trailer','s-toy':'toy hauler','s-fw':'fifth wheel','s-bigfw':'big fifth wheel','s-boat':'boat','s-util':'utility trailer','s-car':'car hauler','s-horse':'horse trailer'};
function fillPick(){$('#tpick').innerHTML='<option value="">Choose a floorplan or a typical size…</option>'+
 `<optgroup label="Typical sizes">${TSIZE.map(s=>`<option value="${s.id}">${esc(s.n)}</option>`).join('')}</optgroup>`+
 `<optgroup label="Family floorplans (factory specs, one model year)">${TCAT.map(t=>`<option value="${t.id}">${esc(tTitle(t))}</option>`).join('')}</optgroup>`}
function pickTrailer(id,keepVin){const P=S.P,t=TBY[id];P.tpick=t?id:'';
 if(!keepVin){P.tvin='';P.tdec=null;$('#tvin').value=''}
 if(t){if(!keepVin){P.twLb=0;P.tl={g:0,u:0,h:0}}
  if(t.gvwr){P.trailer=t.gvwr;P.tname=`${t.mk} ${t.md} ${t.fp}`.slice(0,40);P.type=t.type;P.tlen=t.len;if(t.type==='tt')P.twPct=/toy/.test(t.kind)?13:/tent/.test(t.kind)?10:12}
  else{P.trailer=t.w;P.tname=SHORT[t.id]||'';P.type=t.type;P.tlen=t.len;if(t.type==='tt')P.twPct=t.tw}}
 save();fillRig();schedule()}
function fillTrailer(){const P=S.P,l=P.tl||{};$('#tpick').value=TBY[P.tpick]?P.tpick:'';$('#tvin').value=P.tvin||'';
 $('#tlG').value=num(l.g)||'';$('#tlU').value=num(l.u)||'';$('#tlH').value=num(l.h)||'';renderTrailer()}
function readLabels(){S.P.tl={g:num($('#tlG').value),u:num($('#tlU').value),h:num($('#tlH').value)}}
function renderTrailer(){const P=S.P,T=num(P.trailer),t=TBY[P.tpick],f=P.tdec;let h='';
 if(f&&f.vin){
  if(!f.isTrailer)h+=`<div class="tcard"><p class="warn">NHTSA decodes VIN ${esc(f.vin)} as ${esc(f.vtype?'a '+f.vtype.toLowerCase():'something other than a trailer')}, not a trailer.</p>${f.note||''}</div>`;
  else{const nm=[f.year,f.make,f.model,f.series].filter(Boolean).join(' ')||'Trailer';
   const bits=[f.body||'trailer',f.fw?'fifth wheel / gooseneck':(f.conn?'bumper-pull':''),f.len?f.len+' ft':''].filter(Boolean);
   const cm=catMatches(f).filter(x=>x!==t);
   const q=encodeURIComponent(`${nm} GVWR UVW hitch weight`);
   h+=`<div class="tcard"><p><b>${esc(nm)}</b> <span class="meta">from NHTSA · VIN ${esc(f.vin)}${f.ok?'':' · check digit fails, recheck the VIN'}</span></p><p class="meta">${bits.map(esc).join(' · ')}${f.gv?' · '+gvTxt(f.gv):''}</p>`+
    (f.gv&&f.gv.hi&&T!==f.gv.hi?`<p><button class="mini" type="button" data-act="tclass">Use ${n(f.gv.hi)} lb, the top of its GVWR class</button></p>`:'')+
    (cm.length?`<p class="meta">Same model line in the catalog:</p><div class="lrow">${cm.map(x=>`<button class="mini" type="button" data-act="tcat" data-id="${x.id}">${esc(tTitle(x))}</button>`).join('')}</div>`:'')+
    `<p class="meta">The VIN can’t tell the exact weights. The GVWR is on the federal label near the front left corner; dry weight and hitch weight are on the yellow cargo label inside a cabinet or door. <a href="https://www.google.com/search?q=${q}">Search its factory weights</a></p>${f.note||''}</div>`}}
 if(t&&t.gvwr){const fw=t.type==='fw';
  h+=`<div class="tcard"><p><b>${esc(tTitle(t))}</b> · ${esc(t.kind)} · ${fw?'fifth wheel':'bumper-pull'} · ${ftIn(t.len)}${t.sl?' · sleeps '+t.sl:''} ${cfTag(t.conf)}</p>`+
   `<p class="meta">Dry ${n(t.uvw)} lb · GVWR ${n(t.gvwr)} lb · dry ${fw?'pin':'hitch'} ${n(t.hitch)} lb (${pct(t.hitch/t.uvw)} of dry)</p>`+
   `<p class="meta">${T===t.gvwr?'Loaded weight is set to its GVWR, the most it can weigh.':`Its GVWR is ${n(t.gvwr)} lb; you’ve entered ${n(T)} lb loaded.`} ${t.y} figures; other years differ, and your trailer’s labels win.${t.note?' '+esc(t.note):''} <a href="${esc(t.src[1])}">${esc(t.src[0])}</a></p></div>`}
 else if(t)h+=`<div class="tcard"><p class="meta"><b>${esc(t.n)}</b>: typical planning numbers, ${n(t.w)} lb loaded and about ${t.len} ft long.${T&&T!==t.w?` You’ve entered ${n(T)} lb.`:''} Swap in your trailer’s GVWR when you have it.</p></div>`;
 $('#tinfo').innerHTML=h;
 const l=P.tl||{},g=num(l.g),u=num(l.u),hw=num(l.h),out=[];
 if(g&&u)out.push(g>u?`Cargo capacity ${n(g-u)} lb (GVWR minus dry weight).`:'The GVWR should be above the dry weight — check both labels.');
 if(hw&&u)out.push(`Dry hitch weight is ${pct(hw/u)} of dry weight; loaded, 10–15% is the usual target for a bumper-pull.`);
 if(g&&T>g)out.push(`<span class="bad">Your loaded weight (${n(T)} lb) is over this GVWR.</span>`);
 $('#tlOut').innerHTML=(out.length?`<p class="meta">${out.join(' ')}</p>`:'')+(g&&T!==g?`<button class="mini" type="button" data-act="tlabel">Use ${n(g)} lb (the GVWR) as loaded weight</button>`:'');
}
