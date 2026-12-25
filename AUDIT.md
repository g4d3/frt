# FRT governance, metadata and public-currency audit

Audit date: 24 December 2026  
Repository: `g4d3/frt`  
Audited base: `main` at `ec335d2df203ae928a49483f5fdac3f19920b337`

## Verdict

The public material was not fully up to date. This revision corrects the administrative, provenance, privacy, documentation, API and release issues and adds prominent clinical-currency warnings. It does not complete clinical review, information-governance approval, security approval or partner-data approval.

Nothing was pushed, deployed or submitted as a pull request. No clinical CSV row, `areas.geojson`, `countries-iso3.geojson` or `.nojekyll` was changed.

## New public-currency findings and actions

| Area | Finding | Action in this revision |
| --- | --- | --- |
| Public ZIP | The public ZIP was version `2026-11-22b`, while the live data version was `2026-12-21`; all ten compared runtime/data files differed | Rebuilt a complete flat-layout ZIP and verified deterministic output |
| Ebola alert | Local detail says `>11,000`; ECDC's 23 Dec page reports 13,759 confirmed DRC cases using data to 21 Dec | Added site, report, API, README and checklist warnings. Left the clinical row unchanged pending named review |
| Nipah geography | Current UKHSA page highlights Telangana; existing area rows cover West Bengal and Kerala but not Telangana | Flagged for clinical and geography review. No row or polygon invented |
| HCID currency | All 308 rows remain checked `2026-11-23`; UKHSA updated its page on 24 Dec | Kept re-review pending and retained honest checked dates |
| API count | Old documentation estimated about 24,000 rows | Calculated 46,915 rows from current data and documented recalculation after changes |
| API review metadata | Consumers could retain data while dropping review context | Added `review_status: {status: "incomplete", warning}` to query results |
| Downloaded reports | Partner draft warnings did not cover local currency issues | Added a general educational/incomplete-review warning to short and detailed reports |
| Verification metadata | Previous public metadata referred to an earlier commit and layout | Regenerated file hashes, test evidence, checklist hash, link results and currency findings |

## Earlier corrections retained

- Flat root layout and six clinical CSVs documented; obsolete duplicate README replaced with a pointer.
- Privacy wording distinguishes memory-only FRT trip state from hosting, tiles, feed, Nominatim and partner storage.
- Local Expert and ECDC HCID provenance is preserved instead of relabelling every row as UKHSA.
- The 15 Dec changelog error about country selectors is corrected.
- Helper scripts are under `scripts/`; governance, security, third-party and citation documents are included.
- Outbreak Watch remains labelled draft/unverified, with its executable HTML trust boundary documented.

## Verification results

| Check | Result |
| --- | --- |
| JavaScript syntax | `config.js`, `engine.js`, `app.js` and test/build scripts passed |
| Python syntax | Validation, checklist and release scripts passed `py_compile` |
| Boundary regressions | 41 passed, 0 failed |
| Governance tests | 10 passed, 0 failed, including currency warnings and API `review_status` |
| Full data validation | No errors; 225 countries, 48 exposures, 236 pathogens, 498 rules, 1 alert, 308 HCID rows, 82 areas and 245 boundary features |
| Validation warning | Only missing Tuvalu (`TUV`) boundary polygon |
| Checklist | 141 unticked, 15 partial, 0 completed; SHA-256 `2548b0d52e4131bb63ad51a8816d12f62d61a67a5ef64211fb4f716b09ceafb9`; generator byte-identical |
| Patch reconstruction | All 33 unified-diff sections reconstructed and reproduced every changed text file byte-for-byte |
| Internal links | 16 checked, none missing |
| Unchanged inputs | All six clinical CSVs, both GeoJSON files and `.nojekyll` match the baseline byte-for-byte |
| API calculation | 46,915 table rows; `review_status` present; no data problems |
| Standalone ZIP | 35 entries, 1,085,511 bytes; CRC and archived content passed |
| Deterministic standalone ZIP | Two builds produced SHA-256 `371b6e33815dc59c5d17d6c67cabf0fe24d956b90de583ea7477e93dc2c18af8` |

## External currency spot checks

These were source-currency checks, not validation of every clinical row:

- [UKHSA HCID guidance](https://www.gov.uk/guidance/high-consequence-infectious-disease-country-specific-risk) displayed `Last updated: 24 December 2026` and highlighted Nipah in Telangana.
- [ECDC Ebola disease: Multi-country outbreak 2026](https://www.ecdc.europa.eu/en/ebola-outbreak-democratic-republic-congo-and-uganda) was updated 23 December and reported 13,759 confirmed DRC cases using data to 21 December.
- [Outbreak Watch](https://outbreak-watch.github.io/) remained labelled draft for colleague feedback, not verified or approved for use.

## Open decisions and follow-up

1. Complete and record named clinical review of the UKHSA update, Ebola alert, Nipah Telangana coverage and Expert-sourced rows.
2. Only after that review, update the relevant clinical rows or geography and record reviewer, date and source revision.
3. Obtain explicit Outbreak Watch approval or keep the draft warning; replace executable HTML with validated JSON either way.
4. Complete local clinical-safety, information-governance and security review before routine NHS use.
5. Choose and publish a project-wide licence and dedicated security contact.

## Package use

Follow `INSTALL.md`. This is a manual update package, not a deployment. The standalone website ZIP is also supplied separately in `currency-release/` for convenience.
