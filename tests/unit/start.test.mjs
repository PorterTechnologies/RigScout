// Start page: what you tow, then the vehicle you want.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const a = load();
const fresh = () => { a.reset(); return a.S; };
const ids = () => Array.from(a.evalAll(), x => x.r.id);

test('S01 every tow choice offers real sizes, and the trailer kinds cover the common cases', () => {
  const kinds = a.TOWK.map(t => t.k);
  for (const k of ['tt', 'fw', 'pop', 'toy', 'boat', 'util', 'car', 'horse', 'none']) assert.ok(kinds.includes(k), k);
  for (const t of a.TOWK) {
    for (const id of t.sizes) assert.ok(a.TSIZE.some(s => s.id === id), `${t.k}: ${id}`);
    if (t.k !== 'none') assert.ok(t.sizes.includes(t.def), t.k);
  }
  // Every typical size belongs to exactly one tow choice.
  for (const s of a.TSIZE) assert.equal(a.TOWK.filter(t => t.sizes.includes(s.id)).length, 1, s.id);
});

test('S02 picking a travel trailer sets the rig from its typical size and the tow-rating floor', () => {
  const S = fresh();
  a.setTow('tt');
  assert.equal(S.start.tow, 'tt');
  assert.equal(S.start.size, 's-mid');
  assert.equal(S.P.trailer, 6500);
  assert.equal(S.P.type, 'tt');
  assert.equal(S.P.tlen, 26);
  assert.equal(S.P.twPct, 12);
  assert.equal(S.P.tname, 'travel trailer');
  assert.equal(S.F.towAuto, 1);
  assert.equal(a.minTow(), 6500);
  a.setTow('tt', 's-bigbunk');
  assert.equal(S.P.trailer, 10500);
  assert.equal(a.minTow(), 10500);
  // A size from another kind falls back to the kind's own default.
  a.setTow('tt', 's-fw');
  assert.equal(S.start.size, 's-mid');
});

test('S03 the tow-rating floor rounds the trailer up to the next 500 lb and follows later weight changes', () => {
  assert.equal(a.minTowFor(0), 0);
  assert.equal(a.minTowFor(-50), 0);
  assert.equal(a.minTowFor(3300), 3500);
  assert.equal(a.minTowFor(3500), 3500);
  assert.equal(a.minTowFor('7,001'), 7500);
  const S = fresh();
  a.setTow('boat');
  S.P.trailer = 5200;
  assert.equal(a.minTow(), 5500);
  // Only the setups rated for it stay; a 3,500-lb minivan drops out.
  const list = a.evalAll();
  assert.ok(list.length > 0);
  for (const x of list) for (const e of x.all) assert.ok(e.c.t >= 5500, x.r.id);
  assert.ok(!ids().includes('sienna21'));
  S.F.towAuto = 0; S.F.tow = 0;
  assert.ok(ids().includes('sienna21'));
});

test('S04 a fifth wheel keeps the search to pickups and switching away gives the other types back', () => {
  const S = fresh();
  a.setTow('fw');
  assert.equal(S.P.type, 'fw');
  assert.equal(S.P.trailer, 12500);
  assert.deepEqual(plain(S.F.bodies).sort(), ['hdtruck', 'truck']);
  assert.ok(a.evalAll().every(x => a.PICKUPS.includes(x.r.body)));
  a.toggleType('suv');
  assert.deepEqual(plain(S.F.bodies).sort(), ['hdtruck', 'truck'], 'no SUV for a fifth wheel');
  a.setTow('tt');
  assert.deepEqual(plain(S.F.bodies), []);
  // A pickup type the visitor chose on purpose stays.
  S.F.bodies = ['hdtruck'];
  a.setTow('fw');
  assert.deepEqual(plain(S.F.bodies), ['hdtruck']);
  a.setTow('tt');
  assert.deepEqual(plain(S.F.bodies), ['hdtruck']);
});

test('S05 nothing to tow clears the trailer and the tow-rating floor', () => {
  const S = fresh();
  a.setTow('car');
  S.P.twLb = 900;
  a.setTow('none');
  assert.equal(S.P.trailer, 0);
  assert.equal(S.P.twLb, 0);
  assert.equal(S.P.tpick, '');
  assert.equal(S.F.towAuto, 0);
  assert.equal(a.minTow(), 0);
  assert.equal(a.evalAll().length, a.DB.length);
});

test('S06 a boat keeps its lighter tongue and the boat tongue floor', () => {
  const S = fresh();
  a.setTow('boat');
  assert.equal(S.P.tpick, 's-boat');
  assert.equal(S.P.twPct, 8);
  assert.equal(a.tongueAdvice(S.P), null);
});

test('S07 riders by count keep weights already entered and add sample weights for new people', () => {
  const S = fresh();
  S.P.occ[0].w = 222;
  a.setRiders(1, 1);
  assert.deepEqual(plain(S.P.occ), [{ n: 'Adult', w: 222, kid: 0 }, { n: 'Child', w: 90, kid: 1 }]);
  a.setRiders(3, 0);
  assert.equal(S.P.occ.length, 3);
  assert.equal(S.P.occ[0].w, 222);
  assert.ok(S.P.occ.every(o => !o.kid && o.w > 0));
  a.setRiders(0, -2);
  assert.equal(S.P.occ.length, 1, 'at least one driver');
  a.setRiders(10, 10);
  assert.equal(S.P.occ.length, 15, 'capped at 15 people');
});

test('S08 make and model narrow the list, badge twins included', () => {
  const S = fresh();
  assert.ok(a.makeList().includes('GMC') && a.makeList().includes('Hyundai') && a.makeList().includes('Toyota'));
  S.F.mk = 'Toyota';
  assert.ok(ids().length >= 4 && a.evalAll().every(x => a.makes(x.r).includes('Toyota')));
  S.F.mk = 'GMC';
  assert.ok(ids().includes('tahoe21') && ids().includes('silv19'));
  S.F.md = 'GMC|Yukon';
  assert.deepEqual(ids().sort(), ['tahoe15', 'tahoe21']);
  S.F.mk = ''; S.F.md = 'Ford|Expedition';
  assert.deepEqual(ids().sort(), ['exp07', 'exp18', 'exp22']);
});

test('S09 the model list follows the chosen make and vehicle types, one entry per name', () => {
  const S = fresh();
  const all = a.modelList(S.F);
  assert.equal(new Set(all.map(m => m[0])).size, all.length);
  S.F.mk = 'Chevrolet';
  const chev = a.modelList(S.F);
  assert.ok(chev.every(([v]) => v.startsWith('Chevrolet|')));
  assert.ok(chev.some(([, l]) => l === 'Tahoe'));
  S.F.bodies = ['truck'];
  assert.deepEqual(plain(a.modelList(S.F)).map(m => m[1]), ['Silverado 1500 Crew Cab']);
  // Picking a fifth wheel drops a model that no longer fits the types.
  S.F.mk = 'Ford'; S.F.bodies = []; S.F.md = 'Ford|Expedition';
  a.setTow('fw');
  assert.equal(S.F.md, '');
});

test('S10 each vehicle type reports its strongest published rating', () => {
  for (const [b] of a.VTYPE) assert.ok(a.typeMax(b) >= 3500, b);
  assert.ok(a.typeMax('hdtruck') > a.typeMax('truck'));
  assert.ok(a.typeMax('minivan') < 5000);
});

test('S11 a rig saved before the start page fills in what it tows', () => {
  for (const [P, k, size] of [
    [{ trailer: 0 }, 'none', ''],
    [{ trailer: 4000, tpick: 's-boat' }, 'boat', 's-boat'],
    [{ trailer: 13980, tpick: 'kc368mbi-23', type: 'fw' }, 'fw', ''],
    [{ trailer: 3263, tpick: 'fs228d-23' }, 'pop', ''],
    [{ trailer: 8500, tpick: 'jf265th-26' }, 'toy', ''],
    [{ trailer: 9000, tpick: '', type: 'fw' }, 'fw', ''],
    [{ trailer: 8500, tpick: '', type: 'tt' }, 'tt', ''],
  ]) assert.deepEqual(plain(a.towKindOf(P)), { k, size }, JSON.stringify(P));
  const b = load({ storage: { 'rigscout.v1': JSON.stringify({ P: { trailer: 4000, tpick: 's-boat' } }) } });
  assert.equal(b.startState().tow, 'boat');
  assert.equal(b.S.done, 0, 'they still see the start page once');
  // A first visit (nothing stored) starts with nothing picked.
  const c = load();
  assert.equal(c.startState().tow, '');
});

test('S12 the start page count says how many fit and how many the choices leave out', () => {
  fresh();
  a.setTow('none');
  assert.match(a.startCountText(a.evalAll()), /^\d+ vehicles fit and \d+ (is|are) tight with these answers\.$/);
  a.S.F.mk = 'Kia';
  assert.match(a.startCountText(a.evalAll()), /^1 vehicle fits and 0 are tight with these answers; \d+ are left out by your choices\.$/);
  a.S.F.mk = 'Nope';
  assert.match(a.startCountText(a.evalAll()), /^Nothing matches/);
});
