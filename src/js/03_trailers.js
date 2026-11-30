// RigScout · Trailer picks: typical sizes and a starter catalog of family floorplans.
// Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later

// ===== Typical sizes =====
// Planning numbers drawn from the catalog below, not any one trailer: w = loaded weight to
// plan for (lb, near the GVWR of trailers that size), len = overall length (ft), tw = starting
// tongue % (fifth wheels always use a 20% pin weight).
const TSIZE=[
 ['s-tear','Teardrop or mini camper','tt',2000,14,10],
 ['s-popup','Pop-up tent camper','tt',3300,18,10],
 ['s-small','Small travel trailer, under 22 ft','tt',4300,21,12],
 ['s-mid','Travel trailer, 22–28 ft','tt',6500,26,12],
 ['s-bunk','Bunkhouse travel trailer, 28–33 ft','tt',8900,33,12],
 ['s-bigbunk','Large bunkhouse travel trailer, 34 ft and up','tt',10500,36,12],
 ['s-toy','Toy hauler, 26–30 ft','tt',8500,30,13],
 ['s-fw','Fifth wheel, 30–35 ft','fw',12500,34,20],
 ['s-bigfw','Bunkhouse fifth wheel, 36 ft and up','fw',14500,40,20],
 ['s-boat','Boat and trailer, 18–21 ft runabout','tt',4000,22,8],
 ['s-util','Utility or landscape trailer, loaded','tt',3000,14,10],
 ['s-car','Car hauler with a car on it','tt',7000,20,10],
 ['s-horse','Two-horse bumper-pull, loaded','tt',6000,16,10]
].map(([id,n,type,w,len,tw])=>({id,n,type,w,len,tw}));

// ===== Catalog =====
// One model year per floorplan. uvw = unloaded (dry) weight, gvwr = the most it may weigh
// loaded, hitch = dry hitch or pin weight (lb); len = overall length (ft); sl = sleeps.
// conf: v = manufacturer spec page, m = dealer or spec-aggregator listing.
// Weights change from year to year, so the trailer's own labels always win.
const TCAT=[
 {id:'fs228d-23',y:2023,mk:'Forest River',md:'Flagstaff MAC',fp:'228D',kind:'tent camper',type:'tt',uvw:2458,gvwr:3263,hitch:263,len:17.5,sl:6,conf:'v',
  src:['Forest River Flagstaff 228D spec sheet','https://forestriverinc.com/rvs/print/flagstaff/228D/7967']},
 {id:'jf264bh-18',y:2018,mk:'Jayco',md:'Jay Flight SLX 8',fp:'264BH',kind:'bunkhouse travel trailer',type:'tt',uvw:4615,gvwr:6000,hitch:470,len:29.25,sl:9,conf:'v',
  src:['Jayco 2018 Jay Flight SLX 264BH specs','https://www.jayco.com/tools/archive/2018-jay-flight-slx/264bh/']},
 {id:'jf265th-26',y:2026,mk:'Jayco',md:'Jay Flight SLX',fp:'265TH',kind:'toy hauler',type:'tt',uvw:5315,gvwr:8500,hitch:860,len:30.33,sl:6,conf:'v',
  src:['Jayco 2026 Jay Flight SLX 265TH specs','https://www.jayco.com/rvs/travel-trailers/2026-jay-flight-slx/265th']},
 {id:'ks282bh-21',y:2021,mk:'Keystone',md:'Springdale',fp:'282BH',kind:'bunkhouse travel trailer',type:'tt',uvw:6783,gvwr:8600,hitch:690,len:32.08,sl:9,conf:'m',
  src:['RVGuide 2021 Springdale (East) 282BH specs','https://www.rvguide.com/specs/keystone/travel-trailer/2021/springdale-east-/282bh.html']},
 {id:'gd2800bh-25',y:2025,mk:'Grand Design',md:'Imagine',fp:'2800BH',kind:'bunkhouse travel trailer',type:'tt',uvw:6996,gvwr:8495,hitch:729,len:32,sl:10,conf:'m',
  note:'Later builds list a 10,195-lb GVWR — check the label.',
  src:['Campers Inn 2025 Imagine 2800BH listing','https://www.campersinn.com/product/new-2025-grand-design-imagine-2800bh-2794360-29']},
 {id:'jf28bhs-22',y:2022,mk:'Jayco',md:'Jay Flight',fp:'28BHS',kind:'bunkhouse travel trailer',type:'tt',uvw:6525,gvwr:8850,hitch:770,len:33.33,sl:10,conf:'v',
  src:['Jayco 2022 Jay Flight 28BHS specs','https://jayco.com/rvs/travel-trailers/2022-jay-flight/28bhs']},
 {id:'ww26dbud-22',y:2022,mk:'Forest River',md:'Wildwood',fp:'26DBUD',kind:'bunkhouse travel trailer',type:'tt',uvw:6923,gvwr:9595,hitch:795,len:33.25,sl:10,conf:'v',
  src:['Forest River Wildwood 26DBUD spec sheet','https://forestriverinc.com/rvs/print/wildwood/26DBUD/12502']},
 {id:'jf32bhds-17',y:2017,mk:'Jayco',md:'Jay Flight',fp:'32BHDS',kind:'bunkhouse travel trailer',type:'tt',uvw:7595,gvwr:9975,hitch:955,len:36.17,sl:null,conf:'v',
  src:['Jayco 2017 Jay Flight 32BHDS specs','https://www.jayco.com/tools/archive/2017-jay-flight/32bhds/']},
 {id:'jf32tsbh-21',y:2021,mk:'Jayco',md:'Jay Flight',fp:'32TSBH',kind:'bunkhouse travel trailer',type:'tt',uvw:8615,gvwr:10950,hitch:765,len:36.33,sl:14,conf:'v',
  src:['Jayco Jay Flight 32TSBH specs (2021 figures)','https://jayco.com/rvs/travel-trailers/2022-jay-flight/32tsbh']},
 {id:'kc368mbi-23',y:2023,mk:'Keystone',md:'Cougar',fp:'368MBI',kind:'mid-bunk fifth wheel',type:'fw',uvw:11847,gvwr:13980,hitch:1980,len:39.25,sl:9,conf:'v',
  src:['Keystone Cougar 368MBI specs','https://www.keystonerv.com/fifth-wheels/cougar/floorplans/368mbi-fifth-wheel/']}
];
const TBY={};TSIZE.forEach(s=>TBY[s.id]=s);TCAT.forEach(t=>TBY[t.id]=t);
const tTitle=t=>`${t.y} ${t.mk} ${t.md} ${t.fp}`;
const ftIn=f=>{const t=Math.round(num(f)*12);return t?`${Math.floor(t/12)}′${t%12?' '+(t%12)+'″':''}`:'—'};
