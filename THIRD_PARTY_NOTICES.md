# Third-party software, data and map notices

This file does not choose a license for FRT itself. Third-party material retains its own terms. Links and license texts below were checked on 24 Dec 2026 unless noted otherwise.

## Leaflet 1.9.4

Loaded from `https://unpkg.com/leaflet@1.9.4/`; not bundled in the release ZIP.

- Project: <https://github.com/Leaflet/Leaflet>
- License: BSD 2-Clause, from <https://github.com/Leaflet/Leaflet/blob/main/LICENSE>
- Copyright (c) 2010-2026 Volodymyr Agafonkin
- Copyright (c) 2010-2011 CloudMade

```text
BSD 2-Clause License

All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## topojson-client 3.1.0

Loaded from `https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/`; not bundled in the release ZIP.

- Project: <https://github.com/topojson/topojson-client>
- License: ISC, from <https://github.com/topojson/topojson-client/blob/master/LICENSE>

```text
Copyright 2012-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```

## world-atlas 2.0.2

The pinned source is `https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json`. `countries-iso3.geojson` is derived from that source with ISO3 keys, a territory crosswalk, overseas splits and the documented Crimea project policy.

- Project: <https://github.com/topojson/world-atlas>
- License: ISC, from <https://github.com/topojson/world-atlas/blob/master/LICENSE>
- The repository was archived and made read-only on 3 Mar 2023; the FRT URL remains version-pinned.

```text
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```

## Natural Earth 1:50m

Natural Earth raster and vector data are in the public domain according to the [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/). Permission and attribution are not required. The suggested credit is:

> Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com.

Natural Earth does not accept responsibility for accuracy, content, design or use. FRT's crosswalk, overseas splits, Crimea assignment and coastal fallback are local modifications and must not be attributed to Natural Earth as its defaults.

## OpenStreetMap and Nominatim

OpenStreetMap attribution is displayed in `app.js`: `© OpenStreetMap contributors`. The copyright page linked by the site is <https://www.openstreetmap.org/copyright>.

Place searches are sent to `https://nominatim.openstreetmap.org/search` only when submitted by the user. The deploying maintainer must review the current Nominatim usage policy, tile usage policy, privacy implications and volume limits before production or high-volume use.

## Esri basemaps

Esri Street Map, Light Grey and Satellite tiles are requested from `server.arcgisonline.com`. Attribution strings are embedded in `app.js`, including the provider credits supplied there. Use is subject to the applicable Esri and underlying data-provider terms. Those terms and production volume limits still require maintainer review; this notice does not assert a license not verified during the audit.

## OpenTopoMap and SRTM

OpenTopoMap tiles are requested from `tile.opentopomap.org`. The site attributes OpenStreetMap contributors, SRTM and OpenTopoMap, and labels the style CC-BY-SA in `app.js`. See <https://opentopomap.org/> for the provider's current terms. Production use requires review of those terms and attribution requirements.

## Clinical and outbreak sources

UKHSA, NaTHNaC, CDC, ECDC, WHO, NEJM, BIA/Journal of Infection, the FRT Quick Reference Guide and other sources are identified in the CSV `source` fields, README and About tab. These references do not grant reuse rights in the underlying publications or maps. Hand-traced CDC malaria and marine-toxin areas, and all Expert-derived rows, require source and permission review before redistribution or clinical reliance.

## Outbreak Watch

Outbreak Watch is a separate third-party project at <https://outbreak-watch.github.io/>. Its 21 Dec 2026 snapshot labels itself draft for colleague feedback, not verified or approved for use. FRT does not relicense that content. The current HTML feed executes partner-supplied JavaScript; see `SECURITY.md`. The embedded partner page also has separate storage and privacy practices. A saved `partner-index.html` audit snapshot of that third-party page was reviewed. It is not present on `main` at the audited base commit and is excluded from the manual update and FRT release ZIP.
