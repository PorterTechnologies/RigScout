// At the lot: VINs, listing text, NHTSA decodes, matching, door stickers and CSV export.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, vin } from './load.mjs';

const a = load();
const LISTING = "2019 Ford Expedition XLT 4x4, 3.5L EcoBoost, Heavy Duty Trailer Tow Package, 3.73 rear axle, 2nd row captain's chairs, 88,500 miles, $31,900. VIN 1FMJU1JT0KEA12345";

test('L01 check digit matches a real VIN and catches a one-character typo', () => {
  assert.equal(a.vinCheck('1GAZGNF75M1301330'), '5'); // the 9th character
  const d = a.decodeVin('1GAZGNF75M1301330');
  assert.equal(d.ok, true);
  assert.equal(a.decodeVin('1GAZGNF75M1301331').ok, false);
});

test('L02 VIN input is cleaned and bad shapes are explained', () => {
  assert.equal(a.decodeVin(' 1gaz-gnf7 5m1301330 ').v, '1GAZGNF75M1301330');
  assert.match(a.decodeVin('1GAZGNF75').err, /9 of 17/);
  assert.match(a.decodeVin('1GAZGNF75M13O1330').err, /never use I, O or Q/);
  assert.equal(a.decodeVin('').err, '0 of 17 characters');
});

test('L03 model year from the 10th character, using the 7th to pick the 30-year cycle', () => {
  assert.equal(a.vinYear('1GAZGNF75M1301330'), 2021);
  assert.equal(a.vinYear('1FMFU16538LA00001'), 2008);
  assert.equal(a.vinYear('1FMFU1653BLA00001'), 1981);
  assert.equal(a.vinYear('1FMFU1653ULA00001'), null);
});

test('L04 the maker comes from the first three characters', () => {
  assert.deepEqual(plain(a.decodeVin(vin('1FMJU1JT?KEA12345', a)).w), ['Ford', 'mpv']);
  assert.deepEqual(plain(a.decodeVin(vin('1C6SRFFT?KN123456', a)).w), ['Ram', 'truck']);
  assert.equal(a.decodeVin(vin('ZZZJU1JT?KEA12345', a)).w, null);
});

test('L05 a pasted listing yields year, engine, drive, axle, package, miles, price and VIN', () => {
  const o = a.parseText(LISTING);
  assert.deepEqual([o.year, o.disp, o.drive, o.axle, o.pkg, o.miles, o.price, o.vin],
    [2019, 3.5, '4x4', '3.73', 'max', 88500, 31900, '1FMJU1JT0KEA12345']);
  assert.equal(a.parseText('Clean 2016 Tahoe, 120k miles').miles, 120000);
  assert.equal(a.parseText('2016 Tahoe 4WD diesel? no, gas').fuel, 'diesel');
});

test('L06 a pasted NHTSA JSON decode is read as structured data', () => {
  const js = JSON.stringify({ SearchCriteria: 'VIN:1FMJU1JT0KEA12345', Results: [{ Make: 'FORD', Model: 'Expedition', ModelYear: '2019', DriveType: '4WD/4-Wheel Drive/4x4', DisplacementL: '3.5', FuelTypePrimary: 'Gasoline' }] });
  const o = a.parseText('copied: ' + js);
  assert.equal(o.src, 'NHTSA decode');
  assert.deepEqual([o.year, o.disp, o.drive, o.vin], [2019, 3.5, '4x4', '1FMJU1JT0KEA12345']);
});

test('L07 tow-package wording: top package, basic package, or none', () => {
  assert.equal(a.parseText('Max Trailering Package, 3.42').pkg, 'max');
  assert.equal(a.parseText('has the tow package').pkg, 'basic');
  assert.equal(a.parseText('nice truck').pkg, null);
  assert.equal(a.parseText('HDPP heavy-duty payload').hdpp, true);
});

test('L08 a listing matches the right generation and excludes look-alikes', () => {
  assert.deepEqual(Array.from(a.matchRecs({ h: '2008 Ford Expedition EL', year: 2008 }), r => r.id), ['exp07']);
  const maxes = a.matchRecs({ h: '2020 Ford Expedition MAX', year: 2020 }).map(r => r.id);
  assert.ok(maxes.includes('expmax18'));
  assert.equal(a.matchRecs({ h: 'Honda Odyssey', year: 2020 }).length, 0);
});

test('L09 setup matching follows the listing and assumes the lower rating when unsure', () => {
  const r = a.byId.exp07;
  assert.equal(a.matchCfg(r, a.parseText('2008 Expedition 5.4L 4x4 Heavy Duty Trailer Tow Package')), 1);
  const i = a.matchCfg(r, a.parseText('2008 Expedition 5.4L'));
  assert.equal(r.cfg[i].t, 6000);
  assert.equal(a.matchCfg(a.byId.ram2500_19, a.parseText('2020 Ram 2500 Cummins 6.7')), 1);
});

test('L10 door-sticker entries ignore blanks, zeros and junk', () => {
  assert.deepEqual(plain(a.stickerOv({ pay: '1,712', t: '', g: 0, gvwr: 'abc', tg: '950' })), { pay: 1712, tg: 950 });
  assert.deepEqual(plain(a.stickerOv(null)), {});
  assert.deepEqual(plain(a.stickerOv(undefined)), {});
});

test('L11 CSV export quotes fields and neutralises formulas in user text', () => {
  a.reset();
  a.S.saved = [{ id: 's1', k: 'exp07:0', label: '=cmd|" /c calc"!A1', notes: 'needs "tires"', price: 18500, miles: 140000, url: 'https://example.com/x', st: {} },
    { id: 's2', k: 'gone:0', label: 'Old pick', st: null }];
  const lines = a.csv().split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^"Vehicle","Setup","Verdict"/);
  assert.ok(lines[1].startsWith(`"'=cmd|"" /c calc""!A1"`), lines[1]);
  assert.ok(lines[1].includes('"needs ""tires"""'));
  assert.ok(lines[1].includes('"Over"'));
  assert.ok(lines[1].includes('"-370"'));
  assert.ok(lines[2].startsWith('"Old pick","",""'));
});

test('L12 brand groups let a Stellantis VIN match Jeep, Dodge, Chrysler and Ram', () => {
  assert.ok(a.brandMatch(a.byId.wag22, 'Stellantis'));
  assert.ok(a.brandMatch(a.byId.tahoe21, 'GMC'));
  assert.ok(!a.brandMatch(a.byId.exp07, 'Stellantis'));
});

test('L13 window-sticker links only for makers that publish them, with the VIN', () => {
  const v = '1FMJU1JT0KEA12345';
  const ford = a.stickerLinks('Ford', v);
  assert.equal(ford.length, 1);
  assert.ok(ford[0][1].startsWith('https://') && ford[0][1].endsWith(v));
  assert.equal(a.stickerLinks('Toyota', v).length, 0);
  for (const [, u] of a.stickerLinks('Stellantis', v)) assert.equal(new URL(u).protocol, 'https:');
});

test('L14 NHTSA results map to drive, fuel and a valid VIN only', () => {
  const o = a.fromNhtsa({ Make: 'RAM', Model: '2500', ModelYear: '2020', DriveType: '4WD/4-Wheel Drive/4x4', FuelTypePrimary: 'Diesel', DisplacementL: '6.7' }, 'bad vin');
  assert.deepEqual([o.drive, o.fuel, o.disp, o.vin, o.year], ['4x4', 'diesel', 6.7, null, 2020]);
  assert.equal(a.fromNhtsa({ DriveType: 'RWD/ Rear-Wheel Drive' }, '').drive, '4x2');
  assert.equal(a.fromNhtsa({}, '').drive, null);
});
