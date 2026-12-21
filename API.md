# FRT tool – API for partner sites

The FRT tool is a static site (GitHub Pages), so its "API" is its data files plus the engine script. GitHub Pages allows other sites to fetch these files (CORS is open) and to embed the page in an iframe. Nothing is sent back to this site, and no patient data is involved.

Base address: `https://g4d3.github.io/frt/`

## 1. Show the whole tool on another site

```html
<iframe src="https://g4d3.github.io/frt/?embed=1" title="FRT tool" style="width:100%;height:90vh;border:0"></iframe>
```

`?embed=1` hides the two big tool tabs, so they aren't shown twice. `?app=watch` opens the FRT site with the outbreak tab selected.

## 2. Call the engine from JavaScript

```html
<script src="https://g4d3.github.io/frt/engine.js"></script>
<script>
FRT.load('https://g4d3.github.io/frt/').then(db => {
  const r = FRT.query(db, {
    country: 'KEN',                 // ISO3
    lat: -0.09, lng: 34.77,         // optional pin: enables sub-national areas (CDC malaria zones etc.)
    exposures: ['mosquito', 'freshwater'],   // ids from exposures.csv (optional)
    arrive: '2026-11-01', depart: '2026-11-05', onset: '2026-11-10'   // optional: incubation timing
  });
  console.log(r);
});
</script>
```

`FRT.query` returns:

| field | meaning |
|---|---|
| `version` | data version (`version.txt`) |
| `country` | `{iso3, name}` |
| `pin_areas` | names of mapped areas the pin is inside |
| `possible[]` | `{id, name, group, hcid, incubation:{min_days, max_days, text}, timing, area_not_assessed, exposures[]}`. `timing` is `fits`, `early`, `late`, `before` or `unknown` |
| `not_at_this_pin[]` | `{id, name}`: risks that occur elsewhere in the country but not at the pin |
| `hcid[]` | HCIDs that UKHSA lists for the country: `{id, name, ukhsa_category, last_reported, areas[], window}` |
| `alerts[]` | current outbreak notes |

Other functions:

- `FRT.table(db)` returns every country → exposure → pathogen row, about 24,000 rows.
- `FRT.areasAt(db, lat, lng)` returns the mapped areas at a point.
- `db.exposures` and `db.pathogens` are the lists of ids and names.

## 3. Raw data

Raw data is at `countries.csv`, `exposures.csv`, `pathogens.csv`, `exposure_map.csv`, `alerts.csv`, `hcid_risk.csv`, `areas.geojson` and `version.txt`, all under the base address. The columns are described in README.md.

## 4. Outbreak feed this site reads from the partner (config.js → `outbreakFeed`)

The FRT tool reads JSON in this shape. Field names in brackets are also accepted.
The URL can instead point at the Outbreak Watch page itself (HTML): the tool extracts the SNAPSHOT block between the /*OUTBREAKS-START*/ and /*OUTBREAKS-END*/ markers, reads it in the shape in section 5, and flags feed rows STALE 8 days after the snapshot date. Feed alerts replace a hand-kept alerts.csv row for the same country+pathogen; hand-kept hcid_risk.csv rows win, so the feed only adds HCID listings not already shown.

```json
{
  "updated": "2026-12-01T09:00:00Z",
  "outbreaks": [
    {
      "country": "COD",                 // ISO3 or English country name  (iso3, country_code)
      "disease": "Ebola",               // pathogen id or name, optional  (pathogen)
      "title": "Ebola disease – Kasai province",
      "detail": "Bundibugyo virus; 64 cases",            // (summary)
      "date": "2026-11-30",             // last update  (updated, reported)
      "review_by": "2026-12-14",        // optional: shown as STALE after this date
      "url": "https://source.example/report"            // (source_url)
    }
  ]
}
```

Each item becomes:

- an alert, shown as "Current outbreak" in the report (and on the stop card);
- and, if the disease is an HCID (Ebola, Marburg, Lassa, CCHF, MERS, Nipah…), a row in the HCID list for that country, marked "Current outbreak (Outbreak watch tool)".

The disease is matched to the tool's pathogen list by id or by the start of the name. Items for unknown countries are skipped. If the partner's JSON looks different, a `mapFeed(json, db)` function in `config.js` can translate it. If the feed can't be reached within 6 seconds, the tool uses its local `alerts.csv` and `hcid_risk.csv` and says so under the map.

The partner's server must allow cross-site requests (`Access-Control-Allow-Origin: *` or `https://g4d3.github.io`), or the browser will block the fetch.

## 5. For Outbreak Watch (https://outbreak-watch.github.io/): three small changes

1. **Publish the snapshot as a file.** The page currently has `SNAPSHOT` written into index.html between `/*OUTBREAKS-START*/` and `/*OUTBREAKS-END*/`. The scheduled job that rebuilds it could also save the same object as plain JSON (quoted keys) to `https://outbreak-watch.github.io/snapshot.json`. The FRT tool already understands that shape: `asOf` and `events[]` with `title`, `hcid`, `status`, `start`, `end`, `countries[]`, `fig`, `src[{u,t}]`, `sporadic` and `unverified`.
   - Events with `status: "ended"` or `endemic: true` are skipped.
   - `countries` can be English names or ISO3 codes.
   - The disease is read from the title text before the first comma, e.g. "Ebola disease (Bundibugyo)". An HCID row is added only when `hcid` is true.
   - GitHub Pages already allows other sites to read the file, so nothing else is needed.
2. **Hide your tool tabs when embedded.** When the page is opened with `?embed=1`, hide your own top tab bar. The FRT tool shows Outbreak Watch inside its "Outbreak watch tool" tab using that address.
3. **Add the FRT tab on your side**, with the Outbreak watch tab first:
   ```html
   <iframe src="https://g4d3.github.io/frt/?embed=1" title="FRT tool" style="width:100%;height:90vh;border:0" loading="lazy"></iframe>
   ```
