# FRT security policy and trust boundaries

## Scope

This policy applies to the `main` branch of `g4d3/frt` and the generated release ZIP. FRT is educational and not approved for clinical application.

## Current trust boundaries

| Component | Trust assumption | Current risk and required treatment |
| --- | --- | --- |
| Root CSV and GeoJSON files | Repository maintainers review changes | Clinical and geography changes need separate review and regression checks |
| Leaflet 1.9.4 and topojson-client 3.1.0 from CDNs | CDN and package version are not modified | Versions are pinned but Subresource Integrity is not currently set; add SRI or self-host after testing |
| Esri, OSM and OpenTopoMap tiles | Providers return expected map images | IP/request metadata is exposed; provider terms and content availability apply |
| Nominatim place search | OSM returns place data | Submitted search text leaves the browser; do not search patient identifiers |
| Outbreak Watch iframe | Partner origin is trusted as third-party content | Draft content and separate `localStorage` require warning and privacy review |
| Outbreak Watch HTML feed | The partner's marked JavaScript block is safe to execute | **High-risk trust boundary:** `new Function` executes remote content. A draft warning does not fix this |
| GitHub issue links | User reviews before submitting | Prefilled country/version/exposures can leave the browser; never include patient details |

A saved `partner-index.html` Outbreak Watch snapshot was reviewed as audit working material, not as code loaded by the FRT page. It contains draft partner content and the partner's storage logic. It is not present on `main` at the audited base commit and is excluded from the manual update and release ZIP. If a maintainer later adds it to a deployed root, it may be publicly reachable and should have a documented audit purpose.

## Partner feed requirement

The current HTML feed must be replaced with a versioned JSON snapshot and strict validation of schema, identifiers, dates, URLs and allowed fields. Remove `feedFromHTML` and its `new Function` path after migration. Until then, keep the feed disabled or retain the prominent draft/unverified warning and treat the partner origin as fully trusted executable content.

Changing `outbreakFeedStatus` requires explicit partner data approval and security review. It must not be changed merely to remove a warning.

## Reporting a vulnerability

Do not post exploit details, credentials or patient data in a public issue. Use GitHub private vulnerability reporting for `g4d3/frt` if enabled, or contact the repository maintainers directly through their established contact channel. Non-sensitive defects can be reported through [GitHub issues](https://github.com/g4d3/frt/issues/new).

The maintainer should add a dedicated security contact and decide whether to enable private vulnerability reporting.

## Release security checklist

- Review changes to `config.js`, `engine.js`, `app.js` and all external URLs.
- Confirm no trip state is persisted by FRT and no patient identifiers are placed in URLs.
- Confirm partner rows retain provenance and draft warnings in API and report output.
- Run syntax, data, boundary and governance checks.
- Rebuild the ZIP from the reviewed files and verify its manifest.
- Deploy deliberately; generating a package does not deploy it.
