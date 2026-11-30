// Rendered HTML: result cards, the scale ticket, specs and sources, listing links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const a = load();
const item = id => { a.reset(); a.S.F.all = 1; return a.evalAll().find(x => x.r.id === id); };

// No record is left with an unconfirmed payload, so these use a copy of one marked unconfirmed.
const unconfCopy = id => { const r = a.byId[id]; return { ...r, conf: { ...r.conf, pay: 'r' } }; };

test('R01 cards flag an unconfirmed payload and leave sourced ones alone', () => {
  const x = item('sienna21'), r = unconfCopy('sienna21');
  const card = a.cardHTML({ ...x, r, best: { ...x.best, r } });
  assert.match(card, /class="unconf"/);
  assert.match(card, /Unconfirmed payload\./);
  assert.match(card, /door-jamb Tire and Loading label/);
  assert.doesNotMatch(a.cardHTML(item('seq23')), /class="unconf"/);
  assert.doesNotMatch(a.cardHTML(item('sienna21')), /class="unconf"/);
});

test('R02 a setup with an unverified tow rating says so, even when the record is verified', () => {
  a.reset();
  // A copy of a verified record with one setup marked unverified.
  const src = a.byId.silv19;
  assert.equal(src.conf.tow, 'v');
  const r = { ...src, cfg: src.cfg.map(x => ({ ...x })) }, c = r.cfg[1];
  c.c = 'r';
  const html = a.ticketHTML(a.ev(r, c, a.S.P));
  assert.match(html, /Unconfirmed tow rating\./);
  assert.match(html, /window sticker or owner’s manual/);
});

test('R03 door-sticker payload and tow figures replace the unconfirmed warning on the ticket', () => {
  a.reset();
  const r = unconfCopy('sienna21'), c = r.cfg[0];
  const ov = { pay: 1250, t: c.t };
  assert.doesNotMatch(a.ticketHTML(a.ev(r, c, a.S.P, ov), ov), /class="unconf"/);
  assert.match(a.ticketHTML(a.ev(r, c, a.S.P, { pay: 1250 }), { pay: 1250 }), /class="unconf"/);
});

test('R04 the ticket carries the tongue-weight advice for a light tongue', () => {
  a.reset();
  a.S.P.twPct = 8;
  const r = a.byId.exp07;
  const html = a.ticketHTML(a.ev(r, r.cfg[0], a.S.P));
  assert.match(html, /Tongue is 8% of the trailer, under the 10% minimum: expect sway/);
  a.S.P.twPct = 12;
  assert.doesNotMatch(a.ticketHTML(a.ev(r, r.cfg[0], a.S.P)), /expect sway/);
});

test('R05 the specs panel links every source and lists every setup', () => {
  a.reset();
  for (const r of a.DB) {
    const html = a.specsHTML(r);
    const links = [...html.matchAll(/<li><a href="(https:[^"]+)">/g)].map(m => m[1]);
    assert.equal(links.length, r.src.length, r.id);
    assert.equal((html.match(/data-act="sel"/g) || []).length, r.cfg.length, r.id);
  }
});

test('R06 listing links carry ZIP, radius, price and miles, and drop a bad ZIP or Craigslist site', () => {
  a.reset();
  Object.assign(a.S.L, { zip: '62704', rad: 200, price: 30000, miles: 120000, cl: 'springfieldil' });
  let html = a.linksHTML(a.byId.exp07);
  assert.match(html, /cars\.com[^"]*zip=62704&amp;maximum_distance=200&amp;list_price_max=30000&amp;mileage_max=120000/);
  assert.match(html, /https:\/\/springfieldil\.craigslist\.org\//);
  assert.match(html, /year_min=2007&amp;year_max=2017/);
  Object.assign(a.S.L, { zip: '6270', cl: 'evil.com/x' });
  html = a.linksHTML(a.byId.exp07);
  assert.doesNotMatch(html, /zip=/);
  assert.doesNotMatch(html, /craigslist/);
  for (const m of html.matchAll(/href="([^"]+)"/g)) assert.ok(m[1].startsWith('https://'), m[1]);
});

test('R07 every card shows confidence tags and a verdict', () => {
  a.reset(); a.S.F.all = 1;
  for (const x of a.evalAll()) {
    const html = a.cardHTML(x);
    assert.match(html, /Data: tow <span class="cf (v|m|rep|r)">/, x.r.id);
    assert.match(html, /<span class="vd (fit|tight|over)">/, x.r.id);
  }
});

test('R08 seat text explains captain’s chairs and the front bench', () => {
  assert.equal(a.seatTxt(a.byId.exp07), '7–8');
  assert.equal(a.seatTxt(a.byId.f150_21), '5–6 (6 with front bench)');
  assert.equal(a.seatTxt(a.byId.nv3500), '12');
});

test('R09 the specs panel lists every published rating with a verdict, figures and its source', () => {
  a.reset();
  for (const r of a.DB) {
    const html = a.specsHTML(r), L = a.RT[r.id];
    assert.match(html, new RegExp(`Every published rating <span class="dim">\\(${L.length}\\)`), r.id);
    const body = html.slice(html.indexOf('<div class="rt"'));
    assert.equal((body.match(/<tr><td>/g) || []).length, L.length, r.id);
    assert.equal((body.match(/class="vd (fit|tight|over)"/g) || []).length, L.length, r.id);
    assert.ok(body.includes(a.SRC[L[0].s][1].replace(/&/g, '&amp;')), r.id);
  }
});

test('R10 the year and engine filters narrow the ratings and say when nothing matches', () => {
  a.reset();
  const r = a.byId.f150_21, all = a.RT.f150_21;
  const y = a.ratingList(r, 2021, ''), e = a.ratingList(r, 0, all[0].e), both = a.ratingList(r, 2021, all[0].e);
  assert.ok(y.length > 0 && y.length < all.length);
  assert.ok(y.every(x => x.y[0] <= 2021 && 2021 <= x.y[1]));
  assert.ok(e.every(x => x.e === all[0].e));
  assert.ok(both.length <= Math.min(y.length, e.length));
  assert.match(a.ratingRows(r, a.ratingList(r, 1999, '')), /No published rating matches/);
});

test('R11 a rating row scores the rig with its own tow, GCWR, tongue and printed payload', () => {
  a.reset();
  const r = a.byId.silv2500_20, x = a.RT.silv2500_20.find(z => z.pm && z.g && z.fw);
  const c = a.rtCfg(r, x);
  assert.deepEqual([c.t, c.g, c.fw, c.pay.m], [x.t, x.g, x.fw, x.pm]);
  assert.ok(c.pay.t <= c.pay.m);
  const f = a.RT.f150_15.find(z => z.tg > z.t * 0.15);
  assert.equal(a.rtCfg(a.byId.f150_15, f).tg, Math.round(f.t * 0.15)); // receiver limit capped at 15%
  a.S.P.trailer = x.t + 500;
  assert.match(a.ratingRows(r, [x]), /class="vd over"/);
  a.S.P.occ = [{ n: 'Driver', w: 190, kid: 0 }, { n: 'Passenger', w: 150, kid: 0 }];
  a.S.P.trailer = 4000;
  assert.doesNotMatch(a.ratingRows(r, [x]), /class="vd over"/);
});

test('R12 rating text and source titles are escaped before they reach the page', () => {
  a.reset();
  const r = a.byId.exp07, x = { ...a.RT.exp07[0], e: '<img src=x onerror=alert(1)>', nt: '"><script>x</script>' };
  const html = a.ratingRows(r, [x]);
  assert.doesNotMatch(html, /<img|<script/);
  assert.match(html, /&lt;img/);
});
