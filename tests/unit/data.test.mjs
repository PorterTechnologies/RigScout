// Data integrity: every vehicle, setup, source and trailer record.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const a = load();
const each = fn => { for (const r of a.DB) r.cfg.forEach((c, i) => fn(r, c, i, `${r.id} cfg ${i}`)); };
const CONF = ['v', 'm', 'rep', 'r'];

test('D01 vehicle ids are unique and the list is complete', () => {
  const ids = a.DB.map(r => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 36, `only ${ids.length} records`);
});

test('D02 model years are ordered and plausible', () => {
  for (const r of a.DB) {
    assert.ok(r.y[0] <= r.y[1], r.id);
    assert.ok(r.y[0] >= 1995 && r.y[1] <= 2027, r.id);
  }
});

test('D03 body, axle-help key, rows and seats are valid', () => {
  for (const r of a.DB) {
    assert.ok(a.BODY[r.body], `${r.id} body ${r.body}`);
    assert.ok(a.AX[r.ax], `${r.id} ax ${r.ax}`);
    assert.ok(r.rows >= 2 && r.rows <= 5 && (r.body === 'van' || r.rows <= 3), r.id);
    assert.ok(r.seats[0] >= 5 && r.seats[0] <= r.seats[1] && r.seats[1] <= 15, r.id);
  }
});

test('D04 every confidence tag is one of verified, partly, owner-reported, unverified', () => {
  for (const r of a.DB) for (const k of ['tow', 'pay', 'dims']) assert.ok(CONF.includes(r.conf[k]), `${r.id} ${k}`);
  each((r, c, i, id) => { if (c.c) assert.ok(CONF.includes(c.c), id); });
});

test('D05 every setup has a positive tow rating, a known drive and a known fuel', () => {
  each((r, c, i, id) => {
    assert.ok(Number.isInteger(c.t) && c.t > 0 && c.t <= 40000, `${id} tow ${c.t}`);
    assert.match(c.d, /^(4x2|4x4|RWD|FWD|AWD)(\/(4x2|4x4|AWD))?$/, id);
    assert.ok(['gas', 'diesel', 'hybrid'].includes(c.f || r.f), id);
    assert.ok(c.e && typeof c.e === 'string', id);
  });
});

test('D06 GCWR, when listed, covers the tow rating plus the lightest curb weight', () => {
  each((r, c, i, id) => {
    const curb = c.curb || r.curb;
    if (!c.g) return;
    assert.ok(c.g > c.t, `${id} GCWR ${c.g} under tow ${c.t}`);
    if (curb) assert.ok(c.g >= c.t + curb[0], `${id}: GCWR ${c.g} < tow ${c.t} + curb ${curb[0]}`);
  });
});

test('D07 payload typical never exceeds payload max, for records and setups', () => {
  for (const r of a.DB) assert.ok(r.pay.t > 0 && r.pay.t <= r.pay.m, r.id);
  each((r, c, i, id) => { if (c.pay) assert.ok(c.pay.t > 0 && c.pay.t <= c.pay.m, id); });
});

test('D08 curb weights are ordered and fit under GVWR with the listed payload', () => {
  for (const r of a.DB) {
    if (!r.curb) continue;
    assert.ok(r.curb[0] <= r.curb[1], r.id);
    if (r.gvwr) {
      assert.ok(r.gvwr > r.curb[1], `${r.id} GVWR ${r.gvwr} not above curb`);
      assert.ok(r.pay.m <= r.gvwr - r.curb[0] + 50, `${r.id}: max payload ${r.pay.m} > GVWR ${r.gvwr} − curb ${r.curb[0]}`);
    }
  }
});

test('D09 every record cites at least one source and every source key exists', () => {
  for (const r of a.DB) {
    assert.ok(r.src.length > 0, `${r.id} has no sources`);
    for (const k of r.src) assert.ok(a.SRC[k], `${r.id} cites missing source ${k}`);
  }
});

test('D10 every source has a title and an https link', () => {
  for (const [k, [t, u]] of Object.entries(a.SRC)) {
    assert.ok(t && t.length > 5, k);
    const url = new URL(u);
    assert.equal(url.protocol, 'https:', k);
  }
});

test('D11 a published hitch tongue limit sits between 5% and 15% of the tow rating', () => {
  each((r, c, i, id) => { if (c.tg) assert.ok(c.tg >= c.t * 0.05 && c.tg <= c.t * 0.15, `${id} tg ${c.tg} vs ${c.t}`); });
});

test('D12 no record lists the same setup twice', () => {
  for (const r of a.DB) {
    const k = r.cfg.map(c => [c.e, c.d, c.p, c.a, c.t].join('|'));
    assert.equal(new Set(k).size, k.length, r.id);
  }
});

test('D13 listing-match terms are already normalised', () => {
  for (const r of a.DB) for (const t of [...(r.mm || []), ...(r.mx || [])]) assert.equal(t, a.norm(t), `${r.id} ${t}`);
});

test('D14 axle ratios and MPG triples are well formed', () => {
  each((r, c, i, id) => {
    if (c.a) assert.match(c.a, /^\d\.\d\d(\/\d\.\d\d)*$/, id);
    const m = c.mpg || r.mpg;
    if (m) {
      assert.equal(m.length, 3, id);
      assert.ok(m[2] >= Math.min(m[0], m[1]) && m[2] <= Math.max(m[0], m[1]), `${id} combined MPG outside city/hwy`);
    }
  });
});

test('D15 wheelbase and length are plausible where listed', () => {
  for (const r of a.DB) {
    if (r.wb) assert.ok(r.wb >= 100 && r.wb <= 180, r.id);
    if (r.len) assert.ok(r.len > r.wb, r.id);
  }
});

test('D16 trailer sizes and floorplans are consistent and sourced', () => {
  const ids = [...a.TSIZE, ...a.TCAT].map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of a.TSIZE) assert.ok(s.w > 0 && s.len > 0 && ['tt', 'fw'].includes(s.type) && s.tw >= 5 && s.tw <= 20, s.id);
  for (const t of a.TCAT) {
    assert.ok(t.gvwr > t.uvw, t.id);
    const h = t.hitch / t.uvw;
    assert.ok(h >= 0.05 && h <= 0.2, `${t.id} dry hitch ${h}`);
    assert.equal(new URL(t.src[1]).protocol, 'https:', t.id);
    assert.ok(CONF.includes(t.conf), t.id);
  }
});

test('D17 the 2007–17 Expedition matches Ford’s guides, lower year where they differ', () => {
  const r = a.byId.exp07, at = i => r.cfg[i];
  assert.deepEqual([at(0).t, at(0).g, at(0).tg], [9200, 15000, 910]);
  assert.deepEqual([at(1).t, at(1).g, at(1).tg], [8900, 15000, 910]); // 2010/2012 guides: 8,900
  assert.deepEqual([at(2).t, at(2).g], [6000, 11800]);
  assert.equal(r.conf.tow, 'v');
  assert.ok(r.src.includes('aman08'));
});

test('D18 saved-vehicle keys stay valid: every record still has its first setup', () => {
  for (const r of a.DB) {
    const g = a.getK(a.key(r, 0));
    assert.equal(g.r, r);
    assert.equal(g.i, 0);
  }
});

test('D19 unconfirmed() reports exactly the figures tagged unverified', () => {
  each((r, c, i, id) => {
    const u = a.unconfirmed(r, c);
    assert.equal(u.includes('tow rating'), (c.c || r.conf.tow) === 'r', id);
    assert.equal(u.includes('payload'), r.conf.pay === 'r', id);
  });
});

// ---- Per-trim published ratings (02b_ratings.js, generated from data/research) ----
const rows = () => Object.entries(a.RT).flatMap(([id, L]) => L.map((x, i) => [a.byId[id], x, `${id} rating ${i}`]));

test('D20 every vehicle has its published ratings, and every rating belongs to a vehicle', () => {
  for (const r of a.DB) assert.ok((a.RT[r.id] || []).length >= 2, `${r.id} has no ratings`);
  for (const id of Object.keys(a.RT)) assert.ok(a.byId[id], `ratings for unknown vehicle ${id}`);
  assert.ok(rows().length >= 1500, `only ${rows().length} ratings`);
});

test('D21 rating years sit inside the vehicle’s own years and run forward', () => {
  for (const [r, x, at] of rows()) {
    assert.ok(x.y[0] <= x.y[1], at);
    assert.ok(x.y[0] >= r.y[0] - 1 && x.y[1] <= r.y[1] + 1, `${at} ${x.y} vs ${r.y}`);
  }
});

test('D22 every rating names an engine, a drive, a source that exists and a known confidence', () => {
  for (const [, x, at] of rows()) {
    assert.ok(x.e && x.d, at);
    assert.ok(a.SRC[x.s], `${at} cites ${x.s}`);
    assert.match(a.SRC[x.s][1], /^https:\/\//, at);
    assert.ok(['v', 'm'].includes(x.c), at);
  }
});

test('D23 every rating has a tow or fifth-wheel figure, and every figure is a plausible weight', () => {
  for (const [, x, at] of rows()) {
    assert.ok(x.t > 0 || x.fw > 0 || x.gn > 0, at);
    for (const k of ['t', 'fw', 'gn', 'g', 'gv', 'pm', 'tg', 'tgn']) {
      assert.ok(Number.isInteger(x[k]) && x[k] >= 0 && x[k] <= 40000, `${at} ${k}=${x[k]}`);
    }
  }
});

test('D24 GCWR always exceeds the trailer rating, and GVWR always exceeds max payload', () => {
  for (const [, x, at] of rows()) {
    if (x.g) assert.ok(x.g > Math.max(x.t, x.fw, x.gn), `${at} GCWR ${x.g}`);
    if (x.gv && x.pm) assert.ok(x.gv > x.pm, `${at} GVWR ${x.gv} payload ${x.pm}`);
  }
});

test('D25 hitch tongue limits stay between 5% and 30% of the conventional rating', () => {
  for (const [, x, at] of rows()) {
    if (x.tg && x.t) assert.ok(x.tg >= x.t * 0.05 && x.tg <= x.t * 0.30, `${at} ${x.tg}/${x.t}`);
    if (x.tg && x.tgn) assert.ok(x.tgn <= x.tg, `${at} no-WD ${x.tgn} over WD ${x.tg}`);
  }
});

test('D26 fifth-wheel and gooseneck ratings appear only on pickups', () => {
  for (const [r, x, at] of rows()) if (x.fw || x.gn) assert.ok(a.isTruck(r), at);
});

test('D27 each headline setup sits at or below a published rating for the same engine and drive', () => {
  // The headline setups take the lower year where guides differ, so none may beat every published row.
  const eng = s => (String(s).match(/\d\.\d/) || [''])[0];
  const drv = s => String(s).toLowerCase().replace('2wd', '4x2').replace('4wd', '4x4');
  for (const id of ['exp07', 'exp18', 'tahoe15', 'sub21', 'f150_21', 'silv19', 'pac17', 'wag22']) {
    const r = a.byId[id];
    for (const c of r.cfg) {
      const same = a.RT[id].filter(x => eng(x.e) === eng(c.e) && drv(c.d).split('/').some(d => drv(x.d).includes(d)) && x.t);
      if (!same.length) continue;
      assert.ok(c.t <= Math.max(...same.map(x => x.t)), `${id} ${c.e} ${c.d} ${c.t}`);
    }
  }
});
