# DepEd Basic Education SEF Fairness Dashboard: Roadmap

**Status:** Proposed implementation plan (aligned to PRD v0.9.1)
**Date:** 6 December 2026
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md)

## Objective and release rule

Deliver one self-hosted browser decision-support dashboard (Python/FastAPI API + React/TypeScript frontend, served from one local process) built around a zoomable Philippine map.

- **Zoomed out, all 17 regions:** regional fairness using published SY 2021–22 Grade 6 NAT, 2021 regional poverty, learners per school, city+municipal SEF per learner, and FY 2021 DepEd GAA appropriations. GAA is kept separate from SEF.
- **Zoomed in, all cities and municipalities:** fairness using FY 2023 SEF, SY 2023–24 public enrolment and 2023 municipal poverty. Municipal NAT (SY 2023–24) is added only where it can be computed, in CAR and Regions I, III, VIII and IX.
- Fairness uses the transparent, rank-based method in PRD section 10, with published adjustable weights.
- No NAT forecast, imputation or cross-round trend, and no cross-level ranking.
- A source-backed PDF is available on request.

Complete phases in dependency order. An indicator can remain unavailable when its source gate is unmet; missing evidence is never presented as fact. Annual SEF collections and expenditure support a spending-to-collection ratio, not budget-utilization claims.

## Phase 0: Product contract and project setup

- [ ] Confirm the map-first single-dashboard layout, search fallback, fairness panel, optional PDF, first-release indicators and exclusions against the PRD.
- [ ] Define the regional (17) and municipal (all; NAT layer in 5 regions) levels, their FY/SY/poverty pairings, separate GAA and SEF labels, and "not available" states. Never mix their rows.
- [ ] **Approve the fairness specification before looking at results:**
  - criteria and their direction;
  - default weights (equal proposed);
  - comparison sets (non-HUC cities and municipalities; HUCs; 17 regions);
  - quadrant cut-offs;
  - benchmark formula;
  - sensitivity settings.
- [ ] Approve a versioned action-rule sheet:
  - fairness-gap threshold;
  - NAT gate (at least 30 public test-takers plus a minimum matched-school share);
  - poverty CV rule;
  - peer sizes;
  - suppression reasons.
- [ ] Create an indicator catalog with formula, unit, geography, period, source and enablement rule.
- [ ] Use "spending-to-collection ratio" wording everywhere. Agree on plain-language labels for missing data, fairness results and review flags.
- [ ] Adopt Python/FastAPI for all calculations and JSON endpoints, and React + TypeScript with Vite for the browser interface. Document a frontend build served with the API from one local FastAPI process; public hosting is not required.
- [ ] Define the selected-place profile and first charts: peer comparison dot plot and assessment-coverage bar, then municipal SEF trend and spending-category charts. The heatmap stays a later enhancement.
- [ ] Establish pinned Python (`.venv`) and JavaScript dependencies, directory conventions, and commands to rebuild data, build the frontend and start the server. Default to a host-local address; private-network access is an explicit operator choice.
- [ ] Record open source and licensing questions in a decision log. Notify the Organizing Committee of outside sources (SAE, PSGC, Census Table B, boundaries).

**Exit check:** The team can state exactly what each screen may claim, how fairness is computed, and can reproduce the environment.

## Phase 1: Source inventory and data audit

- [ ] Inventory SEF, ARI, SRE, enrolment, regional NAT, selected-school NAT/ELLNA/CRLA, municipal SAE (2023 workbook with 2018/2021/2023), other poverty, PSGC, Census and DepEd GAA files with version, years, grain, units and permitted use.
- [ ] Profile missing, zero, suppressed, duplicate and non-reporting values separately.
- [ ] Inspect SEF income and expenditure sheets; prevent parent/child double counting.
- [ ] Validate all nine enrolment years: school IDs, sector values, grade counts and location coverage. Note that 2025-26 is Latin-1 encoded and has extra SHS columns.
- [ ] Validate the 2023 SAE workbook:
  - codes, all three rounds, CV, SE, CI and exclusions;
  - Kalayaan not estimated;
  - Maguindanao grouped;
  - PSGC correspondence (prototype: 1,612 of 1,612 map).
- [ ] Verify the FY 2021 DepEd OSEC agency-region GAA subset, units, Central/Nationwide exclusions and scope. Confirm the published SY 2021–22 regional Grade 6 NAT for all 17 regions.
- [ ] Audit selected-school NAT SY 2023–24 against eligible public Grade 6 schools: matched-school share, test-taker counts and coverage by municipality.
- [ ] Reproduce the ₱547 vs ₱120 per-learner poverty-quintile medians and the concentration index in the pipeline before citing them.
- [ ] Produce a coverage and data-quality report.

**Exit check:** No indicator is enabled solely because a column exists; its meaning and usable coverage are documented.

## Phase 2: Geographic and temporal matching

- [ ] Build the **enrolment → PSGC crosswalk** with a reviewed fix table, using the same method as the SEF crosswalk. Publish matched, ambiguous and unmatched counts per school year.
- [ ] Map SAE 6-digit codes → 10-digit PSGC through the correspondence code, restricted to City/Mun/SubMun levels. Attach HUC poverty from the PSA HUC series.
- [ ] Validate pairings: FY 2023 SEF + SY 2023–24 enrolment/NAT + 2023 poverty (municipal), and FY 2021 GAA/SEF + SY 2021–22 enrolment/NAT + 2021 poverty (regional).
- [ ] Build region mappings across DepEd locations, GAA tags, PSA NAT labels and PSGC. Exclude national totals and Central/Nationwide records from region rows.
- [ ] Keep province-government records separate from city and municipal records.
- [ ] Check boundary changes, school relocations, school-ID changes and HUC treatment.

**Exit check:** Every result and denominator has a documented, reproducible geography and period match path.

## Phase 3: Reproducible analytical data and fairness computation

- [ ] Preserve raw rows and build versioned staging tables.
- [ ] Normalize SEF collections and mutually exclusive spending categories into the `SEF_ANNUAL` grain.
- [ ] Build ARI, SRE, school enrolment, regional enrolment, regional GAA, regional NAT, selected-school assessment and poverty tables per the ERD.
- [ ] Build the **municipal analytical table**: PSGC × FY 2023, with SEF, public learners, schools, learners per school, poverty 2023 + CV, municipal NAT and its gate status.
- [ ] Build the **regional analytical table**: 17 regions × SY 2021–22, with NAT gap from national, poverty 2021, learners per school, city+municipal SEF per learner and GAA per learner.
- [ ] Implement the **fairness module** (PRD section 10) as a pure, tested function of (table, weights, settings):
  - percentile need index;
  - resource percentile, gap and quadrant;
  - needs-weighted benchmark, fair-share ratio and top-up;
  - concentration index with bootstrap CI;
  - Gini/Lorenz;
  - NAT-adjusted variant within the NAT set only;
  - sensitivity runs.
- [ ] Define typed API response contracts for place profiles, map layers, fairness results (per weight setting), peer rows, coverage, rule evidence, source drill-down and unavailable states. Keep all calculations in Python so map, charts and PDF use the same values.
- [ ] Derive action results from the approved rule sheet. Keep both fired and suppressed rules, with inputs and reasons.
- [ ] Generate lineage and reconciliation reports. Reject unexplained duplicate keys or row multiplication.

**Exit check:** A clean rebuild yields the same amounts and fairness results, and flags any unexplained change.

## Phase 4: Self-hosted application and place profile (search first)

- [ ] Implement read-only FastAPI endpoints: place search, place profile, fairness result for given weights, fiscal indicators, source/calculation details and CSV export. Serve the built React frontend from the same local process.
- [ ] Implement the React single-page shell: level selector, place search, shared filters and persistent context strip (place, FY/SY/poverty year, weights, data version). Selecting a place opens one profile.
- [ ] Place profile charts: peer comparison dot plot (funding per learner and NAT as separate measures), eligible-vs-matched Grade 6 school coverage bar for NAT municipalities, then the municipal SEF fiscal-year trend and spending-category bar. No one-wave NAT trend.
- [ ] Fairness panel:
  - criteria values and percentiles;
  - need index, gap, quadrant, fair-share ratio and benchmark;
  - weight sliders;
  - base vs NAT-adjusted comparison with rank shift for NAT municipalities;
  - system summary (Lorenz, concentration curve, quintile table).
- [ ] Reported funding: SEF collected and spent, identifiable elementary and secondary spending, other categories; GAA at regional level, labeled as appropriations.
- [ ] Trend and category charts with units and coverage labels; definitions; source-row drill-down; CSV export.
- [ ] Action queue beside the evidence, with rule version, inputs and suppression reasons.
- [ ] Test representative LGUs, missing values, zero collections, a HUC, a CV > 20% place, a NAT municipality and a province-government record.

**Exit check:** A user can start the local server, find any LGU in the browser, see its fairness result and trace every number to its source. **First usable milestone.**

## Phase 5: Map, peers and patterns

- [ ] Obtain a permitted, versioned boundary asset (e.g. OCHA HDX COD-AB Philippines). Simplify geometry for the web, validate PSGC matches, and report unmatched or obsolete shapes.
- [ ] Build the zoomable map:
  - regions shaded by a chosen regional indicator;
  - cities and municipalities shaded by a chosen municipal indicator or fairness result;
  - separate colour scales and period labels per level;
  - a distinct "not available" pattern;
  - NAT layer only in the five regions.
- [ ] Synchronize map clicks with search and the selected level. Keep search usable for places without shapes.
- [ ] Peer cohorts by LGU type and income class, with cohort size and membership; sortable comparison table.
- [ ] Modified z-score screening for spending patterns where cohorts support it; persistence across years; sensitivity to thresholds.

**Exit check:** Map values equal table values and map selection equals search. If boundary validation fails, release with search only.

## Phase 6: Education and poverty context

- [ ] Show public K–12 enrolment, learners per school and year-to-year coverage for the selected place.
- [ ] Regional NAT: show SY 2021–22 as gap from national for all 17 regions. Earlier rounds may appear only as separately dated, within-round rankings with a "different test versions" label; no trend lines.
- [ ] Municipal NAT: show SY 2023–24 observed tested-school MPS and its value relative to the region, with test-taker count and matched-school coverage, only where the gate passes. Show "not available" elsewhere.
- [ ] Optional: NAT + ELLNA cross-check panel in the five regions. Education access indicators (barangay ES coverage, small-school share, SHS availability) shown as access conditions, not learning.
- [ ] Show poverty with year, level, CV and reliability flag.
- [ ] Review all wording to prevent causal claims.

**Exit check:** Every education value has a valid place, period, population or sample definition and source; unavailable measures are explicit.

## Phase 7: Investigation methods and optional PDF

- [ ] Scatterplots and Spearman correlations (e.g. poverty vs SEF per learner; NAT vs SEF per learner within the NAT set) with n, missingness and exclusions.
- [ ] Sensitivity report: rank stability across weight presets and exclusions; list of places that are "high need, low SEF" under every setting.
- [ ] Benjamini–Hochberg only for predefined batches.
- [ ] Optional PDF through a FastAPI download endpoint, from the same result object, including weights, method, periods, coverage, sources and suppressed rules.
- [ ] Test statistical edge cases: ties, constant variables, small cohorts, MAD = 0, empty NAT set.

**Exit check:** A researcher can reproduce any displayed result with its weights and assumptions. The PDF matches the screen.

## Phase 8: End-to-end verification and release

- [ ] Test planner and resident journeys: map → region → municipality → fairness → source → PDF.
- [ ] Verify a clean local build starts the built React app and JSON API from one FastAPI server, with no public hosting or account dependency. Test the host-local address and any configured private-network access.
- [ ] Reconcile map, chart, table, drill-down, CSV and PDF values for sampled places.
- [ ] Verify:
  - no regional NAT is copied to a municipality;
  - no NAT is predicted or trended across rounds;
  - base and NAT-adjusted results are never mixed in one ranked list;
  - the benchmark is labeled hypothetical.
- [ ] Test every action rule and gate with representative records.
- [ ] Review accessibility, keyboard navigation, loading, empty and error states. Check performance with full municipal geometry.
- [ ] Publish citations, definitions, weights, coverage limits, known gaps and an as-of date.
- [ ] Run the PRD acceptance checklist and record disabled features and their unmet gates.

**Exit check:** The dashboard rebuilds in a clean environment, core workflows work without the map or PDF, and every enabled claim meets its data gate.

## After the first release

- [ ] Add the 2018/2021 fairness rounds for comparison over time (SEF and poverty only; no NAT trend).
- [ ] Seek official approved budgets, obligations, disbursements and balances for true budget utilization.
- [ ] Seek school-level allocation and classroom data before making school-level resource claims.
- [ ] Consider regression or panel analysis only where data quality and interpretation support it.

Automatic funding decisions, binding allocation formulas and optimization remain outside the first release. Fairness results and the action queue support review and prioritization; they do not decide funding.
