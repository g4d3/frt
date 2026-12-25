# FRT governance, review and release record

Last administrative audit: 24 Dec 2026. Repository base: `main` at `ec335d2df203ae928a49483f5fdac3f19920b337`.

## Purpose and approval status

FRT is a collaborative educational project between Dr Gavin Deas and Dr Angus De Wilton. It is **not approved for clinical application**. It lists possible exposures and reported infections; it does not diagnose, exclude infection or estimate clinical risk.

| Responsibility | Current state |
| --- | --- |
| Project maintainers | Gavin Deas and Angus De Wilton, as named in the About tab |
| Clinical reviewer and sign-off | Not recorded; required before clinical use |
| Information-governance reviewer | Not recorded; required before routine NHS use |
| Security reviewer | Not recorded; remote feed and CDN trust boundaries need review |
| Outbreak Watch data approval | Draft for colleague feedback, not verified or approved for use |
| Project-wide license | Not specified; maintainer decision required |

## Review register at 24 Dec 2026

| Area | Evidence | Status |
| --- | --- | --- |
| HCID table | 308 rows, all checked 23 Nov 2026 against a source labelled 19 Nov 2026 | Re-review pending against UKHSA's 24 Dec 2026 update |
| Nipah geography | Current UKHSA page highlights Telangana; existing area rows cover West Bengal and Kerala but not Telangana | Named clinical and geography review pending; no polygon invented |
| Expert-sourced content | 40 pathogen rows, 21 exposure rules and one HCID row | Row-level review required |
| Review checklist | 141 unticked, 15 partial, zero completed after coverage reconciliation | Not complete |
| Country tags and hand-drawn areas | Manual checks in `REVIEW-CHECKLIST.md` | Not signed off |
| Local outbreak list | Local Ebola detail says `>11,000`; ECDC's 23 Dec 2026 page reports 13,759 confirmed cases using data to 21 Dec | Source re-check and named clinical review pending; `review_by` 29 Dec does not establish currency |
| Country boundaries | 41/41 detection regression checks passed | Technical checks only, not geopolitical or clinical approval |
| Runtime data references | 225 countries, 498 exposure rules, 308 HCID rows, 82 areas and 245 boundary features checked; no errors | Technical validation only; Tuvalu boundary warning remains |
| Website metadata | Layout, privacy, changelog, API count, verification metadata and review wording reconciled; site, reports and API carry currency warnings | Administrative update only |
| HCID source labels | One Expert area row and one `ECDC; UKHSA` row identified; report, Data-tab and API labels generalized | Source label reconciliation only, not clinical review |

Monthly or weekly outbreak surveillance must not be recorded as a full clinical review. The next scheduled full clinical review is 10 Mar 2027, or earlier when a clinical source changes.

## External spot checks on 24 Dec 2026

These were currency and link checks, not validation of every clinical row:

- [UKHSA HCID country-specific risk](https://www.gov.uk/guidance/high-consequence-infectious-disease-country-specific-risk) opened and displayed `Last updated: 24 December 2026`, including a Nipah alert for Telangana.
- [ECDC Ebola disease: Multi-country outbreak 2026](https://www.ecdc.europa.eu/en/ebola-outbreak-democratic-republic-congo-and-uganda) opened and displayed an update of 23 December 2026, with 13,759 confirmed DRC cases using data to 21 December. This conflicts with the local alert's older `>11,000` wording.
- [Outbreak Watch](https://outbreak-watch.github.io/) remained labelled draft and included a 24 Dec daily note; it is not treated as clinical approval.
- `FRT.table(db)` was calculated from the current public data as 46,915 rows, replacing the old API estimate of about 24,000.
- [UKHSA Outbreaks under monitoring](https://www.gov.uk/government/publications/outbreaks-under-monitoring-in-2026) was current to week 51 ending 20 Dec 2026 during the audit.
- NaTHNaC country and outbreak pages opened successfully.
- The [CDC Yellow Book country page](https://www.cdc.gov/yellow-book/hcp/preparing-international-travelers/yellow-fever-vaccine-and-malaria-prevention-information-by-country.html) used in `index.html` opened successfully.
- The [UKHSA Imported Fever Service page](https://www.gov.uk/guidance/imported-fever-service-ifs) opened and displayed an update date of 16 Jan 2026.

## Change control

| Change type | Required action |
| --- | --- |
| Clinical CSV content | Named clinical reviewer, source revision, row-level diff, `validate-data.py`, `test-governance.js`, updated `checked` fields only after review, `version.txt`, changelog and release ZIP |
| Outbreak alert | Original source, `date_checked`, `review_by`, monthly/weekly outbreak log and stale-alert check |
| Partner feed | Security and clinical approval, explicit status, provenance tests, privacy review and validated JSON replacement for HTML evaluation |
| Geography or territory policy | Repository-owner policy decision, generator diff, `test-regressions.js`, Data-tab gap review, documentation and `version.txt` |
| Software | Syntax checks, regression and governance tests, cache-key bump, changelog and release ZIP |
| Administrative metadata | Diff review and documentation checks; do not record it as clinical sign-off |

## Privacy and information governance

FRT trip state is memory-only. Network requests still go to the static host, map and CDN providers, the partner feed and, when used, Nominatim. Place-search text is sent to Nominatim. GitHub issue links can contain country, data version and exposures. The embedded partner page currently stores country/date entries in its own `localStorage` under `tie-legs`.

Do not enter patient identifiers. Local clinical-safety, information-governance and security approval remains necessary. Hosting logs and third-party privacy terms must be assessed by the deploying organisation.

## Release procedure

The GitHub integration used for this audit was read-only. Nothing was pushed, deployed or used to open a pull request.

1. Apply the supplied files manually and review the diff.
2. Move helper files under `scripts/`; do not leave duplicate root-level generators or tests.
3. Run all commands in README section 7.
4. Confirm the Data tab has no unexpected references or boundary gaps.
5. Confirm draft partner warnings appear on the page, stop cards, Data tab and both report formats.
6. Rebuild and inspect `frt-exposure-tool.zip`; remove any older ZIP from distribution.
7. Commit through the maintainer's normal review process and deploy deliberately.

## Open decisions and follow-up

- Complete and record clinical review, especially the 24 Dec 2026 UKHSA HCID update, Nipah coverage in Telangana and the local Ebola alert against ECDC's 23 Dec 2026 update.
- Obtain partner approval or keep the draft warning; replace executable HTML with validated JSON either way.
- Review the embedded partner's storage and privacy behaviour.
- Choose a project-wide license and security contact.
- Add Subresource Integrity or self-host pinned CDN dependencies after testing.
- Consider higher-resolution boundaries or vector tiles for the residual 50m-versus-tile offset.
