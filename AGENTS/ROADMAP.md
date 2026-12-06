# DepEd Basic Education SEF Fairness Dashboard: Roadmap

**Status:** Proposed implementation plan (aligned to PRD v0.10)
**Date:** 6 December 2026
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md)

## Objective and release rule

Deliver one self-hosted browser decision-support dashboard (Python/FastAPI API + React/TypeScript frontend, served from one local process) built around a zoomable Philippine map. It is demonstrated on a **2024 snapshot** of real published data.

| Data | Snapshot period |
|---|---|
| SEF and DepEd GAA | FY 2024 |
| Public enrolment | SY 2024–25 |
| Functional literacy | 2024 |
| Poverty | 2023, labeled |

- **Zoomed out, all 18 regions (incl. NIR):** regional fairness using:
  - 2024 functional literacy (PSA FLEMMS) as the learning outcome;
  - 2023 regional poverty;
  - learners per school;
  - city+municipal SEF per learner; and
  - FY 2024 DepEd GAA appropriations per learner, kept separate from SEF.
- **Zoomed in, all cities and municipalities:** fairness using FY 2024 SEF, SY 2024–25 public enrolment and 2023 municipal poverty. There is no municipal learning measure, and regional literacy is never copied to municipalities.
- Fairness uses the transparent, rank-based method in PRD section 10, with published adjustable weights. Defaults are equal: municipal ½ + ½; regional ⅓ each.
- No NAT or other school assessments, and no cross-level ranking.
- A source-backed PDF is available on request.

Complete phases in dependency order. An indicator can remain unavailable when its source gate is unmet; missing evidence is never presented as fact. Annual SEF collections and expenditure support a spending-to-collection ratio, not budget-utilization claims. The pipeline is year-parameterized so other years can be rebuilt later.

## Phase 0: Product contract and project setup

- [ ] Confirm the map-first single-dashboard layout, search fallback, fairness panel, optional PDF, first-release indicators and exclusions against the PRD.
- [ ] Define the regional (18) and municipal (all) levels, the 2024 snapshot periods, separate GAA and SEF labels, the NIR rule, and "not available" states. Never mix their rows.
- [ ] **Fix the fairness specification before looking at results.** Confirmed 6 Dec 2026: equal weights, and more learners per school = more need. Still to fix:
  - comparison sets (non-HUC cities and municipalities; HUCs; 18 regions);
  - quadrant cut-offs;
  - benchmark formula;
  - sensitivity settings.
- [ ] Approve a versioned action-rule sheet:
  - fairness-gap threshold;
  - poverty CV rule;
  - zero/missing SEF (non-reporting) rule;
  - peer sizes;
  - regional literacy rules;
  - suppression reasons.
- [ ] Create an indicator catalog with formula, unit, geography, period, source and enablement rule.
- [ ] Use "spending-to-collection ratio" wording everywhere. Label literacy "population functional literacy (2024)". Describe the prototype as a "2024 snapshot", never "simulated".
- [ ] Adopt Python/FastAPI for all calculations and JSON endpoints, and React + TypeScript with Vite for the browser interface. Document a frontend build served with the API from one local FastAPI process; public hosting is not required.
- [ ] Define the selected-place profile and first charts: peer comparison dot plot and criteria breakdown bar, then municipal SEF trend and spending-category charts. The heatmap stays a later enhancement.
- [ ] Establish pinned Python (`.venv`) and JavaScript dependencies, directory conventions, and commands to rebuild data, build the frontend and start the server. Default to a host-local address; private-network access is an explicit operator choice.
- [ ] Record open source and licensing questions in a decision log. Notify the Organizing Committee of outside sources (SAE, PSGC, Census Table B, boundaries).

**Exit check:** The team can state exactly what each screen may claim, how fairness is computed, and can reproduce the environment.

## Phase 1: Source inventory and data audit

- [ ] Inventory the source files with version, years, grain, units and permitted use:
  - SEF, ARI and SRE;
  - SY 2024–25 enrolment;
  - regional learning/literacy (FLEMMS 2024);
  - municipal SAE (2023 workbook with 2018/2021/2023);
  - regional and HUC poverty;
  - PSGC and Census;
  - DepEd GAA.
- [ ] Profile missing, zero, suppressed, duplicate and non-reporting values separately. Check zero-SEF LGUs in FY 2024 (e.g. Hadji Muhtamad, Basilan).
- [ ] Inspect SEF income and expenditure sheets; prevent parent/child double counting.
- [ ] Validate SY 2024–25 enrolment: school IDs, sector values, grade counts, location coverage and NIR region tags. The other eight years are needed only for the later year selector.
- [ ] Validate the 2023 SAE workbook:
  - codes, all three rounds, CV, SE, CI and exclusions;
  - Kalayaan not estimated;
  - Maguindanao grouped;
  - PSGC correspondence (prototype: 1,612 of 1,612 map).
- [ ] Validate FLEMMS 2024:
  - 18 regions plus `PHL` (excluded from comparisons);
  - total and by-sex functional and basic literacy;
  - definitions (population aged 10–64).
- [ ] Verify the FY 2024 DepEd OSEC agency-region GAA subset, units, Central/Nationwide exclusions and scope. Confirm that NIR has no separate FY 2024 tag.
- [ ] Reproduce the 2024-snapshot prototype figures in the pipeline before citing them: ₱580 vs ₱125 per-learner quintile medians, concentration index +0.45, 433 high-need/low-SEF places, ₱0.96B top-up.
- [ ] Produce a coverage and data-quality report.

**Exit check:** No indicator is enabled solely because a column exists; its meaning and usable coverage are documented.

## Phase 2: Geographic and temporal matching

- [ ] Build the **enrolment → PSGC crosswalk** for SY 2024–25 with a reviewed fix table, using the same method as the SEF crosswalk. Publish matched, ambiguous and unmatched counts.
- [ ] Map SAE 6-digit codes → 10-digit PSGC through the correspondence code, restricted to City/Mun/SubMun levels. Attach HUC poverty from the PSA HUC series.
- [ ] Assign every city and municipality to its **current PSGC region**, so NIR LGUs (Negros Occidental, Negros Oriental, Siquijor) roll up to NIR.
- [ ] Build region mappings across PSGC, DepEd enrolment, FLEMMS, PSA poverty and GAA labels.
  - Exclude national totals and Central/Nationwide records from region rows.
  - Implement the NIR GAA rule: compare VI+VII+NIR as one group, or show NIR as "not separately appropriated". Never split.
- [ ] Validate the snapshot pairing: FY 2024 SEF/GAA + SY 2024–25 enrolment + literacy 2024 + poverty 2023.
- [ ] Keep province-government records separate from city and municipal records.
- [ ] Check boundary changes, school relocations, school-ID changes and HUC treatment.

**Exit check:** Every result and denominator has a documented, reproducible geography and period match path.

## Phase 3: Reproducible analytical data and fairness computation

- [ ] Preserve raw rows and build versioned staging tables.
- [ ] Normalize SEF collections and mutually exclusive spending categories into the `SEF_ANNUAL` grain.
- [ ] Build ARI, SRE, school enrolment, regional enrolment, regional GAA, regional literacy and poverty tables per the ERD.
- [ ] Build the **municipal analytical table**: PSGC × FY 2024, with SEF, public learners, schools, learners per school, poverty 2023 + CV, and data-quality flags.
- [ ] Build the **regional analytical table**: 18 regions × 2024 snapshot, with functional literacy (total, by sex), poverty 2023, learners per school, city+municipal SEF per learner, and GAA per learner (with NIR status).
- [ ] Implement the **fairness module** (PRD section 10) as a pure, tested function of (table, weights, settings). It covers:
  - percentile need index (municipal: poverty, learners per school; regional: + low literacy);
  - resource percentile, gap and quadrant;
  - needs-weighted benchmark, fair-share ratio and top-up;
  - concentration index with bootstrap CI;
  - Gini/Lorenz;
  - regional need with vs without literacy;
  - sensitivity runs.
- [ ] Define typed API response contracts for place profiles, map layers, fairness results (per weight setting), peer rows, rule evidence, source drill-down and unavailable states. Keep all calculations in Python so map, charts and PDF use the same values.
- [ ] Derive action results from the approved rule sheet. Keep both fired and suppressed rules, with inputs and reasons.
- [ ] Generate lineage and reconciliation reports. Reject unexplained duplicate keys or row multiplication.

**Exit check:** A clean rebuild yields the same amounts and fairness results, and flags any unexplained change.

## Phase 4: Self-hosted application and place profile (search first)

- [ ] Implement read-only FastAPI endpoints: place search, place profile, fairness result for given weights, fiscal indicators, source/calculation details and CSV export. Serve the built React frontend from the same local process.
- [ ] Implement the React single-page shell: level selector, place search, shared filters and persistent context strip (place, FY/SY/literacy/poverty years, weights, data version). Selecting a place opens one profile.
- [ ] Place profile charts:
  - peer comparison dot plot, with funding per learner and regional literacy as separate measures;
  - criteria breakdown bar (percentile and weight per criterion);
  - municipal SEF fiscal-year trend and spending-category bar.
- [ ] Fairness panel:
  - criteria values and percentiles;
  - need index, gap, quadrant, fair-share ratio and benchmark;
  - weight sliders;
  - for regions, need with vs without literacy;
  - system summary (Lorenz, concentration curve, quintile table).
- [ ] Reported funding: SEF collected and spent, identifiable elementary and secondary spending, other categories. At regional level, GAA labeled as appropriations, with the NIR rule applied.
- [ ] Trend and category charts with units and coverage labels; definitions; source-row drill-down; CSV export.
- [ ] Action queue beside the evidence, with rule version, inputs and suppression reasons.
- [ ] Test representative records:
  - typical LGUs and places with missing values;
  - a zero-SEF LGU, a HUC and a CV > 20% place;
  - an NIR LGU and the NIR region;
  - a province-government record.

**Exit check:** A user can start the local server, find any LGU in the browser, see its fairness result and trace every number to its source. **First usable milestone.**

## Phase 5: Map, peers and patterns

- [ ] Obtain a permitted, versioned boundary asset (e.g. OCHA HDX COD-AB Philippines). Confirm it has NIR or can be dissolved to NIR from provinces. Simplify geometry for the web, validate PSGC matches, and report unmatched or obsolete shapes.
- [ ] Build the zoomable map:
  - 18 regions shaded by a chosen regional indicator (e.g. functional literacy 2024, SEF per learner, need index);
  - cities and municipalities shaded by a chosen municipal indicator or fairness result;
  - separate colour scales and period labels per level;
  - a distinct "not available" pattern.
- [ ] Synchronize map clicks with search and the selected level. Keep search usable for places without shapes.
- [ ] Peer cohorts by LGU type and income class, with cohort size and membership; sortable comparison table.
- [ ] Modified z-score screening for spending patterns where cohorts support it; persistence across years; sensitivity to thresholds.

**Exit check:** Map values equal table values and map selection equals search. If boundary validation fails, release with search only.

## Phase 6: Education and poverty context

- [ ] Show SY 2024–25 public K–12 enrolment and learners per school for the selected place.
- [ ] Regional literacy:
  - show 2024 functional literacy (total and by sex) and basic literacy for all 18 regions, labeled as population literacy (ages 10–64);
  - municipal profiles show their region's value only as labeled regional context.
- [ ] Optional: education access indicators (barangay ES coverage, small-school share, SHS availability), shown as access conditions, not learning.
- [ ] Show poverty with year (2023), level, CV and reliability flag.
- [ ] Review all wording to prevent causal claims and any implication of school-level learning results.

**Exit check:** Every education value has a valid place, period, population definition and source; unavailable measures are explicit.

## Phase 7: Investigation methods and optional PDF

- [ ] Scatterplots and Spearman correlations with n, missingness and exclusions. Examples:
  - poverty vs SEF per learner (municipal);
  - literacy vs SEF or GAA per learner (regional, n = 18, descriptive).
- [ ] Sensitivity report: rank stability across weight presets and exclusions; list of places that are "high need, low SEF" under every setting.
- [ ] Benjamini–Hochberg only for predefined batches.
- [ ] Optional PDF through a FastAPI download endpoint, from the same result object. Include weights, method, snapshot periods, sources and suppressed rules.
- [ ] Test statistical edge cases: ties, constant variables, small cohorts (18 regions), MAD = 0, zero SEF.

**Exit check:** A researcher can reproduce any displayed result with its weights and assumptions. The PDF matches the screen.

## Phase 8: End-to-end verification and release

- [ ] Test planner and resident journeys: map → region → municipality → fairness → source → PDF.
- [ ] Verify a clean local build starts the built React app and JSON API from one FastAPI server, with no public hosting or account dependency. Test the host-local address and any configured private-network access.
- [ ] Reconcile map, chart, table, drill-down, CSV and PDF values for sampled places.
- [ ] Verify:
  - no NAT or school-assessment results appear;
  - regional literacy is never shown as a municipality's value;
  - NIR GAA is never split by assumption;
  - regional and municipal results are never in one ranked list;
  - the benchmark is labeled hypothetical;
  - the prototype is described as a 2024 snapshot.
- [ ] Test every action rule and gate with representative records.
- [ ] Review accessibility, keyboard navigation, loading, empty and error states. Check performance with full municipal geometry.
- [ ] Publish citations, definitions, weights, coverage limits, known gaps and an as-of date.
- [ ] Run the PRD acceptance checklist and record disabled features and their unmet gates.

**Exit check:** The dashboard rebuilds in a clean environment, core workflows work without the map or PDF, and every enabled claim meets its data gate.

## After the first release

- [ ] Add a year selector to rebuild the same views for other years (e.g. FY 2021 / SY 2021–22 / poverty 2021; literacy 2019), shown as separate snapshots.
- [ ] Revisit school assessments only if DepEd releases nationwide school-level results.
- [ ] Seek official approved budgets, obligations, disbursements and balances for true budget utilization.
- [ ] Seek school-level allocation and classroom data before making school-level resource claims.
- [ ] Consider regression or panel analysis only where data quality and interpretation support it.

Automatic funding decisions, binding allocation formulas and optimization remain outside the first release. Fairness results and the action queue support review and prioritization; they do not decide funding.
