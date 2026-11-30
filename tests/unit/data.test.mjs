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

test('D17 the 2007–17 Expedition matches Ford’s 2008 owner guide', () => {
  const r = a.byId.exp07, at = i => r.cfg[i];
  assert.deepEqual([at(0).t, at(0).g, at(0).tg], [9200, 15000, 910]);
  assert.deepEqual([at(1).t, at(1).g, at(1).tg], [9000, 15000, 910]);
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
