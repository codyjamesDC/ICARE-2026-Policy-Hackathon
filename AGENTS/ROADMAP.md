# SEF Watch: Roadmap

**Status:** Proposed implementation plan (aligned to PRD v1.0)
**Date:** 6 December 2026
**Deadline:** 7 December 2026, 1:30 PM PHT (internal; official cutoff 2:00 PM PHT)
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md)

## Objective and release rule

Deliver **SEF Watch**, a self-hosted browser decision-support tool: Python pipeline + FastAPI JSON API + React/TypeScript (Vite) with Plotly.js, served from one local FastAPI process. It flags LGUs on three gaps:

| Gap | Measured by |
|---|---|
| Spending | Spending-to-collection ratio over FY 2019–2025 |
| Traceability | Share of spending under General Administration + Others |
| Need | 2023 poverty and SY 2024–25 learners per school |

The tool has **two geographic levels**:
- **Regional (zoomed out):** 18 regions including NIR. Shows aggregates of city and municipal results plus context (literacy 2024, poverty 2023, GAA FY 2024).
- **LGU (zoomed in):** every LGU in the SEF panel. Each type (municipality, component city, HUC, province government) is scored within its own peer group. Cities and municipalities are shaded on the map; province governments are reached through the table and search.

Follow the PRD §10 build priority. Finish every **Must** end to end before any **Should**, and every Should before any **Could**. If time runs short, ship a working Must set. The wording rules in PRD §2 apply to every screen, label, export and document.

## Phase 0: Setup and contract (Must)

- [ ] Create `.venv` and pinned `requirements.txt` (pandas, numpy, scipy, fastapi, uvicorn, pytest). Scaffold `web/` (React + TypeScript + Vite, Plotly.js).
- [ ] Fix the method defaults:
  - weights S 0.40 / T 0.30 / N 0.20 / V 0.10;
  - T = 0.60 and K = 4;
  - window FY 2019–2025;
  - ratio cap 1.5;
  - at least 3 valid years to score, at least 4 for volatility;
  - peer minimum 15;
  - top 10% for robust flags.
- [ ] Write the versioned rule sheet: the action rules (PRD §7.6), suppression reasons and peer-group merges.
- [ ] Obtain the boundary files (faeldon/philippines-json-maps, PSGC 3Q 2026, MIT). Cite them and notify the Organizing Committee together with the SAE, PSGC and Census sources.

**Exit check:** the environment rebuilds from documented commands; defaults and rules are written down before results are looked at.

## Phase 1: Data pipeline (Must)

- [ ] **SEF:**
  - Split by `source_sheet` and merge on (fiscal year, province, LGU name, **LGU type**). Report duplicate counts with and without LGU type; expect 0 with it, and drop nothing.
  - Use `Total Expenditures` for spending and never also sum the categories. Keep General Admin, Others, Elementary, Secondary and the other categories.
  - Flag zero collections and zero spending (possible non-reporting).
- [ ] **PSGC:** link SEF through the existing reviewed crosswalk (`pipeline/build_sef_psgc_crosswalk.py`). Attach LGU type (municipality / component city / HUC / province government), income class (PSGC, with ARI as fallback) and current region (NIR included).
- [ ] **Need inputs** (cities and municipalities only):
  - 2023 SAE poverty and CV, mapped to PSGC through the correspondence code (City/Mun levels only);
  - HUC and independent-city poverty from the PSA 2023 series;
  - SY 2024–25 public learners and schools via an enrolment → PSGC link, using a reviewed fix table for spelling variants, Manila districts and the Maguindanao split.
- [ ] **Regional context:**
  - FLEMMS 2024 literacy;
  - 2023 regional poverty;
  - learners per school;
  - FY 2024 DepEd OSEC GAA per learner, with the NIR rule (VI + VII + NIR combined, never split).
- [ ] **Validation:** compare SEF collections with SRE `Real Property Tax | Special Education Fund`, and report every join's matched / excluded / unmatched counts in `outputs/coverage.json`.
- [ ] Write the pre-computed tables to `outputs/`: `lgu.csv`, `lgu_year.csv`, `regions.csv`, `coverage.json`, and simplified PSGC-keyed GeoJSON for regions and cities/municipalities.

**Exit check:** a clean rebuild reproduces the same totals; no unexplained duplicate keys or row multiplication.

## Phase 2: Method layer and tests (Must)

- [ ] `sefwatch/core.py` holds pure functions:
  - year metrics (§6.1) and window metrics (§6.2);
  - peer-group percentiles S/T/N/V (§6.3) and the risk score (§6.4);
  - the simulator (§6.5).
- [ ] Unit tests (`tests/`):
  - formulas checked by hand for 3 sample LGUs (one HUC, one with zero collections);
  - the dedupe rule and no double counting;
  - missing components never imputed;
  - contributions sum to the risk score.

**Exit check:** all tests pass; metrics match the hand calculations.

## Phase 3: API (Must)

- [ ] FastAPI endpoints:
  - `/api/risk` (weights, T, K, window);
  - `/api/place/{psgc}` (profile, including the FY 2009–2025 series);
  - `/api/map/{level}` (level = `region` or `lgu`; layer);
  - `/api/simulate`;
  - `/api/meta`;
  - `/api/coverage`.
- [ ] Every response carries the level, periods, weights, T, K, data version, rule version and disclaimer.
- [ ] All calculations stay in Python; the browser never recalculates.

**Exit check:** every endpoint returns within about 1 s locally.

## Phase 4: Core screens (Must)

- [ ] LGU-level map layer (risk score by default; city and municipal shapes), with "not available" hatched or grey.
- [ ] Triage table:
  - columns: rank, LGU, province, region, type, income class, risk, S/T/N/V, pooled ratio, low years, chronic, gap PHP, untraceable share, coverage;
  - filters: region, province, LGU type, income class;
  - CSV export.
- [ ] Place profile:
  - header;
  - **collections vs spending FY 2009–2025** with the shaded gap, the threshold line and low years marked;
  - component breakdown (S/T/N/V with weights and contributions).
- [ ] Simulator: T and K sliders, the window and the "need first" toggle. A results card (LGUs flagged, gap PHP, share in the top need quartile), a regional bar chart and the flagged list. Every output is labeled **hypothetical**.
- [ ] Weight sliders with reset; changes recompute through the API and update the map, table, profile, simulator and context strip together.
- [ ] Source, unit, level and period on every chart; the disclaimer beside every flag; the context strip.

**Exit check:** a user can start the server, open the map, find any LGU, see why it is flagged, and test a rule.

## Phase 5: Should items

- [ ] Regional map layer (pooled ratio, % chronic, untraceable share, gap PHP, median risk) and context layers (literacy, poverty, learners per school, GAA per learner with the NIR rule). Clicking a region zooms to its LGUs.
- [ ] Sensitivity panel: Spearman rank stability for the four alternative settings, and robust flags in the table.
- [ ] Action queue (PRD §7.6) with rule version, inputs and suppression reasons.
- [ ] Province-government view in the triage table (own peer group, filter by LGU type).
- [ ] Profile additions: the spending composition bar and the peer comparison (pooled ratio and untraceable share against the peer median).

## Phase 6: Could items

- [ ] Optional PDF of the place profile (WeasyPrint, built from the same result object).
- [ ] Modified z-score "unusual year" markers and action rule.
- [ ] Equity context panel (v0.10 fairness code), literacy by sex.

## Phase 7: Release (Must)

- [ ] `README.md` with all 9 required sections:
  - overview;
  - team;
  - policy overview;
  - tech stack;
  - methodology (formulas, weights, thresholds, validation);
  - insights and policy recommendations;
  - setup guide;
  - data sources (with outside-source citations);
  - video link.

  Keep the organizers' dataset README as `docs/DATA_REPOSITORY_README.md`.
- [ ] `LICENSE.md` (MIT).
- [ ] Test setup on a clean machine: install, rebuild the data, build the frontend, start one FastAPI server.
- [ ] Wording check: no UI or document text presents "utilization", "idle", "unspent budget", "corrupt" or "misuse" as a finding.
- [ ] Run the PRD §11 acceptance checks.
- [ ] Record the 5-minute video and add its unlisted YouTube link to the README before the cutoff.

**Exit check:** the last commit before the deadline rebuilds and runs from the README alone.

## After the hackathon

- [ ] Seek official approved budgets, obligations, disbursements and balances, so that true budget utilization can replace the spending-to-collection ratio.
- [ ] Seek SEF expenditure reports by school level to close the traceability gap.
- [ ] Add a year selector for other need periods (e.g. poverty 2021 / SY 2021–22).

Automatic funding decisions, reallocation and optimization stay out of scope. SEF Watch produces review prompts only.
