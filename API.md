# FRT tool – API for partner sites

The FRT tool is a static site, so its API is its data files plus `engine.js`. Base address: `https://g4d3.github.io/frt/`.

There is no FRT application backend. This does not mean that no network data is exchanged. Static hosting logs, map providers, the configured outbreak feed and Nominatim place searches receive normal request data. Place-search text is sent to OpenStreetMap Nominatim only when the user searches. The embedded Outbreak Watch site has separate storage practices and currently stores country/date entries in its own `localStorage`.

FRT is educational and not approved for clinical application. Clinical review is incomplete; see `REVIEW-CHECKLIST.md`. A 24 Dec 2026 currency audit found that the local Ebola alert is behind ECDC's 23 Dec update and that Nipah coverage in Telangana requires review against the current UKHSA page. Consumers must show these warnings and check the original sources rather than treating the data as clinically current.

## 1. Embed the whole tool

```html
<iframe src="https://g4d3.github.io/frt/?embed=1" title="FRT educational travel exposure tool" style="width:100%;height:90vh;border:0"></iframe>
```

`?embed=1` hides the two large tool tabs. `?app=watch` opens the third-party Outbreak Watch tab. That tab is draft, unverified and not approved for clinical use; embedders must retain equivalent warnings and assess the partner's privacy and security practices independently.

## 2. Call the engine from JavaScript

```html
<script src="https://g4d3.github.io/frt/engine.js"></script>
<script>
FRT.load('https://g4d3.github.io/frt/').then(db => {
  const r = FRT.query(db, {
    country: 'KEN',
    lat: -0.09, lng: 34.77,
    exposures: ['mosquito', 'freshwater'],
    arrive: '2026-11-01', depart: '2026-11-05', onset: '2026-11-10'
  });
  console.log(r);
});
</script>
```

`FRT.load(base)` fetches the local CSV, GeoJSON and version files. It does **not** fetch or merge the configured Outbreak Watch feed; that integration is performed by `app.js` in the full page.

`FRT.query` returns:

| Field | Meaning |
| --- | --- |
| `version` | Data/content version from `version.txt` |
| `review_status` | `{status: "incomplete", warning}`; consumers must retain this clinical-currency warning |
| `country` | `{iso3, name}` |
| `pin_areas` | Names of mapped areas containing the pin |
| `possible[]` | Pathogen, incubation, timing, area-assessment and exposure fields |
| `not_at_this_pin[]` | Risks occurring elsewhere in the country but not at the pin |
| `hcid[]` | Listed HCIDs, areas, timing window and provenance fields |
| `alerts[]` | Local or feed alerts with provenance fields |

HCID provenance fields are `feed`, `feed_status`, `source` and `source_labels`. Each entry in `areas[]` also carries `source`, `last_reported`, `feed`, `feed_label` and `feed_status`, so an Expert-sourced area is not hidden behind a UKHSA country row. `ukhsa_category` is populated only for a local country row whose source starts with `UKHSA`, not for partner or Expert rows. Alert provenance fields are `feed`, `feed_label` and `feed_status`. Consumers must retain `review_status.warning` and `draft-unverified` warnings and must not relabel partner or Expert rows as UKHSA.

Other functions:

- `FRT.table(db)` returns every country → exposure → pathogen row. With the 24 Dec 2026 data it returns 46,915 rows; recalculate after data changes rather than treating that count as fixed.
- `FRT.areasAt(db, lat, lng)` returns mapped risk areas at a point.
- `db.exposures` and `db.pathogens` contain the exposure and pathogen records.

## 3. Raw data

Files are at the base address, not under `data/`:

`countries.csv`, `exposures.csv`, `pathogens.csv`, `exposure_map.csv`, `alerts.csv`, `hcid_risk.csv`, `areas.geojson`, `countries-iso3.geojson` and `version.txt`.

The columns and review status are described in `README.md` and `REVIEW-CHECKLIST.md`.

## 4. Outbreak feed used by the full page

`config.js` contains:

- `outbreakFeed`: JSON or HTML feed URL. Leave empty to use local files only.
- `outbreakFeedStatus`: currently `draft-unverified`.
- `outbreakFeedWarning`: warning shown in the interface.
- `feedTimeoutMs`: currently 6000 ms.
- `mapFeed(json, db)`: optional custom translator.

Standard feed rows are tagged by `FRT.tagFeedRows(rows, label, status)` with:

```js
{
  feed: true,
  feed_label: "Outbreak watch tool",
  feed_status: "draft-unverified"
}
```

Feed alerts replace a hand-kept `alerts.csv` row for the same country and pathogen. Local `hcid_risk.csv` rows win, so the feed only adds HCID listings not already present. If the feed fails, the full page uses local files and displays a warning.

### Preferred JSON shape

```json
{
  "updated": "2026-12-01T09:00:00Z",
  "outbreaks": [
    {
      "country": "COD",
      "disease": "Ebola",
      "title": "Ebola disease – Kasai province",
      "detail": "Bundibugyo virus; 64 cases",
      "date": "2026-11-30",
      "review_by": "2026-12-14",
      "url": "https://source.example/report"
    }
  ]
}
```

Accepted aliases include `iso3`, `country_code`, `pathogen`, `summary`, `updated`, `reported` and `source_url`. The Outbreak Watch `SNAPSHOT` shape with `asOf` and `events[]` is also understood. Ended and endemic events are skipped. Unknown countries are skipped and reported as skipped rows.

A JSON endpoint must allow cross-site requests from the FRT origin. JSON parsing alone is not sufficient governance: validate the schema, allowed fields, country and pathogen identifiers, URLs, dates and source approval before treating a feed as approved.

### Current HTML trust boundary

The current Outbreak Watch integration extracts text between `/*OUTBREAKS-START*/` and `/*OUTBREAKS-END*/` and executes it with `new Function` to obtain `SNAPSHOT`. This is executable remote content, not passive data parsing. The partner's draft warning does not mitigate code execution or supply-chain risk.

The previously suggested `https://outbreak-watch.github.io/snapshot.json` endpoint returned 404 during the 24 Dec 2026 audit. Do not configure it without first verifying that it exists and contains the expected schema.

**Required follow-up:** publish a versioned JSON snapshot, validate it in FRT, remove `feedFromHTML` and the `new Function` path, and record security and clinical approval before changing `outbreakFeedStatus`.

## 5. Requested Outbreak Watch changes

1. Publish the snapshot as validated, versioned JSON rather than executable HTML.
2. Record an explicit approval status, source revision, owner and review date. Until then, retain `draft-unverified` throughout FRT output.
3. Hide partner tool tabs when embedded with `?embed=1`.
4. Document the partner's `localStorage` keys, purpose, retention and clearance behaviour. The reviewed page uses `tie-legs` for country/date entries.
5. Add the FRT tab on the partner site with the same educational and draft warnings:

```html
<iframe src="https://g4d3.github.io/frt/?embed=1" title="FRT educational travel exposure tool" style="width:100%;height:90vh;border:0" loading="lazy"></iframe>
```
