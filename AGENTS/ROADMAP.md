# EDU-MONEYTOR: Roadmap

**Status:** Proposed implementation plan (aligned to PRD v1.2)
**Date:** 7 December 2026
**Deadline:** 7 December 2026, 1:30 PM PHT (internal; official cutoff 2:00 PM PHT)
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md) · [UX.md](UX.md)

## Objective and release rule

Deliver **EDU-MONEYTOR**, a self-hosted browser decision-support tool: Python pipeline + FastAPI JSON API + React/TypeScript (Vite) with Plotly.js, served from one local FastAPI process. Its main entry points are **ranked tables, regional summaries, place search, and LGU profiles**.

The tool flags LGUs on three gaps:

| Gap | Measured by |
|---|---|
| Spending | Spending-to-collection ratio over FY 2019–2025 |
| Traceability | Share of spending under General Administration + Others |
| Need | Need (75% poverty 2023 + 25% crowding, SY 2024–25; regions add low literacy 2024) minus SEF spending per public learner (FY 2022–2024 average), ranked within peer groups |

**Core outputs:**
- the risk ranking;
- the **action typology**: priority review, technical assistance, national support candidate, reporting fix, insufficient data, no major flag.

**Two geographic levels:**
- **Regional:** 18 regions including NIR. Aggregates of city and municipal results, the regional Need gap, and context (literacy 2024, poverty 2023, GAA FY 2024).
- **LGU:** every LGU in the SEF panel, scored within its own peer group (LGU type × income class). Search and the triage table reach every type, including province governments.

Follow the PRD §10 build priority. Finish every **Must** end to end before any **Should**, and every Should before any **Could**. If time runs short, ship a working Must set. The wording rules in PRD §2 apply to every screen, label, export and document. The rule simulator is **future work**, not part of this release.

## Phase 0: Setup and contract (Must)

- [x] Create `.venv` and pinned Python dependencies (pandas, numpy, scipy, FastAPI, Uvicorn, pytest). Scaffold `web/` with React, TypeScript, Vite and Plotly.js; pin npm dependencies and document install/build/run commands. Docker is not required for the local build. See `docs/SETUP.md`.
- [x] Write the versioned rule sheet `config/rules.v1.json`: action rules, suppression reasons and a deterministic peer-group merge rule.
- [ ] **Update `config/rules.v1.json` to PRD v1.2** (coordinate with the teammate who wrote it). The method defaults must be:
  - weights S 0.30 / T 0.30 / N 0.30 / V 0.10 (team decision 7 Dec 2026; was 0.40 / 0.30 / 0.20 / 0.10);
  - T = 0.60 and K = 4; window FY 2019–2025; ratio cap 1.5;
  - **at least 5 of 7 valid FY 2019–2025 years** for the spending score, the `chronic` flag and an action group (replaces "all seven years for chronic" and "≥ 3 for the score"); fewer means *insufficient coverage*;
  - at least 4 valid years for volatility;
  - Need gap: need = 0.75 poverty + 0.25 crowding (regions: 0.50 / 0.25 / 0.25 with low literacy); SEF per learner = FY 2022–2024 average with at least 2 valid years; Need gap threshold 0.5; crowding alert = top quarter of learners per school within the peer group;
  - typology rules and order (PRD §6.5); action-queue rules matching the typology (PRD §7.5);
  - peer minimum 15; top 10% for robust flags; five sensitivity settings;
  - **remove the `simulator` block.**
- [ ] Notify the Organizing Committee about the team-supplied sources used by the product (PSGC, 2023 SAE, DepEd enrolment) through the official channel. A source-linked draft is in `docs/EXTERNAL_SOURCE_NOTICE.md`; the team must confirm the acquisition records and authorize sending it.

**Exit check:** the environment rebuilds from documented commands; defaults and rules match PRD v1.2 and are written down before results are looked at.

## Phase 1: Data pipeline (Must)

- [x] **Snapshot and profile SEF:**
  - Read the CSV without changing it.
  - Record the checksum, source file, CSV row number, extraction date and pipeline version.
  - Verify FY 2009–2025 coverage, `source_sheet`, nominal PHP units, required columns, types, and row counts by year, type and sheet.
- [x] **Audit SEF keys:**
  - Check uniqueness of `(fiscal_year, Region, Province, LGU Name, LGU Type, source_sheet)`.
  - Report the apparent duplicates that appear when LGU type is omitted. Inspect exact or conflicting rows rather than dropping the stated 99 apparent duplicates.
  - Keep missing, zero and possible non-reporting distinct.
  - Block publication on unresolved conflicting keys.
- [x] **Resolve PSGC:**
  - Use the existing reviewed SEF crosswalk and fix tables (`pipeline/build_sef_psgc_crosswalk.py`).
  - Retain the original place names, PSGC, match method, LGU type and current region (NIR included).
  - Report matched, excluded, ambiguous and unmatched counts by year.
  - Keep province governments separate, and exclude unresolved places from PSGC-based rankings.
- [x] **Build `sef_annual`:**
  - Split Income and Expenditures, then join one of each on the full LGU-year key including LGU type.
  - Use `Income | RPT Collections (SEF)` and `Expenditures | Total Expenditures` as the authoritative reported amounts.
  - Preserve the category columns and both source-row references, and record missing-sheet status.
  - Never add the total to its category children.
- [x] **Reconcile and gate:**
  - Check the mutually exclusive category sums against the reported total, using a documented rounding tolerance.
  - Inspect negative or nonnumeric values, missing sheets, unexpected years and duplicate annual keys.
  - Compare SEF collections with SRE `Real Property Tax | Special Education Fund` and report the agreement rate, without replacing SEF values.
  - Write machine-readable exceptions and `outputs/coverage.json`, and suppress affected rows from scoring.
- [x] **Derive SEF metrics:**
  - Compute the §6.1 ratios, shares and same-year collection–spending gap on eligible rows only, and verify zero-collection and zero-spending behaviour.
  - Build window metrics with explicit `years_valid`.
  - Apply the **≥ 5 of 7** coverage rule to the spending score, `chronic` and action groups; label the rest *insufficient coverage* (e.g. "4 of 7 years").
- [x] **Add peers:** attach income class (PSGC, with ARI as fallback) and build documented LGU-type × income-class cohorts. Record every small-cohort merge before calculating peer percentiles.
- [x] **Need inputs** (cities and municipalities only):
  - 2023 SAE poverty and CV, mapped to PSGC through the correspondence code (City/Mun levels only);
  - HUC and independent-city poverty from the PSA 2023 series;
  - SY 2024–25 public learners and schools via an enrolment → PSGC link, using a reviewed fix table for spelling variants, Manila districts and the Maguindanao split;
  - **SEF spending per public learner**, averaged over FY 2022–2024 (valid years only, at least 2).
- [x] **Regional context:**
  - FLEMMS 2024 functional literacy (all 18 regions; map region labels such as "Region IV-B" to MIMAROPA);
  - 2023 regional poverty;
  - learners per school;
  - FY 2024 DepEd OSEC GAA per learner, with the NIR rule (VI + VII + NIR combined, never split).
- [x] **Publish versioned outputs:**
  - Write the annual SEF table, LGU window table, Need gap inputs, peer/risk results, action groups, regional summaries, action results, coverage and exceptions to `outputs/`.
  - Each result carries source versions, periods, rule version, coverage and suppression reason.
  - Never fill missing context from a different geography or year.

**Exit check:**
- A clean rebuild reproduces the same totals.
- There are no unexplained duplicate keys, row multiplication or category-total mismatches.
- Every ranked LGU has valid input coverage and a traceable source row.

## Phase 2: Method layer and tests (Must)

- [x] `sefwatch/core.py` holds pure functions:
  - year metrics (§6.1) and window metrics (§6.2);
  - the Need gap (§6.3.1): need score, SEF per learner, gap, crowding alert (LGU and regional versions);
  - peer-group percentiles S/T/N/V (§6.3) and the risk score (§6.4), with five sensitivity settings and robust flags;
  - **the action typology (§6.5)**: one group per LGU, secondary tags, ranking within each group;
  - regional aggregates (§6.6).
- [x] Unit tests (`tests/`):
  - formulas checked by hand for 3 sample LGUs (one HUC, one with zero collections);
  - full-key uniqueness, no accidental dropping of same-named LGUs, and no category double counting;
  - LGUs with fewer than 5 of 7 valid years get no spending score, `chronic` flag or action group;
  - zero spending with positive collections triggers verification, not a cash-balance claim;
  - missing components are never imputed; contributions sum to the risk score;
  - **every scorable LGU is in exactly one action group**, and group counts match the table;
  - the Need gap is not computed for province governments, and regional literacy never appears as an LGU value.

**Exit check:** all tests pass; the metrics match the hand calculations.

## Phase 3: API (Must)

- [x] FastAPI endpoints (`api/main.py`, recomputation in `api/engine.py`; tests in `tests/test_api.py`):
  - `/api/risk` (weights, T, K, window, need weights; filters, search, sort, paging);
  - `/api/typology` (group counts, gap held per group, ranked list per group);
  - `/api/map/{level}` (`lgu` or `region`; values for the selected layer, used by the map in Phase 4);
  - `/api/place/{psgc}` (LGU profile, including the FY 2009–2025 series and the Need gap panel);
  - `/api/regions` and `/api/regions/{code}` (regional profiles: aggregates, typology counts, regional Need gap, context, top LGUs, province governments);
  - `/api/actions`;
  - `/api/meta`;
  - `/api/coverage`;
  - `/api/health`.
- [x] Every response carries the level, periods, weights, T, K, data version, rule version and disclaimer.
- [x] All calculations stay in Python; the browser never recalculates. The API re-runs the same `sefwatch.core` functions as the pipeline; the default setting reproduces `outputs/risk_results` exactly (tested).
- Measured: cached requests 0.01–0.05 s; a new weight, T/K or need-weight setting about 0.75 s. Changing the year window takes about 3–4 s the first time (the per-LGU window step), then is cached.

**Exit check:** every endpoint returns within about 1 s locally.

## Phase 4: Core screens (Must)

- [x] **Map data:** `pipeline/fetch_boundaries.py` downloads faeldon/philippines-json-maps (PSGC 3Q 2026, MIT) into `data/External/boundaries/`. `pipeline/build_geometry.py` (also run at the end of `pipeline.build_sefwatch`) writes simplified PSGC-keyed `outputs/geo_regions.json` (18 regions) and `outputs/geo_lgu.json`. All 1,634 cities and municipalities have a shape. Served by `/api/geo/{region|lgu}`.
- [x] **Interactive Philippine map** (Plotly `choroplethmap`, blank background, no internet tiles needed):
  - region layer and city/municipality layer, with selectable indicators (risk, action group, pooled ratio, % low years, untraceable share, gap, Need gap, crowding alert; regional: median risk, % chronic, literacy, poverty, learners per school, GAA per learner…);
  - grey = not available; legend names the indicator, unit and period;
  - click a region to open its regional profile and zoom to its LGUs; click a city/municipality to open its profile;
  - province governments are not shaded and are reached through search and the table.
- [x] Place search by name, province or PSGC, with region, LGU type, income class and **action group** filters. It reaches every LGU, including province governments.
- [x] **Typology summary cards**, one per action group, showing the count and the collection–spending gap held. Clicking a card filters the table.
- [x] Ranked triage table:
  - columns: rank, LGU, province, region, type, income class, **action group**, secondary tags, risk, S/T/N/V, pooled ratio, low years, chronic, gap PHP, untraceable share, **Need gap**, robust flag, coverage;
  - filters as above; sortable; paged;
  - CSV export (with a header line carrying the disclaimer, setting, data and rule versions).
- [x] Sortable regional summary table for all 18 regions; selecting a region filters the LGU table and zooms the map. A regional profile panel shows aggregates, group counts, regional Need gap, literacy, top LGUs and the region's province governments.
- [x] Place profile:
  - a header showing the action group, recommended action and tags;
  - **collections vs spending FY 2009–2025** with the shaded gap, the threshold line, low years and zero-spending (verify) years marked, and the scoring window highlighted;
  - the component breakdown (S/T/N/V contributions with percentile × weight);
  - the Need gap panel (need inputs, SEF per learner vs peer median, gap, crowding alert, regional literacy labeled as regional context);
  - also the spending composition bar and the peer comparison scatter (Phase 5 items, done early), plus the fired follow-up prompts.
- [x] Weight sliders with reset, plus T, K and need-weight settings. Changes recompute through the API and update the map, table, typology counts, profile and context strip together.
- [x] Source, unit, level and period on every chart and map legend; the disclaimer beside every flag and group; the context strip.
- Checked in headless Chromium: map renders, region and LGU clicks open profiles, sliders recompute, reset works, search and filters work, no console errors. `npm run lint` and `npm run build` are clean; `pytest` 61 passed.

**Exit check:** a user can start the server, click any region or city/municipality on the map (or search for any LGU), see why it is flagged and which action group it falls in.

## Phase 5: Should items

- [x] Regional context charts: a **"Compare regions"** card ranks all 18 regions by a chosen indicator (median risk, % chronic, share spent, untraceable share, gap, regional need gap, functional literacy 2024, poverty 2023, learners per school, GAA per learner with the NIR note). It uses the same `/api/regions` summary as the map and tables, and clicking a bar opens the region.
- [x] Sensitivity panel: Spearman rank stability for the five alternative settings (bar per setting) and the robust-flag count, in the settings drawer; robust flags appear as a column/tag in the table.
- [x] Action queue (PRD §7.5): a **"Follow-up queue"** card with one chip per rule (counts scoped to the selected region/group), the rule's follow-up text and plain-language "who" line, and the LGU list (exact rule condition and suppression notes on hover). Clicking an LGU opens its profile. `/api/actions` counts now follow the region/group filter.
- [x] Province-government view: the LGU-type filter lists all 82 province governments (own peer group); regional panels list them separately.
- [x] Profile additions: spending composition bar and peer comparison scatter (under "More detail").
- [x] **Readability work (7 Dec 2026):** settings moved to a slide-out drawer; the table shows key columns with a "More columns" toggle; the profile opens as a side drawer with three plain-language facts; map layers are grouped; responsive styling was added. The current interface uses a light palette. A light/dark switch and the next navigation redesign are proposed below, not completed here.

## Phase 7: Release (Must)

- [ ] `README.md` with all 9 required sections:
  - overview;
  - team;
  - policy overview;
  - tech stack;
  - methodology (formulas, weights, thresholds, typology, validation);
  - insights and policy recommendations;
  - setup guide;
  - data sources (with outside-source citations);
  - video link.

  Keep the organizers' dataset README as `docs/DATA_REPOSITORY_README.md`.
- [x] `LICENSE.md` (MIT).
- [x] Test setup in a fresh isolated environment: install, rebuild the data, build the frontend, start one FastAPI server. Verified 7 December 2026 from a copy of the current working tree with supplied data and boundaries: fresh Python and npm installs, 61 passing tests, successful frontend build and lint, and HTTP 200 from `/api/health` and `/` on one FastAPI process. See `README.md` §7.
- [ ] Verify all outside-source citations for data used by the product, and report PSGC join coverage.
- [ ] Wording check: no UI or document text presents "utilization", "idle", "unspent budget", "corrupt" or "misuse" as a finding.
- [ ] Run the PRD §11 acceptance checks.
  - [x] Automated pipeline, method, and API checks: 61 tests passed in the fresh environment (7 December 2026).
  - [ ] Complete the remaining manual UI and chart checks in PRD §11.
- [ ] Record the 5-minute video, showing the triage table, the typology and a profile, and add its unlisted YouTube link to the README before the cutoff.

**Exit check:** the last commit before the deadline rebuilds and runs from the README alone.

## Phase 8

This phase consolidates the former Phase 6 optional work and the post-hackathon backlog. The checkboxes are pending tasks, not claims that the work is complete. The first report uses print-friendly HTML and browser Print / Save as PDF; the old WeasyPrint proposal is retired.

### UI/UX and product work

**Read before working on this iteration, in order:**

1. [UX plan](UX.md) — product context, proposed user journeys, screen priorities, map modes, themes, report flow, and open decisions.
2. **This roadmap section** — task order and what is still planned rather than implemented.
3. [PRD](PRD.md) — method, terminology, data coverage, and required wording. Its original release plan is historical; the proposed next UI iteration is described near §10.
4. [ERD](ERD.md) — source and derived entities, plus the UI/UX impact note. Add entities only if the team defines a persistent follow-up workflow.
5. [README](../README.md) and the relevant existing code in [`web/src`](../web/src) — check the current behavior before changing it.

The required reading is entirely inside this repository. The preset, yearly tracking, and detail-level decisions below are settled for this iteration. Resolve other open UX decisions with the team before treating a follow-up tracking workflow or 3D height indicator as a settled requirement. Unchecked boxes remain pending.

- [x] Implement the agreed “View as” presets: National / regional reviewer and Local School Board / LGU. Each starts on its relevant page and changes introductory wording and follow-up guidance without changing evidence or scoring. Tracking for this iteration means an FY 2019–2025 per-year LGU indicator view using existing profile data; it stores no staff actions. Analyst is merged into National / regional reviewer; The queue uses server pagination with 10 results per page, Previous/Next controls, and a page selector; it has no internal scrolling or Show more button.

The interface has five areas: Overview, Find an LGU, Follow-ups, Explore, and Method & Sources. There is no Simple/Advanced toggle (removed 10 December 2026): pages start with the essentials, and details open where they are needed through “More columns”, expandable evidence sections, and the Parameters panel.
- [x] Sketch, review, and implement a simpler overview, grouped search and filters, follow-up path, concise LGU profile, and separate Explore area. Show essentials first and keep detailed evidence and settings reachable (the Simple/Advanced toggle was later removed). *(Sketched in [UX.md](UX.md) and implemented 10 December 2026; lint, build and 61 tests pass. Marked done by the team after review.)*
- [x] Design, implement, and test **2D as the default map mode** with optional 3D in Explore, using one continuous indicator with an explicit height scale, unit and period. Start with regions or one selected region's LGUs; check crowding, hidden small LGUs, device performance, and a 2D/search fallback. Show categorical action groups by color or label, not numeric height. *(Implemented 10 December 2026 as an SVG view in Explore; see [UX.md](UX.md). Reviewed and accepted by the team; low-end device and phone performance not yet tested.)*
- [x] Implement coordinated light and dark palettes for page, map, charts, legends, and tooltips. Keep color meanings stable, label unavailable values, and check contrast and selection states in both themes. *(Implemented 10 December 2026; text, marker and selection contrast checked against WCAG ratios in both themes. Reviewed and accepted by the team.)*
- [x] Implement and review a one-LGU, print-friendly HTML report: profile → preview → browser Print / Save as PDF. Carry periods, settings, versions, coverage, sources, interpretation note and suggested follow-up; verify A4 output agrees with the profile. *(Implemented 10 December 2026; values checked against profile data for six LGUs. Reviewed and accepted by the team. A regional summary PDF and a Generate menu (CSV or PDF) were added.)*

- [x] Verify the existing modified z-score unusual-year markers and action rule end to end; the calculation, API field, queue rule, and profile marker are already present in code. *(Verified 10 December 2026: z-scores recomputed independently, queue and profile tags agree for 295 LGUs. Fixed profile markers for non-default windows; 64 tests pass.)*

**Phase 8 exit check:** record which items were completed, tested, or blocked by missing data or user decisions. A target of tonight does not turn an unchecked task into a completed feature.

### Future work

These depend on people or data outside the codebase. They are not complete.

- [ ] Validate a first-time-user journey and an analyst journey with intended users before implementation priorities are fixed. *(Test kit ready in [USER_TESTING.md](USER_TESTING.md); no sessions run yet.)*
- [ ] Seek official approved budgets, obligations, disbursements and balances, so that true budget utilization can replace the spending-to-collection ratio. *(Sources and request letter in [DATA_REQUEST.md](DATA_REQUEST.md); not sent, no data obtained.)*
- [ ] Seek SEF expenditure reports by school level to close the traceability gap. *(Request letter in [DATA_REQUEST.md](DATA_REQUEST.md); not sent, no data obtained.)*

Automatic funding decisions, reallocation and optimization stay out of scope. EDU-MONEYTOR produces review prompts only.
