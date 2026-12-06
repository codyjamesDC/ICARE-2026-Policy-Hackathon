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

- [x] Create `.venv` and pinned Python dependencies (pandas, numpy, scipy, FastAPI, Uvicorn, pytest). Scaffold `web/` with React, TypeScript, Vite and Plotly.js; pin npm dependencies and document install/build/run commands. Docker is not required for the local build. See `docs/SETUP.md`.
- [x] Fix the method defaults in `config/rules.v1.json`:
  - weights S 0.40 / T 0.30 / N 0.20 / V 0.10;
  - T = 0.60 and K = 4;
  - window FY 2019–2025;
  - ratio cap 1.5;
  - all seven valid FY 2019–2025 observations for the default chronic “4 of 7” flag; label incomplete windows *insufficient coverage*;
  - at least 3 valid years for the pooled score;
  - at least 4 valid years for volatility;
  - peer minimum 15;
  - top 10% for robust flags.
- [x] Write the versioned rule sheet: `config/rules.v1.json` records action rules (PRD §7.6), suppression reasons and a deterministic peer-group merge rule.
- [x] Inventory and validate the needed files in `data/Boundaries/geojson-medres/geojson/`: 18 region shapes and 1,642 city/municipality shapes match the supplied PSGC workbook. The repeatable check is `pipeline/validate_boundaries.py`; see `docs/BOUNDARY_PROVENANCE.md`.
- [x] Confirm the extracted boundary package against upstream release v1.1.1 and its published SHA-256 checksum. Record both the GeoJSON project and underlying OCHA/NAMRIA/PSA attribution in `docs/BOUNDARY_PROVENANCE.md` and `config/boundaries.v1.json`.
- [ ] Notify the Organizing Committee about team-supplied boundaries, SAE, PSGC and Census sources through the official channel. A source-linked draft is in `docs/EXTERNAL_SOURCE_NOTICE.md`; the team must confirm its acquisition records and authorize sending it.

**Exit check:** the environment rebuilds from documented commands; defaults and rules are written down before results are looked at.

## Phase 1: Data pipeline (Must)

- [ ] **Snapshot and profile SEF:** read the CSV without changing it. Record checksum, source file, CSV row number, extraction date and pipeline version; verify FY 2009–2025 coverage, `source_sheet`, nominal PHP units, required columns, types and row counts by year, type and sheet.
- [ ] **Audit SEF keys:** check `(fiscal_year, Region, Province, LGU Name, LGU Type, source_sheet)` uniqueness. Report apparent duplicates when LGU type is omitted; inspect exact or conflicting rows rather than dropping the stated 99 apparent duplicates. Keep missing, zero and possible non-reporting distinct. Block publication on unresolved conflicting keys.
- [ ] **Resolve PSGC:** use the existing reviewed SEF crosswalk and fix tables (`pipeline/build_sef_psgc_crosswalk.py`). Retain original place names, PSGC, match method, LGU type and current region; report matched, excluded, ambiguous and unmatched counts by year. Keep province governments separate and exclude unresolved places from PSGC-based rankings.
- [ ] **Build `sef_annual`:** split Income and Expenditures, then join one of each on the full LGU-year key including LGU type. Use `Income | RPT Collections (SEF)` and `Expenditures | Total Expenditures` as the authoritative reported amounts. Preserve category columns and both source-row references; record missing-sheet status. Never add the total to its category children.
- [ ] **Reconcile and gate:** check mutually exclusive category sums against reported total using a documented rounding tolerance; inspect negative/nonnumeric values, missing sheets, unexpected years and duplicate annual keys. Compare SEF collections with SRE `Real Property Tax | Special Education Fund` and report the agreement rate, without replacing SEF values. Write machine-readable exceptions and `outputs/coverage.json`; suppress affected rows from scoring.
- [ ] **Derive SEF metrics:** compute the section 6.1 ratios, shares and same-year collection–spending gap only on eligible rows. Verify zero-collection and zero-spending behavior. Build window metrics with explicit `years_valid`; require complete FY 2019–2025 coverage for the default chronic flag.
- [ ] **Add peers:** attach income class (PSGC, with ARI as fallback) and create documented LGU-type × income-class cohorts. Record every small-cohort merge before calculating peer percentiles.
- [ ] **Need inputs** (cities and municipalities only):
  - 2023 SAE poverty and CV, mapped to PSGC through the correspondence code (City/Mun levels only);
  - HUC and independent-city poverty from the PSA 2023 series;
  - SY 2024–25 public learners and schools via an enrolment → PSGC link, using a reviewed fix table for spelling variants, Manila districts and the Maguindanao split.
- [ ] **Regional context:**
  - FLEMMS 2024 literacy;
  - 2023 regional poverty;
  - learners per school;
  - FY 2024 DepEd OSEC GAA per learner, with the NIR rule (VI + VII + NIR combined, never split).
- [ ] **Publish versioned outputs:** write the annual SEF table, LGU window table, peer/risk results, regional summaries, action results, coverage and exceptions to `outputs/`. Each result carries source versions, periods, rule version, coverage and suppression reason. Do not fill missing context from a different geography or year.
- [ ] **Prepare map assets:** use `country/medres/` for region shapes and `provdists/medres/` for city/municipality shapes. The `municities/medres/` files contain barangay/submunicipality children and are not needed for the LGU map. Convert numeric feature PSGC values to zero-padded 10-digit strings, report unmatched/duplicate shapes and SEF units, and publish simplified map assets only after validation.

**Exit check:** a clean rebuild reproduces the same totals; no unexplained duplicate keys, row multiplication or category-total mismatches; every ranked LGU has valid input coverage and a traceable source row.

## Phase 2: Method layer and tests (Must)

- [ ] `sefwatch/core.py` holds pure functions:
  - year metrics (§6.1) and window metrics (§6.2);
  - peer-group percentiles S/T/N/V (§6.3) and the risk score (§6.4);
  - the simulator (§6.5).
- [ ] Unit tests (`tests/`):
  - formulas checked by hand for 3 sample LGUs (one HUC, one with zero collections);
  - full-key uniqueness, no accidental dropping of same-named LGUs and no category double counting;
  - incomplete seven-year windows suppress the default chronic flag;
  - zero spending with positive collections triggers verification, not a cash-balance claim;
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
- [ ] Verify the boundary release and all outside-source citations, including the underlying OCHA/NAMRIA/PSA attribution; report PSGC map coverage and leave unmatched areas unavailable.
- [ ] Wording check: no UI or document text presents "utilization", "idle", "unspent budget", "corrupt" or "misuse" as a finding.
- [ ] Run the PRD §11 acceptance checks.
- [ ] Record the 5-minute video and add its unlisted YouTube link to the README before the cutoff.

**Exit check:** the last commit before the deadline rebuilds and runs from the README alone.

## After the hackathon

- [ ] Seek official approved budgets, obligations, disbursements and balances, so that true budget utilization can replace the spending-to-collection ratio.
- [ ] Seek SEF expenditure reports by school level to close the traceability gap.
- [ ] Add a year selector for other need periods (e.g. poverty 2021 / SY 2021–22).

Automatic funding decisions, reallocation and optimization stay out of scope. SEF Watch produces review prompts only.
