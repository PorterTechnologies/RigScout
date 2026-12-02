# RigScout

Find a used tow vehicle that carries your people **and** whatever you tow.

**Live:** https://portertech.llc/vibecoded/RigScout/

Listing sites filter by price and mileage. None of them filter by payload, tongue weight, axle ratio or seating with a car seat in every row, and those are the numbers that decide whether a vehicle can tow your trailer safely with everyone aboard. RigScout checks them together.

## What it does

- **Start.** A first visit opens on two questions instead of assuming a rig. What do you tow: a travel trailer, fifth wheel, pop-up or teardrop, toy hauler, boat, utility or cargo trailer, car hauler, horse trailer, or nothing? Pick a size or type a rough loaded weight. Then what vehicle are you after: type (3-row SUV, heavy-duty SUV, crossover, minivan, passenger van, half-ton or heavy-duty pickup), make, model, model years, who rides along, captain’s chairs, 4WD, fuel, MPG, budget and ZIP for the listing searches. The tow choice sets the defaults: a fifth wheel searches only pickups and uses a 20% pin weight, a boat keeps its lighter tongue, and the trailer weight (rounded up to the next 500 lb) becomes the minimum tow rating, which you can switch off. Each type shows its strongest rating, and the page counts what fits as you answer. Returning visitors go straight to their results, and Start is one tab away.
- **Rigs.** Checks 36 vehicle generations from 2000 to 2025 (3-row SUVs, heavy-duty SUVs, passenger vans, crew-cab and HD pickups, crossovers, minivans) against your rig:
  - payload left after people, cargo, tongue weight and hitch hardware
  - tow rating against your guideline (80% by default)
  - hitch tongue limit
  - GCWR
  - seating, with kids under 13 in back rows

  Every miss says why. Every number group carries a confidence tag and its sources, and a figure with no published source behind it is flagged as unconfirmed on the card and the ticket.
- **Tongue weight.** Warns when a bumper-pull's tongue falls outside 10–15% of the loaded trailer (too light sways, too heavy overloads the hitch and rear axle), from the slider or a measured weight.
- **Your trailer.** Pick a typical size (from a pop-up to a 40-ft fifth wheel) or one of ten popular family floorplans, each with factory specs for one model year. You can also look the trailer up by VIN, or enter the numbers from its own labels (GVWR, dry weight, hitch weight). Loaded weight defaults to the GVWR, the most the trailer can weigh.
- **At the lot.** Looks up a VIN with NHTSA's public decoder and loads the matching setup. It also checks the check digit, model year and maker offline, and links to open recalls, NICB and window-sticker lookups. You can paste a listing or the NHTSA decode text, or type in the door-sticker numbers to re-run the math on the real vehicle.
- **Compare and Saved.** Pin up to three setups side by side. A saved vehicle is re-checked every time you change your rig.
- **Listing search.** Pre-filled searches for Cars.com, Autotrader, Facebook Marketplace, Craigslist and eBay. RigScout narrows by spec, and the listing sites do the rest.

## Privacy

No accounts, no analytics or tracking scripts. Your rig, filters and saved list stay in your browser's `localStorage`.

The page talks to exactly one outside service: NHTSA's public VIN decoder (`vpic.nhtsa.dot.gov`). It sends only the VIN, and only when you press Look up. The page's Content-Security-Policy allows only that endpoint, its own script (pinned by SHA-256) and fonts from its own folder. The browser enforces this, so it isn't just a promise in a README. Outbound links send no referrer.

## Build and test

The build needs only Python 3.10+.

```
python build.py                     # dist/: index.html, fonts/, LICENSE
python build.py --target artifact   # dist-artifact/index.html, fonts inlined, no CSP
```

```
node --test 'tests/unit/*.test.mjs'    # unit tests: Node 22+, nothing to install
pip install -r requirements-dev.txt
python -m playwright install chromium
pytest -q                              # build-output and browser tests
```

The unit tests run the app's own code (everything but the page wiring) in Node: tow math, data integrity for every vehicle and trailer, VIN and listing parsing, filters, saved state, NHTSA error handling and rendered HTML. The browser tests serve the build from `/vibecoded/RigScout/` at phone and desktop sizes, with NHTSA answers faked so they run offline. A browser test fails on any page error, console error, CSP violation or off-origin request. Every test case is listed in [TESTS.md](TESTS.md).

## Layout

```
src/index.html      page markup (template with build placeholders)
src/styles.css
src/js/             app code, concatenated in name order into one strict-mode script
fonts/              Barlow, latin subset (SIL OFL 1.1, from Fontsource)
data/research/      every published rating found per vehicle, with sources (JSON)
tools/gen_ratings.py  turns data/research into src/js/02b_ratings.js
build.py
tests/unit/          Node unit tests and the loader that runs src/js in a VM
tests/test_build.py
tests/test_ui.py
TESTS.md            every test case
.github/workflows/publish.yml
```

## How it deploys

Each pull request runs every test. Each push to `main` runs [publish.yml](.github/workflows/publish.yml): unit tests on the current Node LTS, build, browser tests, then commit `dist/` to the `site` branch. WordPress.com GitHub Deployments watches `site` and copies it to `/vibecoded/RigScout` on portertech.llc. A change that fails the tests never reaches the site.

## Vehicle and trailer data

- **Vehicles** live in `src/js/02_vehicles.js`: one record per generation and one config per engine, drive and tow package. Each record lists its sources and a confidence tag per number group (verified, partly verified, owner-reported, unverified). These headline setups pick each vehicle's best match on the card.
- **Per-trim ratings** live in `data/research/*.json`: 1,559 published ratings across the 36 vehicles, one per year range, engine, drive, cab and box, package and axle, with conventional, fifth-wheel and gooseneck tow ratings, GCWR, GVWR, max payload and hitch tongue limits wherever the maker printed them, each with its source. `python tools/gen_ratings.py` regenerates `src/js/02b_ratings.js` from them (never edit that file by hand); the page shows every row under "Every setup, notes & sources" with a verdict for your rig and year and engine filters. A maker's figure that agrees across sources is tagged verified; one that differs between years or guides, or that came from a dealer or review site, is tagged partly verified.
- **Trailers** live in `src/js/03_trailers.js`. Each catalog entry is one floorplan in one model year, with its source page. Trailer weights shift every model year, and sources disagree even within one year, so the trailer's own labels always win.

In November 2026 the payload and tow figures that had no source were checked against factory towing guides, owner's manuals and spec pages, and each record now cites what was read. Where sources disagreed, the lower figure is used. Anything without a published source is flagged as unconfirmed in the app, on the card and the scale ticket, with what to read on the vehicle instead; as of this pass no tow or payload figure is left unconfirmed.

If you spot a wrong number, open an issue and include a source. A factory spec page is best.

## Optional host features

When the page runs as a Claude artifact, two extras switch on: a Claude listing reader and opt-in sync across your devices. On any other host, such as the website, both stay hidden and nothing is sent anywhere.

## License

Copyright (C) 2026 Porter Tech LLC.

RigScout is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE).

The Barlow fonts are © The Barlow Project Authors and used under the SIL Open Font License 1.1 (see `fonts/`).
