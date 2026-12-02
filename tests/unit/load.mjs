// RigScout unit-test loader · Copyright (C) 2026 Porter Tech LLC · SPDX-License-Identifier: AGPL-3.0-or-later
// Runs src/js/01–07, 06b included (everything except the DOM wiring in 08_init.js) in a fresh VM context,
// the same strict-mode, single-scope way build.py bundles them, and hands back the functions.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/js');
const FILES = fs.readdirSync(JS).filter(f => /^0[1-7][a-z]?_.*\.js$/.test(f)).sort();

const NAMES = `$ esc num n sg pct VL C SRC DB TSIZE TCAT TBY tTitle ftIn BODY CONF cfTag AX WMI GROUP TYPES BRAND_AX
 byId key getK title makes isTruck norm LS DEF clone merge save pos occW ev pct1 tongueAdvice unconfirmed unconfHTML
 better mpgOf rangeOf cfgOK recOK evalAll SORTS headline lvl ticketHTML cardHTML specsHTML listingModels linksHTML
 seatTxt stickerOv csv csvCell vinCheck vinYear decodeVin brandMatch stickerLinks fromNhtsa parseText matchRecs
 matchCfg VPIC vpic vpicMemo netErr nhtsaNote gvClass gvTxt tidyName trailerFacts catMatches
 RT RTS rtCfg ratingList ratingRows ratingsHTML
 TOWK TOWBY VTYPE PICKUPS minTowFor minTow typeMax modelsOf makeList modelList towKindOf startState setTow
 setRiders toggleType startCountText`.split(/\s+/).filter(Boolean);

// Plain copy, so node:assert's deepStrictEqual can compare objects made in the VM's own realm.
export const plain = x => JSON.parse(JSON.stringify(x));

export function load({ storage = {}, fetch, setTimeout: timer } = {}) {
  const store = new Map(Object.entries(storage));
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
  };
  const ctx = {
    localStorage, console, URL, setTimeout: timer || setTimeout, clearTimeout, AbortController,
    fetch: fetch || (async () => { throw new TypeError('Failed to fetch'); }),
    document: { querySelector: () => null, querySelectorAll: () => [] },
  };
  const code = "'use strict';\nfunction queuePush(){}\n"
    + FILES.map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n')
    + `\n;({${NAMES.join(',')},get S(){return S},reset(){S=clone(DEF)}})`;
  const app = vm.runInNewContext(code, ctx, { filename: 'rigscout.js' });
  app.store = store;
  return app;
}

// A VIN with its check digit (the '?' in position 9) filled in.
export function vin(stem, app) {
  const v = stem.replace('?', '0');
  return stem.replace('?', app.vinCheck(v));
}
