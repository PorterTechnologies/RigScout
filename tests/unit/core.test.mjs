// Helpers: escaping, number parsing and formatting, name and GVWR-class parsing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const a = load();

test('U01 esc escapes every HTML special and treats null as empty', () => {
  assert.equal(a.esc(`<a href="x">Tom's & "co"</a>`), '&lt;a href=&quot;x&quot;&gt;Tom&#39;s &amp; &quot;co&quot;&lt;/a&gt;');
  assert.equal(a.esc(null), '');
  assert.equal(a.esc(undefined), '');
  assert.equal(a.esc(0), '0');
});

test('U02 num reads commas, spaces and dollar signs, and returns 0 for junk', () => {
  assert.equal(a.num('8,500'), 8500);
  assert.equal(a.num(' $31,900 '), 31900);
  assert.equal(a.num('12.5'), 12.5);
  for (const bad of ['', 'abc', null, undefined, NaN, Infinity, '1e999']) assert.equal(a.num(bad), 0, String(bad));
});

test('U03 n rounds to an en-US whole number and shows a dash for missing values', () => {
  assert.equal(a.n(9199.6), '9,200');
  assert.equal(a.n(0), '0');
  assert.equal(a.n(null), '—');
  assert.equal(a.n('x'), '—');
});

test('U04 sg uses a true minus sign and pct rounds to a whole percent', () => {
  assert.equal(a.sg(-370), '−370');
  assert.equal(a.sg(1200), '+1,200');
  assert.equal(a.pct(0.9239), '92%');
  assert.equal(a.pct1(0.0956), '9.6%');
});

test('U05 ftIn turns decimal feet into feet and inches', () => {
  assert.equal(a.ftIn(33.33), '33′ 4″');
  assert.equal(a.ftIn(30), '30′');
  assert.equal(a.ftIn(0), '—');
  assert.equal(a.ftIn('junk'), '—');
});

test('U06 norm lowercases and strips everything but letters and digits', () => {
  assert.equal(a.norm('Yukon XL-2500!'), 'yukonxl2500');
  assert.equal(a.norm(null), '');
});

test('U07 tidyName drops company suffixes and keeps short all-caps names', () => {
  assert.equal(a.tidyName('FOREST RIVER, INC.'), 'Forest River');
  assert.equal(a.tidyName('KEYSTONE RV COMPANY'), 'Keystone');
  assert.equal(a.tidyName('KZ'), 'KZ');
  assert.equal(a.tidyName('Not Applicable'), '');
});

test('U08 gvClass parses NHTSA GVWR classes in all three shapes', () => {
  assert.deepEqual({ ...a.gvClass('Class 2H: 9,001 - 10,000 lb (4,082 - 4,536 kg)') }, { c: '2H', lo: 9001, hi: 10000 });
  assert.deepEqual({ ...a.gvClass('Class 1: 6,000 lb or less (2,722 kg or less)') }, { c: '1', lo: 0, hi: 6000 });
  assert.deepEqual({ ...a.gvClass('Class 8: 33,001 lb and above (14,969 kg and above)') }, { c: '8', lo: 33001, hi: null });
  assert.equal(a.gvClass('unknown'), null);
  assert.equal(a.gvClass(null), null);
});

test('U09 lvl colours a ratio ok, warn over 95% or the guideline, bad over 100%', () => {
  assert.equal(a.lvl(0.5), 'ok');
  assert.equal(a.lvl(0.96), 'warn');
  assert.equal(a.lvl(1.01), 'bad');
  assert.equal(a.lvl(0.85, 0.8), 'warn');
  assert.equal(a.lvl(0.75, 0.8), 'ok');
});

test('U10 csvCell neutralises spreadsheet formulas but leaves numbers alone', () => {
  assert.equal(a.csvCell('=HYPERLINK("http://evil","x")'), `"'=HYPERLINK(""http://evil"",""x"")"`);
  assert.equal(a.csvCell('+1+1'), `"'+1+1"`);
  assert.equal(a.csvCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(a.csvCell('-370'), '"-370"');
  assert.equal(a.csvCell(-370), '"-370"');
  assert.equal(a.csvCell(null), '""');
  assert.equal(a.csvCell('plain "quoted"'), '"plain ""quoted"""');
});
