// NHTSA vPIC lookups and trailer decodes, with the network faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const ok = results => async () => ({ ok: true, status: 200, json: async () => ({ Results: results }) });

test('N01 a lookup asks NHTSA once per VIN, without cookies or referrer', async () => {
  const calls = [];
  const a = load({ fetch: async (url, opt) => { calls.push([url, opt]); return ok([{ Make: 'FORD' }])(); } });
  const v = '1FMJU1JT0KEA12345';
  assert.equal((await a.vpic(v)).Make, 'FORD');
  assert.equal((await a.vpic(v)).Make, 'FORD');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${v}?format=json`);
  assert.equal(calls[0][1].credentials, 'omit');
  assert.equal(calls[0][1].referrerPolicy, 'no-referrer');
  assert.ok(calls[0][1].signal, 'the request can time out');
});

test('N02 an HTTP error is reported with its status', async () => {
  const a = load({ fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }) });
  await assert.rejects(a.vpic('1FMJU1JT0KEA12345'), e => e.message === 'NHTSA answered 503');
  assert.equal(a.netErr(new Error('NHTSA answered 503')), 'NHTSA answered 503');
});

test('N03 an empty or malformed answer is an error, not a blank result', async () => {
  for (const body of [{ Results: [] }, {}, { Results: ['x'] }]) {
    const a = load({ fetch: async () => ({ ok: true, json: async () => body }) });
    await assert.rejects(a.vpic('1FMJU1JT0KEA12345'), /NHTSA sent no result/);
  }
});

test('N04 network failures are explained in plain words', async () => {
  const a = load();
  await assert.rejects(a.vpic('1FMJU1JT0KEA12345'));
  assert.equal(a.netErr({ name: 'AbortError' }), 'it took too long');
  assert.equal(a.netErr(new TypeError('Failed to fetch')), 'the request was blocked or offline');
  assert.equal(a.netErr(null), 'the request was blocked or offline');
});

test('N05 trailer decodes: bumper-pull vs fifth wheel, length sanity, GVWR class', () => {
  const a = load();
  const tt = a.trailerFacts({ Make: 'FOREST RIVER, INC.', Model: 'Wildwood', ModelYear: '2022', VehicleType: 'TRAILER', TrailerType: 'Ball Type Pull', TrailerLength: '33', GVWR: 'Class 2H: 9,001 - 10,000 lb (4,082 - 4,536 kg)' }, 'V', true);
  assert.equal(tt.isTrailer, true);
  assert.equal(tt.fw, false);
  assert.equal(tt.len, 33);
  assert.equal(tt.make, 'Forest River');
  assert.equal(tt.gv.hi, 10000);
  const fw = a.trailerFacts({ VehicleType: 'TRAILER', TrailerType: 'Fifth Wheel', TrailerLength: '400' }, 'V', true);
  assert.equal(fw.fw, true);
  assert.equal(fw.len, 0, 'a 400-ft length is a decode error, not a trailer');
  const car = a.trailerFacts({ VehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)' }, 'V', true);
  assert.equal(car.isTrailer, false);
});

test('N06 a decoded trailer finds its catalog floorplans by maker and model line', () => {
  const a = load();
  const m = a.catMatches({ make: 'Forest River', model: 'Wildwood' });
  assert.deepEqual(Array.from(m, t => t.id), ['ww26dbud-22']);
  assert.ok(a.catMatches({ make: 'Jayco', model: 'Jay Flight' }).length >= 3);
  assert.equal(a.catMatches({ make: '', model: 'x' }).length, 0);
});

test('N07 NHTSA caveats are shown escaped and only when there is a real error code', () => {
  const a = load();
  assert.equal(a.nhtsaNote({ ErrorCode: '0', ErrorText: '0 - VIN decoded clean.' }), '');
  const note = a.nhtsaNote({ ErrorCode: '1', ErrorText: '1 - Check Digit <b>fails</b>' });
  assert.match(note, /&lt;b&gt;fails/);
});

test('N08 a slow NHTSA answer is aborted after 15 seconds', async () => {
  const timers = [];
  const a = load({
    fetch: (url, { signal }) => new Promise((res, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))),
    setTimeout: (fn, ms) => { timers.push(ms); return setTimeout(fn, 0); },
  });
  await assert.rejects(a.vpic('1FMJU1JT0KEA12345'), e => a.netErr(e) === 'it took too long');
  assert.deepEqual(timers, [15000]);
});
