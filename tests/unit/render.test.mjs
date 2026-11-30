// Rendered HTML: result cards, the scale ticket, specs and sources, listing links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const a = load();
const item = id => { a.reset(); a.S.F.all = 1; return a.evalAll().find(x => x.r.id === id); };

test('R01 cards flag an unconfirmed payload and leave sourced ones alone', () => {
  const open = a.DB.find(r => r.conf.pay === 'r');
  assert.ok(open, 'at least one record still has an unconfirmed payload');
  const card = a.cardHTML(item(open.id));
  assert.match(card, /class="unconf"/);
  assert.match(card, /Unconfirmed payload\./);
  assert.match(card, /door-jamb Tire and Loading label/);
  assert.doesNotMatch(a.cardHTML(item('seq23')), /class="unconf"/);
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
  const r = a.DB.find(x => x.conf.pay === 'r'), c = r.cfg[0];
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
