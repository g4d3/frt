# Travel exposure history – fever in the returning traveller

A single-page educational website for clinicians. Drop a pin on a map for each place a traveller stayed, add dates and exposures, and download a plain-text `.txt` summary listing the **possible** infections for those places and exposures, with incubation periods checked against the fever-onset date.

It deliberately does **not** use symptoms. It is the first step of the fever-in-the-returning-traveller work-up, not a diagnostic engine. **It is not approved for clinical application.**

## Current governance status

- **Clinical review is incomplete.** See [REVIEW-CHECKLIST.md](REVIEW-CHECKLIST.md). After reconciling the checklist with the CSV files on 24 Dec 2026, it contains 141 unticked items, 15 partial items and no completed items. These are checklist items, not unique clinical concepts.
- All 308 rows in `hcid_risk.csv` were last checked on 23 Nov 2026 against a source labelled 19 Nov 2026. The [UKHSA HCID page](https://www.gov.uk/guidance/high-consequence-infectious-disease-country-specific-risk) displayed a last-updated date of 24 Dec 2026 during this audit. Clinical re-review is pending; no new `checked` date has been invented.
- A 24 Dec currency spot-check found that the local Ebola alert says `>11,000` confirmed cases, while the [ECDC page](https://www.ecdc.europa.eu/en/ebola-outbreak-democratic-republic-congo-and-uganda) updated 23 Dec reports 13,759 confirmed cases using data to 21 Dec. The alert remains unchanged pending named clinical review; a future `review_by` date does not prove that its content is current.
- The current UKHSA page highlights a Nipah alert in Telangana. Existing public area documentation lists West Bengal and Kerala but not Telangana. No polygon or clinical row has been invented; geography and HCID review remain pending.
- Site pages, downloaded reports and API query results now carry an explicit incomplete-review and currency warning.
- There are 40 `pathogens.csv` rows, 21 `exposure_map.csv` rows and one `hcid_risk.csv` row whose source contains `Expert`. The checklist now lists every one of the 40 pathogen rows and 21 exposure rules.
- Local HCID provenance is not exclusively UKHSA: one area row is `Expert (CDC plague maps)` and one is `ECDC; UKHSA`. Reports, the Data tab and API output now retain those source labels instead of relabelling every local row as UKHSA.
- The Outbreak Watch snapshot dated 21 Dec 2026 labels itself **draft for colleague feedback, not verified or approved for use**. Partner rows remain in the tool only with prominent draft/unverified labels. Confirm them against current UKHSA, NaTHNaC or original sources.
- Website, mapping and metadata changes are administrative changes, not clinical sign-off. See [GOVERNANCE.md](GOVERNANCE.md).

## 1. What the site does

- Static HTML, CSS and JavaScript, with no FRT application server or database.
- Six editable clinical CSV files at the site root, plus `areas.geojson` and `countries-iso3.geojson`.
- FRT trip entries are held in memory only and clear on reload or when the tab closes. No FRT `localStorage`, `sessionStorage`, IndexedDB or cookies are used for trip state.
- Network requests still occur. Memory-only trip state does not mean that no data leaves the browser.

### Privacy and third-party requests

| Request or feature | When it happens | What is exposed |
| --- | --- | --- |
| GitHub Pages or another static host | Loading the site and its files | Normal hosting logs and request metadata, which can include IP address and user agent |
| Esri, OpenStreetMap or OpenTopoMap tiles | Loading or panning the map | IP address, requested map tiles and normal request metadata |
| jsDelivr | Only if the local boundary files fail and the TopoJSON fallback is needed | Normal CDN request metadata |
| Outbreak Watch feed | During FRT startup when `outbreakFeed` is configured | Normal feed request metadata; FRT does not intentionally add trip entries to the feed URL |
| OpenStreetMap Nominatim | Only when the user submits a place search | The search text, IP address and normal request metadata |
| GitHub issue links | Only when the user clicks one | A prefilled country, data version and selected exposures; the user must not add patient details |
| Embedded Outbreak Watch tab | When the user opens that tab | Third-party content and storage. The reviewed partner page stores country/date entries in its own `localStorage` |

Do not enter names, NHS numbers or other patient identifiers. Local information-governance, clinical-safety and security review is still required before any routine NHS use.

## 2. Folder layout

The deployed site is flat at the repository root. It does not use the old `css/`, `js/` or `data/` layout.

```text
index.html                 page structure, warnings, sources and changelog
style.css                  styling
config.js                  partner, feed and issue-link settings
engine.js                  matching and report logic; also runs in Node
app.js                     map, forms, feed integration and downloads
countries.csv              country to region, subregion, tags and aliases
exposures.csv              exposure checklist labels, groups and prompts
pathogens.csv              pathogen names, incubation ranges, HCID flags and notes
exposure_map.csv           rules: where + exposure -> pathogen
alerts.csv                 hand-maintained current outbreak notes
hcid_risk.csv              local HCID rows and provenance
areas.geojson              mapped sub-national risk areas
countries-iso3.geojson     ISO3-keyed Natural Earth 50m country boundaries
version.txt                data/content release date shown in reports
.nojekyll                  GitHub Pages marker

README.md                  authoritative project and deployment documentation
API.md                     partner API and feed trust documentation
GOVERNANCE.md              review, privacy, security and release responsibilities
REVIEW-CHECKLIST.md        outstanding clinical and geography review
THIRD_PARTY_NOTICES.md     software, data and map notices
SECURITY.md                security scope and reporting route
CITATION.cff               citation metadata
frt-exposure-tool-README.md deprecated duplicate; points to this README
frt-exposure-tool.zip      generated release package; rebuild after changes

scripts/                   generators, audits, tests and release tooling
```

The audit also reviewed a saved Outbreak Watch `partner-index.html` snapshot. It is not present on `main` at the audited base commit and is not part of this update or the release ZIP.

## 3. Run locally and deploy

The page uses `fetch`, so do not open `index.html` directly from disk. From the repository root:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>.

For GitHub Pages, deploy the `main` branch from `/ (root)`. Upload the contents of the generated `frt-exposure-tool.zip`, not the enclosing folder, if creating a new site. Keep all runtime files together at the root. Do not use the old 22 Nov 2026 ZIP: it contains the obsolete layout and outdated clinical data.

Rebuild the ZIP after applying updates:

```bash
python3 scripts/build-release-zip.py
```

The script checks that every required runtime file exists, writes a SHA-256 manifest and creates a deterministic ZIP. It does not deploy anything.

**NHS use:** talk to the local Clinical Safety Officer about DCB0129/DCB0160 and obtain clinical, information-governance and security sign-off. Memory-only FRT state reduces persistence but does not remove third-party requests, partner storage, hosting logs or clinical-safety risk.

## 4. Updating the data

Edit a CSV on GitHub or in Excel, saving as CSV UTF-8. Lines starting with `#` are comments.

After any clinical or geography data change:

1. Update `version.txt`. This is the data/content release date, not a semantic software version. Code cache keys in `index.html` are separate.
2. Open the Data tab and resolve broken references and boundary gaps.
3. Run the validation and regression commands in section 7.
4. Record the reviewer, date, source revision and scope in `REVIEW-CHECKLIST.md`. Do not mark rows checked merely because a website or mapping change was made.
5. Rebuild `frt-exposure-tool.zip` if the downloadable package is distributed.

### How a rule works (`exposure_map.csv`)

| where | except | exposure | pathogen | note | source |
| --- | --- | --- | --- | --- | --- |
| `schisto` | | `freshwater` | `katayama` | | BIA2025 T2 |
| `GLOBAL` | `rabies_free` | `dog` | `rabies` | | NEJM2017 T1 |
| `KEN;TZA` | | `tick` | `atbf` | Game parks | NEJM2017 |

`where` and `except` take `;`-separated values:

- `GLOBAL`: everywhere.
- An ISO3 code such as `KEN`.
- A region or subregion from `countries.csv`.
- A tag from `countries.csv`, such as `malaria_high`, `lassa`, `cchf` or `aedes`.

The special exposure `any` applies to every stay in the matching country. To add a country to an existing risk, edit its tags. To add a pathogen or exposure, add its row and then add the relevant rules.

### Sub-national risk areas (`areas.geojson` + `area_tags`)

By default a risk applies to the whole country. For an area-limited risk:

1. Put the tag in the country's `area_tags` column as well as `tags`.
2. Add a shape to root-level `areas.geojson` with that tag. A pin inside picks up the tag; a pin outside does not.

The report then:

- Lists the risk normally inside the area and names the area.
- Moves it to **Not at this pin** outside the area, rather than silently dropping it.
- Marks it **AREA NOT ASSESSED** when no pin is available.

The outlines are rough and remain subject to the checks in `REVIEW-CHECKLIST.md`. They include valley fever, histoplasmosis, Lyme disease, RMSF, plague/TBRF, selected malaria zones, leishmaniasis and other mapped risks.

To redraw an area, open root-level `areas.geojson` in <https://geojson.io>. Preserve a unique `id` and set `name`, `countries`, `tags`, `note` and `source`. Check pins inside and outside after saving.

### CDC malaria zones

For 34 countries, malaria comes from zones traced from CDC Yellow Book maps and tagged `malaria_cdc_chemo`, `malaria_cdc_rural` or `malaria_cdc_avoid` in `areas.geojson`. These are approximate traced shapes, not authoritative boundaries. Edges, small islands and city circles require the visual checks listed in the review checklist.

### High consequence infectious diseases (`hcid_risk.csv`)

One row per country or area and HCID, principally transcribed from UKHSA guidance. Columns are `country`, `area`, `hcid`, `category`, `category_text`, `last_reported`, `show`, `notes`, `source` and `checked`.

For HCIDs, countries come from this file rather than the `where` column in `exposure_map.csv`. The report lists reported HCIDs, categories, years, areas, timing windows and linked exposures. It does not estimate risk.

**Current review hold:** all 308 rows are marked checked `2026-11-23`. Re-review against the UKHSA page updated 24 Dec 2026 is pending. Do not bulk-change `checked` to 24 Dec without performing and recording that review.

### Current outbreaks (`alerts.csv`)

| Column | Meaning |
| --- | --- |
| `where` | Countries, regions or tags |
| `pathogen` | Optional pathogen id; if set, the alert also adds that pathogen to the assessment |
| `title`, `detail` | Text shown on the stop card and in the report |
| `date_checked` | When the source was last verified |
| `review_by` | After this date the alert is flagged STALE |
| `source_url` | Original source link |

At audit time there was one local alert, checked 22 Dec 2026 with review due 29 Dec 2026. Its Ebola case figure is behind the ECDC page updated 23 Dec 2026, so the alert requires source re-check even though its `review_by` date has not passed.

### Partner outbreak feed

`config.js` currently reads the Outbreak Watch HTML page. The partner's 21 Dec 2026 snapshot is draft and unverified. Feed rows carry `feed`, `feed_label` and `feed_status` metadata so the interface, Data tab, API output and downloaded reports can distinguish them from local UKHSA rows.

The HTML integration extracts the marked `SNAPSHOT` block and executes it using `new Function`. This trusts executable content from the partner origin. The draft warning reduces clinical misinterpretation risk but does **not** remove that security risk. Replace HTML evaluation with a validated JSON feed, then remove or explicitly reapprove `outbreakFeedStatus` only after the partner owner approves the data for FRT.

See [API.md](API.md) and [SECURITY.md](SECURITY.md).

### Review cadence

- Weekly or monthly outbreak surveillance is separate from a full clinical review.
- The next scheduled full clinical review remains 10 Mar 2027, or earlier when a clinical source changes.
- Suggested outbreak routine: NaTHNaC outbreak surveillance and latest news, UKHSA Outbreaks under monitoring, UKHSA HCID country-specific risk, and malaria sources.
- Record what was checked, by whom, on what date and against which source revision. An administrative metadata review is not clinical approval.

## 5. Map data and country detection

- **Default base map:** Esri Street Map with English labels. Alternatives are OpenStreetMap local-language labels, Esri light grey, OpenTopoMap and Esri satellite. Edit the `bases` list in `app.js` to change them. Provider attribution and usage terms still apply.
- **Preferred boundaries:** root-level `countries-iso3.geojson`, generated from `world-atlas@2.0.2` / Natural Earth 1:50m and keyed by ISO3.
- **Fallbacks:** the loader tries `countries-50m.json` if a maintainer supplies it, then the pinned jsDelivr TopoJSON URL. No local TopoJSON fallback is currently included. Fallbacks do not contain the ISO3 crosswalk or project Crimea policy, and the Data tab warns when one is used.
- **Territory crosswalk:** selected territories register to their sovereign country, including Jersey/Guernsey/Isle of Man to GBR, Cook Is./Niue to NZL and N. Mariana Is. to USA. The full reproducible mapping is in `scripts/build-boundaries.js` and should be reviewed as project policy.
- **French overseas departments:** GUF, MTQ, GLP, REU and MYT are split from France using the existing `OVERSEAS` boxes. No replacement geometry is hand-drawn by the generator.
- **Crimea:** the existing Natural Earth polygon is assigned to UKR as an explicit project policy confirmed by the repository owner on 24 Dec 2026. This is not Natural Earth's default assignment.
- **Coastal fallback:** if normal polygon and overseas-box matching fail, an unmatched pin within 5 km of a generalized polygon edge may snap to the nearest country. Normal matches win. Near-shore sea, lake and disputed-edge pins can therefore be approximate; the country remains manually editable.
- **Known gaps:** Tuvalu has no polygon in the 50m source. Siachen Glacier is deliberately unassigned. Pitcairn proper and some tiny islands can still be missing. No geometry is invented to fill these gaps.
- **Residual visual offset:** fills use Natural Earth 50m geometry while tile borders come from Esri/OSM or other providers. A higher-resolution rebuild or vector-tile basemap would be separate work.

If the map cannot load, use **+ Add without map** and select the country manually.

## 6. Content sources and limitations

Seed material includes:

- Thwaites GE, Day NPJ. *Approach to fever in the returning traveler.* NEJM 2017;376:548-60, Tables 1–3. Source tag `NEJM2017`.
- Thakker C et al. *UK guidelines for the investigation and management of eosinophilia in returning travellers and migrants.* J Infect 2025;90:106328. Source tag `BIA2025`.
- *Fever in Returning Travellers – Infection Quick Reference Guide*, v5 July 2025. Source tag `QRG2025`.
- CDC Yellow Book malaria maps and marine-toxin map, NaTHNaC, UKHSA, ECDC and CDC pages as recorded in individual rows.

Rows marked `Expert` come from general infectious-disease knowledge or partially expert-derived fields. They require review before clinical reliance. Country tags are coarse, and many risks are sub-national and seasonal. Always check current NaTHNaC, UKHSA, CDC and local guidance.

## 7. Verification and release checks

From the repository root:

```bash
node --check engine.js
node --check app.js
node scripts/test-regressions.js
node scripts/test-governance.js
python3 scripts/validate-data.py
python3 scripts/build-review-checklist.py
python3 scripts/build-release-zip.py
```

- `test-regressions.js` runs 41 country-detection checks using functions extracted from the actual `app.js`, including the reported Crimea point, coastal limits, territories and open-sea controls.
- `test-governance.js` runs 10 checks covering feed provenance, draft and clinical-currency warnings in short and detailed reports, Expert area provenance, API `review_status` metadata and required governance text.
- `validate-data.py` parses all six CSVs and both GeoJSON files and reports broken references.
- `build-review-checklist.py` reconciles Expert-row coverage while preserving existing tick states. It is idempotent.
- `build-release-zip.py` verifies required files, writes `scripts/release-manifest.json` and builds a deterministic ZIP.

At the 24 Dec 2026 release candidate, syntax checks passed, boundary regressions passed 41/41, governance checks passed 10/10, and full data validation reported no errors with only the known Tuvalu boundary warning. The boundary rebuild and checklist generator were byte-identical on rerun. Generated results are stored under `scripts/`.

Boundary regeneration uses:

```bash
curl -o scripts/countries-50m.topojson https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json
node scripts/build-boundaries.js
node scripts/test-regressions.js
```

## 8. License and citation

No project-wide license has been added by this update. The maintainer must choose and publish one before describing the project as open source or granting reuse rights. Third-party components and data retain their own terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Citation metadata is provided in [CITATION.cff](CITATION.cff).
