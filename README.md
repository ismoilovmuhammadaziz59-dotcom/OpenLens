# OpenLens

Public procurement research and transparency platform for Uzbekistan.

**[Explore the live platform](https://openlens-civic-data.devotedimpala64.chatgpt.site)** · English / Uzbek / Russian

## Purpose

OpenLens brings selected official procurement disclosures, contract records, price certificates and institutional reports into a searchable research interface. It helps people examine spending patterns, compare comparable prices, and identify observations that may warrant human review. Statistical flags are not findings of corruption or wrongdoing.

## Snapshot (16 December 2026)

| Dataset | Observations |
| --- | ---: |
| Searchable observations | 21,340 |
| DXMAP contracts | 2,545 |
| Price certificates | 3,753 |
| Institutional disclosures | 1,837 |

These are distinct collections, not a count of unique national contracts or payments. Published counts may change as the live site is updated.

## Technical architecture

- Browser frontend: HTML, CSS and JavaScript, with a responsive dashboard and three interface languages.
- Server: JavaScript Worker, with SQLite-compatible Cloudflare D1 database bindings and labeled snapshot fallbacks.
- Data ingestion: Python import scripts with source provenance, identifier deduplication and conservative rejection rules.
- Analytics: descriptive supplier concentration, relationship and price comparisons, robust statistical screening and retrospective model validation.
- Quality: automated regression tests and source-linked research methodology.

## Repository scope

This repository contains application source, database schema, import scripts and tests for review. It is not a standalone deployment of the live website. Production datasets, original authenticated portal exports, generated deployment bundles, personal account details, hosting configuration, credentials and research archives are intentionally excluded. The existing hosted platform remains the working public demonstration. Some scripts/tests require the separately maintained datasets or report artifacts to reproduce the production build.

See [technical history and methodology](docs/methodology.md) for limitations and implementation notes. The live platform includes direct source references and available research downloads.

## Research limitations

OpenLens does not cover every procurement in Uzbekistan. Exact product codes do not necessarily establish equivalent specifications. Report dates, contract dates and actual payments are different concepts. Unverified amounts and identities are not inferred. Independent research validation and a comprehensive independent security audit remain pending.

## Use

For reviewers and university admissions officers: start with the live platform linked above, then examine the source in `web/`, `worker/`, `scripts/` and `drizzle/`. No license for redistribution of underlying third-party records is granted by this repository.

## Scheduled disclosure collection

The [institutional collector](scripts/collect_institutional.py) checks 11 official source pages, uses bounded transient-error retries, verifies file signatures and SHA-256 fingerprints against 91 known report URLs, and stages new or revised reports for review. The weekly workflow runs Mondays at 09:23 Tashkent time and uploads metadata only, not private identifiers or original files. It never overwrites production records; original source bytes and validated row extraction are required for ingestion. Run `python -m unittest discover -s scripts -p 'test_collect*.py'` to test. Current institutional snapshot: 3,230 observations; target of 3,000 reached. The collection workflow is not independent research validation.

## December 21 — DXMAP price-reference expansion

Twenty saved DXMAP E-ma'lumotnomalar pages contained 2,000 rows (19 distinct file hashes). Deduplication retained 1,878 new certificate IDs and removed 122 duplicate occurrences; no conflicting or invalid rows were identified. The hosted snapshot now contains 5,631 price certificates across 1,992 product codes and 23,843 searchable observations. Institutional disclosures remain 1,837 and budget observations remain 1,040. Price references are not institutional procurement disclosures or confirmed payments. Unavailable dates, units and specifications are not inferred. Source hashes and provenance are recorded in the hosted data; original authenticated HTML and taxpayer identifiers are not published. This is a captured sample, not an independently validated official total.

## December 21 — BRB institutional disclosures

The official 2026 H1 [Business Development Bank procurement workbook](https://brb.uz/assets/2-xisobot-2026.xlsx) adds 1,393 distinct lot-linked observations, bringing institutional coverage to 3,230 and universal search to 25,236 observations. From 1,815 candidate rows, 9 already indexed rows, 47 invalid/non-record rows, 78 duplicate occurrences and 288 conflicting occurrences were excluded. Amounts are withheld because scale is not independently verified. Supplier names and tax identifiers are omitted. The hosted dataset retains original source URL, SHA-256, worksheet, row and date. The new records do not enter price models or provide independent fraud-validation evidence. Reproduce with scripts/import_brb_lots.py and the original workbook.
