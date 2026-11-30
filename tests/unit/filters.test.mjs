// Saved state, filters, sorting and the headline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const a = load();
const run = F => { a.reset(); Object.assign(a.S.F, F || {}); return a.evalAll(); };
const ids = list => Array.from(list, x => x.r.id);

test('F01 with default filters every vehicle is evaluated with its best setup', () => {
  const list = run();
  assert.equal(list.length, a.DB.length);
  for (const x of list) for (const e of x.all) assert.ok(a.better(x.best, e) <= 0, x.r.id);
});

test('F02 body-type chips narrow the list', () => {
  const list = run({ bodies: ['van'] });
  assert.ok(list.length >= 3);
  assert.ok(list.every(x => x.r.body === 'van'));
});

test('F03 a model-year range keeps every generation that overlaps it', () => {
  const list = run({ y0: 2008, y1: 2008 });
  assert.ok(ids(list).includes('exp07'));
  assert.ok(!ids(list).includes('exp18'));
  assert.ok(list.every(x => x.r.y[0] <= 2008 && x.r.y[1] >= 2008));
});

test('F04 search matches every word, ignores case and finds badge-twins', () => {
  assert.ok(ids(run({ q: 'YUKON' })).includes('tahoe21'));
  assert.deepEqual(ids(run({ q: 'Expedition 5.4L' })), ['exp07']);
  assert.deepEqual(ids(run({ q: 'expedition minivan' })), []);
  assert.ok(ids(run({ q: 'cummins' })).includes('ram2500_19'));
});

test('F05 fuel boxes drop setups and vehicles with nothing left', () => {
  const list = run({ fuel: { gas: 0, diesel: 1, hybrid: 0 } });
  assert.ok(list.length > 0);
  for (const x of list) for (const e of x.all) assert.equal(e.c.f || x.r.f, 'diesel', x.r.id);
});

test('F06 4WD/AWD only keeps four-wheel and all-wheel setups', () => {
  for (const x of run({ awd: 1 })) for (const e of x.all) assert.match(e.c.d, /4x4|AWD/, x.r.id);
});

test('F07 a minimum tow rating hides weaker setups', () => {
  const list = run({ tow: 10000 });
  assert.ok(list.length > 0);
  for (const x of list) for (const e of x.all) assert.ok(e.c.t >= 10000, x.r.id);
  assert.ok(!ids(list).includes('tell20'));
});

test('F08 every sort orders the list the way its label says', () => {
  const list = run();
  const by = s => [...list].sort(a.SORTS[s]);
  const pay = by('pay').map(x => x.best.margin);
  assert.deepEqual(pay, [...pay].sort((x, y) => y - x));
  const tow = by('tow').map(x => x.best.towPct);
  assert.deepEqual(tow, [...tow].sort((x, y) => x - y));
  const yr = by('year').map(x => x.r.y[1]);
  assert.deepEqual(yr, [...yr].sort((x, y) => y - x));
  const fit = by('fit').map(x => ({ fit: 0, tight: 1, over: 2 })[x.best.v]);
  assert.deepEqual(fit, [...fit].sort((x, y) => x - y));
  for (const s of Object.keys(a.SORTS)) assert.equal(by(s).length, list.length, s);
});

test('F09 captain’s-chairs filter keeps only vehicles that offer them and counts their seats', () => {
  const list = run({ cap: 1 });
  assert.ok(list.every(x => x.r.cap));
  const e = list.find(x => x.r.id === 'exp07').best;
  assert.ok(e.reasons.every(r => !/Seats 8/.test(r.m)));
});

test('F10 the headline reads correctly for many, one and none', () => {
  let [h] = a.headline(run());
  assert.match(h, /^(\d+ of \d+ rigs? carr(y|ies)|Nothing carries|None of \d+ rigs) .*6 people and the 8,500-lb trailer/, h);
  a.reset(); a.S.P.trailer = 0; a.S.F.q = 'grand wagoneer';
  [h] = a.headline(a.evalAll());
  assert.equal(h, '1 of 1 rigs carries 6 people comfortably');
  [h] = a.headline([]);
  assert.equal(h, 'No vehicles match these filters');
});

test('F11 corrupt saved state falls back to defaults', () => {
  const b = load({ storage: { 'rigscout.v1': '{not json' } });
  assert.deepEqual(plain(b.S), plain(b.DEF));
});

test('F12 old or partial saved state is merged over the defaults', () => {
  const b = load({ storage: { 'rigscout.v1': JSON.stringify({ P: { trailer: 5200, occ: [{ n: 'Me', w: 200, kid: 0 }] }, F: { fuel: { diesel: 0 } } }) } });
  assert.equal(b.S.P.trailer, 5200);
  assert.equal(b.S.P.twPct, 12);
  assert.equal(b.S.P.occ.length, 1);
  assert.deepEqual(plain(b.S.F.fuel), { gas: 1, diesel: 0, hybrid: 1 });
  assert.deepEqual(plain(b.S.saved), []);
});

test('F13 save writes the whole state with a timestamp under rigscout.v1', () => {
  const b = load();
  b.S.P.trailer = 6100;
  b.save(false);
  const raw = JSON.parse(b.store.get('rigscout.v1'));
  assert.equal(raw.P.trailer, 6100);
  assert.ok(raw.ts > 0);
});

test('F14 getK rejects unknown keys and repairs an out-of-range setup index', () => {
  assert.equal(a.getK('nope:0'), null);
  assert.equal(a.getK(''), null);
  assert.equal(a.getK(undefined), null);
  assert.equal(a.getK('exp07:99').i, 0);
  assert.equal(a.getK('exp07:1').c.t, 9000);
});
