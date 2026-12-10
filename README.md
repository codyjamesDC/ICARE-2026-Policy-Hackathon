# EDU-MONEYTOR

**Team:** CAPture the Gap

**Name:** EDU-MONEYTOR, a play on “EDU-MONITOR.”

## 1. Project Title and Overview

**EDU-MONEYTOR** helps public agencies and communities review how local governments report Special Education Fund (SEF) collections and spending. It combines a ranked LGU table, action groups, regional summaries, and place profiles so users can find records that merit follow-up.

The Bureau of Local Government Finance (BLGF) SEF panel is the source of truth for reported collections and expenditures. Other datasets supply geographic identity, peer attributes, education need, and regional context. EDU-MONEYTOR is decision support: **a flag is a request to review records, not a finding of wrongdoing or an instruction to move funds.**

Associations and flags do not establish inefficiency or wrongdoing.

The browser interface offers **View as** presets for national/regional reviewers and Local School Boards/LGUs. Analyst capabilities are included in the national/regional preset. The selected preset changes presentation and follow-up guidance, never the underlying scores. An LGU profile includes a read-only FY 2019–2025 yearly indicator table; it does not record staff follow-up actions.

The interface has five areas: Overview, Find an LGU, Follow-ups, Explore, and Method & Sources. There is no Simple/Advanced toggle (removed 10 December 2026): pages start with the essentials, and details open where they are needed through “More columns”, expandable evidence sections, and the Parameters panel.

### Features

- **Find and follow up:** search any LGU, filter by region and action group, and work through a follow-up queue grouped by reason.
- **LGU profiles:** why a record was flagged, what to check next, data coverage, and yearly evidence.
- **Maps:** a 2D map by default and an optional 3D view that shows one indicator as height, both with a full-screen option.
- **Reports:** a printable A4 report for one LGU (**Preview report** on its profile) and a regional summary. Use the browser’s Print / Save as PDF.
- **Export:** the **Generate** button downloads the filtered LGU list as CSV, or opens the PDF summary for a selected region.
- **Light and dark themes.**

## 2. Team Members

| Name | Role / degree program or affiliation |
|---|---|
| Cody James Dela Cruz | BS Computer Science |
| Xena Margaret Salibio | BS Development Communication |
| Vince Jermaine Ilagan | BS Computer Science |
| Cassandra JC Murillo | BS Sociology |
| Dr. Aileen Lapitan | Faculty adviser, Center for Strategic Planning and Policy Studies (CSPPS), UPLB |

## 3. Policy Overview

LGUs collect a 1% real property tax for the SEF. Their reports can show a **collection–spending gap** in a fiscal year, repeated years with a low spending-to-collection ratio, or spending grouped under General Administration and Others rather than identified by school level. Those patterns deserve follow-up, but the available SEF panel does not contain approved budgets, obligations, balances, or school-level recipients.

EDU-MONEYTOR organizes review around three questions:

1. **Spending gap:** Which LGUs repeatedly report spending well below collections in the same year?
2. **Traceability gap:** Which reports give too little detail about the school level supported?
3. **Need gap:** Where does high measured education need coincide with low **reported LGU SEF spending per public learner**?

The intended users are DILG, DepEd schools division offices, COA and internal auditors, Local School Boards, policymakers, and communities. Proposed follow-ups include asking for supporting financial records, improving school-level reporting, and reviewing national support for high-need places. The tool does not establish whether reported amounts were available for reallocation, nor does it measure learning impacts.

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Data processing and methods | Python 3.14, pandas, NumPy, SciPy, PyArrow |
| Source files | BLGF and context CSV files; PSA workbooks read with openpyxl |
| Published analytical outputs | CSV, Parquet, and JSON in `outputs/` |
| API | FastAPI with Uvicorn (`api/main.py`, `api/engine.py`) |
| Browser interface | React, TypeScript, Vite, and Plotly.js (`web/`, built to `web/dist/` and served by FastAPI) |
| Verification | `pytest` for pipeline, method layer, and API; `npm run build` and `npm run lint` for the frontend |

The application is designed to run locally with Python and npm. Docker is not required.

## 5. Methodology

### Inputs and validation

The pipeline reads `data/LGF/SEF/lgu_sef_2009_2025.csv` without modifying it. It pairs Income and Expenditures rows using fiscal year, region, province, LGU name, and **LGU type**. A province government remains separate from a same-named municipality or city. The reviewed SEF-to-PSGC crosswalk assigns 10-digit PSGC codes for joins. Ambiguous or unmatched places are reported and excluded from PSGC-based rankings.

Reported SEF collections come from `Income | RPT Collections (SEF)`; spending comes from `Expenditures | Total Expenditures`. The total is never added to its expenditure categories. The pipeline checks duplicate keys, missing sheets, category reconciliation, invalid values, join coverage, and agreement between SEF collections and the BLGF SRE SEF line. Exceptions and coverage are published in `outputs/exceptions.json` and `outputs/coverage.json`.

### Indicators and scoring

| Indicator | Calculation and interpretation |
|---|---|
| Spending-to-collection ratio | Reported spending ÷ reported collections for a valid LGU-year. Undefined when collections are zero or invalid. A value above 100% can reflect prior balances and is not penalized. |
| Collection–spending gap | `max(collections − spending, 0)` for the same year. This is an arithmetic difference, not a cash balance. |
| Repeated low spending | Count of valid FY 2019–2025 years with ratio below **T = 0.60**; the default chronic flag requires **K = 4** low years. |
| Traceability share | (General Administration + Others) ÷ reported spending. These categories can include legitimate costs; the indicator asks for more detail. |
| Need gap | Peer-ranked need minus peer-ranked reported SEF spending per public learner. LGU need weights 2023 poverty at 75% and SY 2024–25 learners per public school at 25%. Spending per learner uses the FY 2022–2024 average, with at least two valid years. |
| Risk score | Weighted mean of peer percentiles: spending **30%**, traceability **30%**, need gap **30%**, and ratio volatility **10%**. Missing components are disclosed and the available weights are renormalized. |

LGUs are compared within LGU type and income-class peer groups, with small cohorts merged according to a documented rule. A spending score, chronic flag, or action group requires **at least five valid years out of FY 2019–2025**. Missing years are never counted as low or non-low. Positive collections with zero reported spending trigger verification; dependent conclusions are suppressed.

Each LGU receives one action group: **Priority review**, **Technical assistance**, **National support candidate**, **Reporting fix**, **Insufficient data**, or **No major flag**. Groups are review prompts, assigned in that order from the published rules. Province governments are scored within their own peer group and are never summed with their municipalities. Regional results aggregate city and municipal results; regional literacy is never treated as a municipality's own value.

The implemented pipeline and its output metadata define the current calculations. See [the PRD](AGENTS/PRD.md), [method code](sefwatch/core.py), [pipeline](pipeline/build_sefwatch.py), and [rule configuration](config/rules.v1.json). The current pipeline applies the five-of-seven coverage gate; the rule configuration is being aligned with it.

## 6. Insights and Analyses

The current generated snapshot in `outputs/coverage.json` uses the FY 2019–2025 scoring window and rule version 1.0.0. These are descriptive counts from the pipeline, not findings about individual LGUs:

| Measure | Current snapshot |
|---|---:|
| LGUs in the processed panel | 1,716 |
| LGUs with at least five valid scoring years | 1,541 |
| LGUs meeting the default repeated-low-spending rule | 286 |
| Priority review action group | 65 |
| Technical assistance action group | 221 |
| National support candidate action group | 155 |
| Reporting fix action group | 403 |
| Insufficient data action group | 175 |
| No major flag action group | 697 |
| Regions in the summary | 18 |

The **286** repeated-low-spending LGUs split between Priority review (65) and Technical assistance (221) under the current typology. The **175** Insufficient data records call for source verification before substantive interpretation. Join coverage in `outputs/coverage.json` and `outputs/geo_coverage.json` shows **1,716** PSGC-resolved SEF LGUs across **18** regions (`28,911` matched LGU-years, `0` ambiguous/unmatched), **1,634 / 1,634** city/municipality enrolment and boundary-shape matches, **1,632 / 1,634** city/municipality poverty matches, and **99.993%** agreement between SEF and SRE collections across `28,910` matched LGU-years.

These results support three policy recommendations: request budgets, obligations, disbursements, and balances when repeated low spending is flagged; require clearer school-level SEF expenditure reporting; and review national support where measured need is high but reported LGU SEF spending per public learner is low. Regenerate the pipeline before citing figures in a final policy brief or pitch.

## 7. Setup and Installation Guide

**Requirements:** Python 3.14, Node.js 22.12 or newer, npm, and the supplied `data/` files. From the repository root:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m pipeline.fetch_boundaries   # if boundaries are not yet present
.venv/bin/python -m pipeline.build_sefwatch
.venv/bin/python -m pytest -q
cd web
npm ci
npm run build
npm run lint
cd ..
.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/` for the full dashboard (served from `web/dist/` alongside the JSON API) and `http://127.0.0.1:8000/docs` for interactive API docs. For frontend development with hot reload, keep the FastAPI server running on port `8000` and run `npm run dev` inside `web/`. For more setup detail, see [docs/SETUP.md](docs/SETUP.md).

## 8. Data Source(s)

The files below are the sources used by the current pipeline. `outputs/meta.json` records their versions and checksums; the corresponding data dictionaries in `docs/` describe units and caveats.

| Source | Use | Local file or source link |
|---|---|---|
| BLGF Special Education Fund panel, FY 2009–2025 | Authoritative reported SEF collections and expenditures | `data/LGF/SEF/lgu_sef_2009_2025.csv`; [SEF dictionary](docs/DATA_DICTIONARY_SEF.md) |
| BLGF Statement of Receipts and Expenditures | Collection cross-check | `data/LGF/SRE/lgu_finance_1992_2025.csv`; [SRE dictionary](docs/SRE_DATA_DICTIONARY.md) |
| BLGF Annual Regular Income | Income-class fallback | `data/LGF/ARI/lgu_ari_2009_2025.csv`; [ARI dictionary](docs/DATA_DICTIONARY_ARI.md) |
| PSA PSGC, 3Q 2026, and reviewed SEF crosswalk | LGU identity, region, and peer attributes | [PSA PSGC](https://psa.gov.ph/classification/psgc); `data/External/PSGC-3Q-2026-Publication-Datafile.xlsx`; `data/External/sef_psgc_crosswalk.csv` |
| PSA 2023 municipal Small Area Estimates | Municipal poverty and estimate reliability | [PSA 2023 SAE tables](https://psa.gov.ph/statistics/poverty/stat-tables/released/2023%20SAE); `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` |
| PSA subnational poverty series | HUC and regional poverty | `data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.csv`; [poverty dictionary](docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md) |
| DepEd public school enrolment, SY 2024–25 | Public learners and schools | `data/External/Enrollment/Enrollment-in-SY-2024-2025/Enrollment in SY 2024-2025/enrollment_2024-25.csv`; [DepEd enrolment source](https://www.deped.gov.ph/?s=Enrollment) |
| PSA FLEMMS 2024 regional series | Regional literacy context | `data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.csv`; [literacy dictionary](docs/DATA_DICTIONARY_Regional_Learning_Literacy.md) |
| BetterGov Open Budget DepEd GAA panel | Regional appropriation context | `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv`; [Open Budget dictionary](docs/DATA_DICTIONARY_Open_Budget_Data.md) |
| Philippine Administrative Boundaries (faeldon/philippines-json-maps, PSGC 3Q 2026, MIT) | Simplified region and city/municipality polygons | [philippines-json-maps](https://github.com/faeldon/philippines-json-maps) (underlying OCHA/NAMRIA/PSA boundaries, CC BY-IGO); `data/External/boundaries/` |

Supplemental public sources must be disclosed to the organizers and cited on charts that use them. The [outside-source notice](docs/EXTERNAL_SOURCE_NOTICE.md) is a draft and has not been sent.

## 9. Video Pitch Presentation Link
https://www.youtube.com/watch?v=7jAVI-u3SXU

## Future work

These are not yet done:

- Test the first-time-user and analyst journeys with intended users ([test kit](AGENTS/USER_TESTING.md)).
- Request approved budgets, obligations, disbursements, and balances, so that budget utilization can be measured ([data request](AGENTS/DATA_REQUEST.md)).
- Request SEF spending reports by school level to close the traceability gap.

## Responsible use

Read [Responsible Use of Data, Algorithms, and AI](ETHICAL_USE.md) before interpreting or sharing repository analyses. EDU-MONEYTOR flags are prompts for human review, not findings of wrongdoing or instructions to move funds.
