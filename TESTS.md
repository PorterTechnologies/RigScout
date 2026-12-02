# RigScout test cases

149 test cases: 114 unit tests in Node, 8 build-output tests, 22 browser tests and 5 theme tests. Most browser tests and all theme tests run at both phone (390×844) and desktop (1280×900) sizes, so a full run is 175 checks.

| Suite | Runs where | Command |
|---|---|---|
| Unit (U, D, E, F, L, N, R, S) | Node 22+ with no dependencies; CI uses the current Node LTS | `node --test 'tests/unit/*.test.mjs'` |
| Build output (B) | Python 3.10+ with pytest | `pytest -q tests/test_build.py` |
| Browser (P) | Python + Playwright Chromium; served from `/vibecoded/RigScout/` | `pytest -q tests/test_ui.py` |
| Theme (T) | Same as Browser; `SHOTS_DIR=shots` also saves light and dark screenshots | `pytest -q tests/test_theme.py` |

The unit tests load `src/js/01`–`07` (including the generated `02b_ratings.js`) into a fresh VM context the same strict-mode, single-scope way `build.py` bundles them (`tests/unit/load.mjs`), so they test the shipped code, not a copy. `08_init.js` only wires the page and is covered by the browser tests. Every browser test also fails on any page error, console error or warning, CSP violation, or request that leaves the page's own origin.

Every pull request runs all three suites in GitHub Actions before anything can publish, and CI fails if `src/js/02b_ratings.js` no longer matches `data/research/` (`python tools/gen_ratings.py --check`).

## Test cases

### Helpers (`tests/unit/core.test.mjs`)

- **U01** `esc` escapes every HTML special and treats null as empty
- **U02** `num` reads commas, spaces and dollar signs, and returns 0 for junk
- **U03** `n` rounds to an en-US whole number and shows a dash for missing values
- **U04** `sg` uses a true minus sign and pct rounds to a whole percent
- **U05** `ftIn` turns decimal feet into feet and inches
- **U06** `norm` lowercases and strips everything but letters and digits
- **U07** `tidyName` drops company suffixes and keeps short all-caps names
- **U08** `gvClass` parses NHTSA GVWR classes in all three shapes
- **U09** `lvl` colours a ratio ok, warn over 95% or the guideline, bad over 100%
- **U10** `csvCell` neutralises spreadsheet formulas but leaves numbers alone

### Vehicle and trailer data integrity (`tests/unit/data.test.mjs`)

- **D01** Vehicle ids are unique and the list is complete
- **D02** Model years are ordered and plausible
- **D03** Body, axle-help key, rows and seats are valid
- **D04** Every confidence tag is one of verified, partly, owner-reported, unverified
- **D05** Every setup has a positive tow rating, a known drive and a known fuel
- **D06** GCWR, when listed, covers the tow rating plus the lightest curb weight
- **D07** Payload typical never exceeds payload max, for records and setups
- **D08** Curb weights are ordered and fit under GVWR with the listed payload
- **D09** Every record cites at least one source and every source key exists
- **D10** Every source has a title and an https link
- **D11** A published hitch tongue limit sits between 5% and 15% of the tow rating
- **D12** No record lists the same setup twice
- **D13** Listing-match terms are already normalised
- **D14** Axle ratios and MPG triples are well formed
- **D15** Wheelbase and length are plausible where listed
- **D16** Trailer sizes and floorplans are consistent and sourced
- **D17** The 2007–17 Expedition matches Ford’s 2008 owner guide
- **D18** Saved-vehicle keys stay valid: every record still has its first setup
- **D19** `unconfirmed()` reports exactly the figures tagged unverified
- **D20** Every vehicle has its published per-trim ratings, and every rating belongs to a vehicle · new
- **D21** Rating years sit inside the vehicle’s own years and run forward · new
- **D22** Every rating names an engine, a drive, a source that exists and a known confidence · new
- **D23** Every rating has a tow or fifth-wheel figure, and every figure is a plausible weight · new
- **D24** GCWR always exceeds the trailer rating, and GVWR always exceeds max payload · new
- **D25** Hitch tongue limits stay between 5% and 30% of the conventional rating · new
- **D26** Fifth-wheel and gooseneck ratings appear only on pickups · new
- **D27** Each headline setup sits at or below a published rating for the same engine and drive · new

### Tow math (`tests/unit/engine.test.mjs`)

- **E01** Default family and 8,500-lb trailer on a 2008 Expedition 4x2 HD tow package
- **E02** With no trailer only payload and seating count
- **E03** A measured tongue weight overrides the percentage
- **E04** A fifth wheel uses a 20% pin weight and needs a pickup bed
- **E05** Tow use over the guideline is tight and over the rating is over
- **E06** The hitch tongue limit falls back to a percentage of the tow rating
- **E07** Combined weight is checked against GCWR when one is on file
- **E08** Best-case uses the max payload and the lightest curb weight
- **E09** Door-sticker numbers override the averages
- **E10** Seating: too many people, kids in front, and the front-middle seat
- **E11** Negative weights can never shrink the payload used
- **E12** Less than 5% of payload left is tight, not fit
- **E13** Wheelbase rule of thumb: 110 in plus 4 in per foot of trailer over 20 ft
- **E14** Tongue advice flags a bumper-pull under 10% or over 15%
- **E15** The verdict is the worst reason and better() ranks fit, tight, over
- **E16** A heavier trailer never improves the outcome
- **E17** A fifth-wheel trailer is scored against the fifth-wheel rating when one is published · new

### Filters, sorting, saved state (`tests/unit/filters.test.mjs`)

- **F01** With default filters every vehicle is evaluated with its best setup
- **F02** Body-type chips narrow the list
- **F03** A model-year range keeps every generation that overlaps it
- **F04** Search matches every word, ignores case and finds badge-twins
- **F05** Fuel boxes drop setups and vehicles with nothing left
- **F06** 4WD/AWD only keeps four-wheel and all-wheel setups
- **F07** A minimum tow rating hides weaker setups
- **F08** Every sort orders the list the way its label says
- **F09** Captain’s-chairs filter keeps only vehicles that offer them and counts their seats
- **F10** The headline reads correctly for many, one and none
- **F11** Corrupt saved state falls back to defaults
- **F12** Old or partial saved state is merged over the defaults
- **F13** Save writes the whole state with a timestamp under rigscout.v1
- **F14** `getK` rejects unknown keys and repairs an out-of-range setup index

### At the lot: VINs, listings, stickers, CSV (`tests/unit/lot.test.mjs`)

- **L01** Check digit matches a real VIN and catches a one-character typo
- **L02** VIN input is cleaned and bad shapes are explained
- **L03** Model year from the 10th character, using the 7th to pick the 30-year cycle
- **L04** The maker comes from the first three characters
- **L05** A pasted listing yields year, engine, drive, axle, package, miles, price and VIN
- **L06** A pasted NHTSA JSON decode is read as structured data
- **L07** Tow-package wording: top package, basic package, or none
- **L08** A listing matches the right generation and excludes look-alikes
- **L09** Setup matching follows the listing and assumes the lower rating when unsure
- **L10** Door-sticker entries ignore blanks, zeros and junk
- **L11** CSV export quotes fields and neutralises formulas in user text
- **L12** Brand groups let a Stellantis VIN match Jeep, Dodge, Chrysler and Ram
- **L13** Window-sticker links only for makers that publish them, with the VIN
- **L14** NHTSA results map to drive, fuel and a valid VIN only

### NHTSA lookups, network faked (`tests/unit/network.test.mjs`)

- **N01** A lookup asks NHTSA once per VIN, without cookies or referrer
- **N02** An HTTP error is reported with its status
- **N03** An empty or malformed answer is an error, not a blank result
- **N04** Network failures are explained in plain words
- **N05** Trailer decodes: bumper-pull vs fifth wheel, length sanity, GVWR class
- **N06** A decoded trailer finds its catalog floorplans by maker and model line
- **N07** NHTSA caveats are shown escaped and only when there is a real error code
- **N08** A slow NHTSA answer is aborted after 15 seconds

### Start page: what you tow, then the vehicle (`tests/unit/start.test.mjs`)

- **S01** Every tow choice offers real sizes, and every typical size belongs to exactly one choice · new
- **S02** Picking a travel trailer sets the rig from its typical size and the tow-rating floor · new
- **S03** The tow-rating floor rounds the trailer up to the next 500 lb and follows later weight changes · new
- **S04** A fifth wheel keeps the search to pickups, and switching away gives the other types back · new
- **S05** Nothing to tow clears the trailer and the tow-rating floor · new
- **S06** A boat keeps its lighter tongue and the boat tongue floor · new
- **S07** Riders by count keep weights already entered and add sample weights for new people · new
- **S08** Make and model narrow the list, badge twins included · new
- **S09** The model list follows the chosen make and vehicle types, one entry per name · new
- **S10** Each vehicle type reports its strongest published rating · new
- **S11** A rig saved before the start page fills in what it tows; a first visit starts with nothing picked · new
- **S12** The start page count says how many fit and how many the choices leave out · new

### Rendered cards, ticket, specs and links (`tests/unit/render.test.mjs`)

- **R01** Cards flag an unconfirmed payload and leave sourced ones alone (on a copy marked unconfirmed, since none is left)
- **R02** A setup with an unverified tow rating says so, even when the record is verified
- **R03** Door-sticker payload and tow figures replace the unconfirmed warning on the ticket
- **R04** The ticket carries the tongue-weight advice for a light tongue
- **R05** The specs panel links every source and lists every setup
- **R06** Listing links carry ZIP, radius, price and miles, and drop a bad ZIP or Craigslist site
- **R07** Every card shows confidence tags and a verdict
- **R08** Seat text explains captain’s chairs and the front bench
- **R09** The specs panel lists every published rating with a verdict, figures and its source · new
- **R10** The year and engine filters narrow the ratings and say when nothing matches · new
- **R11** A rating row scores the rig with its own tow, GCWR, tongue and printed payload · new
- **R12** Rating text and source titles are escaped before they reach the page · new

### Build output (`tests/test_build.py`, no browser)

- **B01** `test_csp_hash_pins_the_inline_script`
- **B02** `test_csp_allows_only_nhtsa_and_own_fonts`
- **B03** `test_site_build_is_subpath_safe`
- **B04** `test_site_build_ships_license_and_font_licenses`
- **B05** `test_artifact_build_is_one_file_with_fonts_inlined`
- **B06** `test_every_form_control_has_a_label`
- **B07** `test_page_has_title_viewport_and_description`
- **B08** `test_build_refuses_a_script_that_could_close_itself`

### In the browser (`tests/test_ui.py`, Chromium via Playwright)

- **P01** `test_first_load` (phone and desktop)
- **P02** `test_rig_math_responds` (phone and desktop)
- **P03** `test_compare_pins` (phone and desktop)
- **P04** `test_lot_vin_listing_stickers_and_saved` (phone and desktop)
- **P05** `test_artifact_build_is_self_contained`
- **P06** `test_trailer_picker_and_labels` (phone and desktop)
- **P07** `test_trailer_vin_lookup` (phone and desktop)
- **P08** `test_vehicle_vin_lookup` (phone and desktop)
- **P09** `test_lookup_offline_falls_back` (phone and desktop)
- **P10** `test_subpath_without_trailing_slash` (phone and desktop) · new
- **P11** `test_accessibility_basics` (phone and desktop) · new
- **P12** `test_routes_and_unknown_hash` (phone and desktop) · new
- **P13** `test_tongue_weight_advice` (phone and desktop) · new
- **P14** `test_no_card_carries_an_unconfirmed_flag` (phone and desktop) · new
- **P20** `test_published_ratings_table_filters_by_year_and_engine` (phone and desktop) · new
- **P15** `test_negative_weights_do_not_help` (phone and desktop) · new
- **P16** `test_corrupt_saved_state_starts_fresh` (phone and desktop) · new
- **P17** `test_saved_vehicle_without_sticker_numbers_opens` (phone and desktop) · new
- **P18** `test_lookup_server_error_is_explained` (phone and desktop) · new
- **P19** `test_vin_input_errors` (phone and desktop) · new
- **P21** `test_first_visit_starts_with_what_you_tow` (phone and desktop) · new
- **P22** `test_start_picks_set_the_search` (phone and desktop) · new

### Porter Tech theme (`tests/test_theme.py`, Chromium via Playwright)

`09_pt-theme.js` and `src/pt-theme.css` are copies of the shared Porter Tech theme kit.

- **T01** `test_follows_the_system_setting_until_toggled` (phone and desktop) · new
- **T02** `test_toggle_switches_saves_and_survives_reload` (phone and desktop) · new
- **T03** `test_saved_choice_beats_the_system_setting` (phone and desktop) · new
- **T04** `test_toggle_works_from_the_keyboard` (phone and desktop) · new
- **T05** `test_brand_bar_stays_black_and_links_home` (phone and desktop) · new
