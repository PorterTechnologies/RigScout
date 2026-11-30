# RigScout

Find a used tow vehicle that carries the whole family **and** the trailer.

**Live:** https://portertech.llc/vibecoded/RigScout/

Listing sites filter by price and mileage. None of them filter by payload, tongue weight, axle ratio or seating with a car seat in every row, and those are the numbers that decide whether a family of six can tow a travel trailer safely. RigScout checks them together.

## What it does

- **Rigs.** Checks 36 vehicle generations from 2000 to 2025 (3-row SUVs, heavy-duty SUVs, passenger vans, crew-cab and HD pickups, crossovers, minivans) against your rig:
  - payload left after people, cargo, tongue weight and hitch hardware
  - tow rating against your guideline (80% by default)
  - hitch tongue limit
  - GCWR
  - seating, with kids under 13 in back rows

  Every miss says why. Every number group carries a confidence tag and its sources.
- **At the lot.** Checks a VIN's check digit, model year and maker, and links to the NHTSA decode, open recalls, NICB and window-sticker lookups. You can paste a listing or the NHTSA decode to match the exact setup, or type in the door-sticker numbers to re-run the math on the real vehicle.
- **Compare and Saved.** Pin up to three setups side by side. A saved vehicle is re-checked every time you change your rig.
- **Listing search.** Pre-filled searches for Cars.com, Autotrader, Facebook Marketplace, Craigslist and eBay. RigScout narrows by spec, and the listing sites do the rest.

## Privacy

No accounts, no analytics or tracking scripts, no third-party requests. Your rig, filters and saved list stay in your browser's `localStorage`. The page's Content-Security-Policy allows only its own script (pinned by SHA-256) and fonts from its own folder, so the browser enforces this. It isn't just a promise in a README. Outbound links send no referrer.

## Build and test

The build needs only Python 3.10+.

```
python build.py                     # dist/: index.html, fonts/, LICENSE
python build.py --target artifact   # dist-artifact/index.html, fonts inlined, no CSP
```

```
pip install -r requirements-dev.txt
python -m playwright install chromium
pytest -q
```

The tests serve the build from `/vibecoded/RigScout/` at phone and desktop sizes. A test fails on any page error, console error, CSP violation or off-origin request.

## Layout

```
src/index.html      page markup (template with build placeholders)
src/styles.css
src/js/             app code, concatenated in name order into one strict-mode script
fonts/              Barlow, latin subset (SIL OFL 1.1, from Fontsource)
build.py
tests/test_ui.py
.github/workflows/publish.yml
```

## How it deploys

Each push to `main` runs [publish.yml](.github/workflows/publish.yml): build, test, then commit `dist/` to the `site` branch. WordPress.com GitHub Deployments watches `site` and copies it to `/vibecoded/RigScout` on portertech.llc. A change that fails the tests never reaches the site.

## Vehicle data

The specs live in `src/js/02_vehicles.js`: one record per generation and one config per engine, drive and tow package. Each record lists its sources and a confidence tag per number group (verified, partly verified, owner-reported, unverified). If you spot a wrong number, open an issue and include a source; a factory towing-guide page is best.

## Optional host features

When the page runs as a Claude artifact, two extras switch on: a Claude listing reader and opt-in sync across your devices. On any other host, such as the website, both stay hidden and nothing is sent anywhere.

## License

Copyright (C) 2026 Porter Tech LLC.

RigScout is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE).

The Barlow fonts are © The Barlow Project Authors and used under the SIL Open Font License 1.1 (see `fonts/`).
