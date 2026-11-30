// Tow math: payload, tongue and pin weight, tow rating, hitch limit, GCWR, seating, wheelbase.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const a = load();
const fresh = over => { a.reset(); Object.assign(a.S.P, over || {}); return a.S.P; };
const ev = (id, i, over, ov) => { const P = fresh(over); const r = a.byId[id]; return a.ev(r, r.cfg[i], P, ov); };
const kinds = e => Array.from(e.reasons, x => x.k);

test('E01 default family and 8,500-lb trailer on a 2008 Expedition 4x2 HD tow package', () => {
  const e = ev('exp07', 0);
  assert.equal(e.ow, 600);
  assert.equal(e.tw, 1020); // 12% of 8,500
  assert.equal(e.used, 600 + 150 + 100 + 1020);
  assert.equal(e.cap, 1500);
  assert.equal(e.margin, -370);
  assert.equal(e.v, 'over');
  assert.deepEqual(kinds(e).slice(0, 3).sort(), ['gcwr', 'pay', 'tg']);
  assert.equal(e.tgLim, 910);
  assert.equal(e.tgAssumed, false);
  assert.equal(e.gcw, 6000 + 850 + 8500);
  assert.equal(e.gm, 15000 - 15350);
});

test('E02 with no trailer only payload and seating count', () => {
  const e = ev('exp07', 0, { trailer: 0 });
  assert.equal(e.tw, 0);
  assert.equal(e.towPct, 0);
  assert.equal(e.used, 850);
  assert.equal(e.v, 'fit');
  assert.deepEqual(kinds(e), []);
});

test('E03 a measured tongue weight overrides the percentage', () => {
  const e = ev('exp07', 0, { twLb: 760 });
  assert.equal(e.tw, 760);
  assert.equal(e.used, 850 + 760);
});

test('E04 a fifth wheel uses a 20% pin weight and needs a pickup bed', () => {
  const suv = ev('exp07', 0, { type: 'fw', trailer: 10000 });
  assert.equal(suv.tw, 2000);
  assert.ok(kinds(suv).includes('fw'));
  assert.ok(!kinds(suv).includes('tg'), 'pin weight is not checked against a receiver limit');
  const truck = ev('ram2500_19', 1, { type: 'fw', trailer: 10000 });
  assert.ok(!kinds(truck).includes('fw'));
  assert.ok(truck.score > suv.score);
});

test('E05 tow use over the guideline is tight and over the rating is over', () => {
  const tight = ev('exp07', 0, { trailer: 7800, twLb: 500 });
  assert.equal(tight.reasons.find(x => x.k === 'tow').s, 1);
  const over = ev('exp07', 0, { trailer: 9500, twLb: 500 });
  const r = over.reasons.find(x => x.k === 'tow');
  assert.equal(r.s, 2);
  assert.match(r.m, /103% of the 9,200 lb rating/);
  const easy = ev('exp07', 0, { trailer: 5000 });
  assert.ok(!kinds(easy).includes('tow'));
});

test('E06 the hitch tongue limit falls back to a percentage of the tow rating', () => {
  const e = ev('tahoe15', 0, { tgPct: 10 });
  assert.equal(e.tgAssumed, true);
  assert.equal(e.tgLim, 850);
  const e2 = ev('tahoe15', 0, { tgPct: 12 });
  assert.equal(e2.tgLim, 1020);
  const arm = ev('armada17', 0);
  assert.equal(arm.tgLim, 850);
  assert.equal(arm.tgAssumed, false);
});

test('E07 combined weight is checked against GCWR when one is on file', () => {
  const e = ev('exp07', 2, { trailer: 4500 });
  assert.equal(e.g, 11800);
  assert.equal(e.gcw, 6000 + 850 + 4500);
  assert.ok(e.gm > 0);
  const none = ev('tell20', 0, { trailer: 4500 });
  assert.equal(none.g, null);
  assert.equal(none.gm, null);
  assert.ok(!kinds(none).includes('gcwr'));
});

test('E08 best-case uses the max payload and the lightest curb weight', () => {
  const typ = ev('exp07', 0), best = ev('exp07', 0, { best: 1 });
  assert.equal(best.cap, 1851);
  assert.equal(best.cw, 5500);
  assert.equal(typ.cw, 6000);
  assert.equal(best.margin - typ.margin, 351);
});

test('E09 door-sticker numbers override the averages', () => {
  const e = ev('exp07', 0, {}, { pay: 1712, t: 8900, g: 14500, gvwr: 7400, tg: 1100 });
  assert.equal(e.cap, 1712);
  assert.equal(e.t, 8900);
  assert.equal(e.g, 14500);
  assert.equal(e.tgLim, 1100);
  assert.equal(e.cw, 7400 - 1712);
  assert.ok(!kinds(e).includes('tg'));
});

test('E10 seating: too many people, kids in front, and the front-middle seat', () => {
  const crowd = ev('tell20', 0, { trailer: 0, occ: Array.from({ length: 9 }, () => ({ n: 'A', w: 100, kid: 0 })) });
  assert.match(crowd.reasons[0].m, /Seats 8; you need 9/);
  const kids = ev('f150_21', 0, { trailer: 0, occ: [{ w: 190 }, { w: 90, kid: 1 }, { w: 80, kid: 1 }, { w: 70, kid: 1 }, { w: 60, kid: 1 }] });
  assert.match(kids.reasons[0].m, /4 kids under 13 need back seats; it has 3/);
  assert.equal(kids.v, 'over');
  const six = ev('f150_21', 0, { trailer: 0, occ: Array.from({ length: 6 }, () => ({ w: 100, kid: 0 })) });
  assert.equal(six.reasons.find(x => x.k === 'seat').s, 1);
});

test('E11 negative weights can never shrink the payload used', () => {
  const base = ev('exp07', 0, { trailer: 0 });
  const neg = ev('exp07', 0, { trailer: 0, cargo: -500, hitch: -100, acc: -50, occ: [{ w: -190 }, { w: 150 }] });
  assert.equal(neg.used, 150);
  assert.ok(neg.used <= base.used);
  const tw = ev('exp07', 0, { twLb: -300 });
  assert.equal(tw.tw, 1020, 'a negative measured tongue falls back to the percentage');
});

test('E12 less than 5% of payload left is tight, not fit', () => {
  const e = ev('exp07', 0, { trailer: 0, cargo: 150 + 1500 - 850 - 40 });
  assert.equal(e.margin, 40);
  assert.equal(e.v, 'tight');
  assert.match(e.reasons[0].m, /Only 40 lb of payload left/);
});

test('E13 wheelbase rule of thumb: 110 in plus 4 in per foot of trailer over 20 ft', () => {
  const e = ev('tell20', 0, { trailer: 3000, tlen: 30 });
  const r = e.reasons.find(x => x.k === 'wb');
  assert.ok(r, 'a 114-in wheelbase is short for a 30-ft trailer');
  assert.match(r.m, /rule of thumb 150 in/);
  const short = ev('tell20', 0, { trailer: 3000, tlen: 0 });
  assert.ok(!kinds(short).includes('wb'), 'no length, no wheelbase check');
});

test('E14 tongue advice flags a bumper-pull under 10% or over 15%', () => {
  assert.equal(a.tongueAdvice(fresh({ twPct: 12 })), null);
  assert.equal(a.tongueAdvice(fresh({ twPct: 8 })).k, 'twlow');
  assert.equal(a.tongueAdvice(fresh({ twPct: 16 })).k, 'twhigh');
  assert.equal(a.tongueAdvice(fresh({ twLb: 1400 })).k, 'twhigh'); // 16.5% of 8,500
  assert.match(a.tongueAdvice(fresh({ twLb: 700 })).m, /8\.2% of the trailer/);
  assert.equal(a.tongueAdvice(fresh({ type: 'fw', twPct: 8 })), null);
  assert.equal(a.tongueAdvice(fresh({ trailer: 0 })), null);
  assert.equal(a.tongueAdvice(fresh({ tpick: 's-boat', twPct: 8, trailer: 4000 })), null);
  assert.equal(a.tongueAdvice(fresh({ tpick: 's-boat', twLb: 150, trailer: 4000 })).k, 'twlow');
});

test('E15 the verdict is the worst reason and better() ranks fit, tight, over', () => {
  const list = a.DB.flatMap(r => r.cfg.map(c => { a.reset(); return a.ev(r, c, a.S.P); }));
  for (const e of list) {
    const worst = e.reasons.reduce((m, x) => Math.max(m, x.s), 0);
    assert.equal(e.v, ['fit', 'tight', 'over'][worst]);
  }
  const sorted = [...list].sort(a.better);
  const rank = { fit: 0, tight: 1, over: 2 };
  for (let i = 1; i < sorted.length; i++) assert.ok(rank[sorted[i - 1].v] <= rank[sorted[i].v]);
});

test('E16 a heavier trailer never improves the outcome', () => {
  for (const r of a.DB) {
    const c = r.cfg[0];
    const lo = (a.reset(), Object.assign(a.S.P, { trailer: 4000 }), a.ev(r, c, a.S.P));
    const hi = (a.reset(), Object.assign(a.S.P, { trailer: 9000 }), a.ev(r, c, a.S.P));
    assert.ok(hi.margin <= lo.margin && hi.score <= lo.score, r.id);
  }
});

test('E17 a fifth-wheel trailer is scored against the fifth-wheel rating when one is published', () => {
  const r = a.byId.silv2500_20, c = { ...r.cfg[1], fw: 11530 };
  const P = fresh({ type: 'fw', trailer: 12000 });
  const e = a.ev(r, c, P);
  assert.equal(e.t, 11530);
  assert.ok(Array.from(e.reasons, x => x.k).includes('tow'));
  const bp = a.ev(r, c, fresh({ type: 'tt', trailer: 12000 }));
  assert.equal(bp.t, c.t);
});
