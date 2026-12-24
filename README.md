# [Remand Watch](https://coolcode.ca/remandwatch/)

By Jeffrey Dyer

How many people in custody are still waiting for a court outcome? Compare adult remand averages across Canada and follow Manitoba’s quarterly reports.

<!-- coolcode:guide -->
Compare Ontario’s average daily remand count with the total in provincial custody in 2023/24. Then examine Manitoba’s more recent quarters as a separate series.
<!-- /coolcode:guide -->

## Sources and interpretation

Captured December 24, 2026. Adapted from Statistics Canada [35-10-0154-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3510015401) and [35-10-0175-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3510017501) under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). This does not constitute an endorsement of the adaptation by Statistics Canada.

Run `python3 refresh.py` with Python 3.10 or later and curl on PATH. No key or additional Python packages are needed. Check monthly for releases and revisions. Each changed extraction or supplied set of metadata receives its own folder under editions. The manifest contains the first capture time in UTC, original source URLs and SHA-256 checksums. Repeat downloads with unchanged data and notes reuse the folder.

In counts.csv the fiscal years span 1978/79 to 2023/24. Monthly averages run from March 2020 through March 2024. There are 5,673 rows including 765 missing values. The monthly extract uses the all-sex category. Check the supplied original table metadata for changing definitions, geographic coverage and data revisions. Preserve original status flags. A blank value is unavailable and must never become zero. Some geography and period combinations have no row. Monthly averages do not imply monthly publication.

Calculate remand share using the remand average divided by total actual-in count for the same table, period and geography with a positive total. Use the provinces and territories aggregate when comparing provincial custody. Canada total also includes federal custody and stops reporting in 2023/24. In Ontario in 2023/24 the published averages were 8,024 in remand and 9,364.9 in total, or 85.7%. Average daily occupancy measures people present, distinct from the number of admissions, unique people, bail refusals or offences. The latest data predate the 2026 bail reforms.

## Manitoba supplement

Run `python3 manitoba.py` with the same requirements plus Poppler’s pdftotext. [Manitoba Justice](https://www.gov.mb.ca/justice/cjsm/remand.html) replaces the [quarterly](https://www.gov.mb.ca/justice/cjsm/pubs/adult_remand-quarterly.pdf) and [annual](https://www.gov.mb.ca/justice/cjsm/pubs/adult_remand-annual.pdf) PDF files at fixed addresses. Check monthly. Preserve each new version under manitoba/ because older quarters can roll out. Capture on December 24, 2026 covered 13 fiscal quarters through 2026/27 Q1 and eight fiscal years through 2025/26.

Use Manitoba's published whole percentages. These are rounded and cannot yield exact total custody counts. Keep this series separate from Statistics Canada’s figures. Do not add the annual averages to quarterly averages or splice the series across sources. The latest quarter in the initial capture ended before the July 2026 bail changes.


The collector also reads Manitoba Justice’s [youth quarterly](https://www.gov.mb.ca/justice/cjsm/pubs/youth_remand-quarterly.pdf) and [annual](https://www.gov.mb.ca/justice/cjsm/pubs/youth_remand-annual.pdf) reports into the separate manitoba-youth/ archive. Each population has 13 quarterly and eight annual observations at launch. The display keeps each earlier period when the provincial PDF rolls forward. It takes the last captured version of a repeated period. The national comparison remains adult-only and uses the latest complete edition, excluding federal totals.

Use the area, frequency, period and baseline selectors to check a change over time. A dash indicates that there was no value available for that choice. See the archived Statistics Canada metadata for missing jurisdictions, methodology changes and estimates. Comparisons do not demonstrate causes.


## Expand or customize

The website runs locally in the visitor's browser. Public files live in web/. The site's shared navigation and anonymous aggregate counters receive no selected values. The [public dataset](https://coolcode.ca/remandwatch/data.json) is a JSON export of the same values used for the display. See [the last successful check](https://coolcode.ca/remandwatch/status.json) for the UTC check time. Observation dates and report editions are separate.

Use Python 3.12 on Linux with curl, zoneinfo, Node 24 and Poppler (pdftotext) or equivalent, plus the packages in requirements.txt if present. From a clean checkout run the following commands.

```sh
if test -f requirements.txt; then python3 -m pip install -r requirements.txt; fi
python3 scripts/sources.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

For an offline build use the committed evidence and run only python3 scripts/build.py. To add a source, extend the appropriate parser and its domain checks, register a new program in collection.json if necessary, and update build.py and web/app.js to handle both the older and expanded data. Run scripts/sources.py to validate the extraction and rebuild the export. Do not edit saved editions. Review new classifications and suppression flags, inspect the diff, run the tests and commit the validated data with the code.

The refresh workflow checks weekly at the UTC schedule in .github/workflows/refresh.yml. Its manual dispatch repeats the same check. Each validated run adds a dated receipt in checks/. An unrecognized edition, download error or failed test stops the workflow before the archive commit or Pages upload. The separate guard covers the collector and its own schedule. Update the hub operations inventory alongside any schedule change. Push main for GitHub Pages with Actions as the source. PRs only build and check. Never commit dist/.
