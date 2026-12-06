# DepEd Basic Education SEF Fairness Dashboard: Roadmap

**Status:** Proposed implementation plan (aligned to PRD v0.9)
**Date:** 6 December 2026
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md)

## Objective and release rule

<<<<<<< Updated upstream
Deliver one filterable decision-support dashboard built around a zoomable Philippine map.
=======
Deliver one self-hosted browser decision-support dashboard with two separate Grade 6 tracks. The municipality track covers CAR and Regions I, III, VIII, and IX using selected-school NAT and public enrollment from SY 2023–24 alongside FY 2023 LGU SEF. The historical regional track covers the other 12 regions using published Grade 6 NAT and public enrollment from SY 2021–22 alongside FY 2021 region-tagged DepEd GAA appropriations. Selecting a place opens a dated profile with funding, education context, coverage, peer comparison, and evidence-gated follow-up actions. A small optional map helps find a place; users may generate a source-backed PDF on request. The education scope is DepEd public Kindergarten through Grade 12. No NAT forecast or cross-track ranking is used.
>>>>>>> Stashed changes

- **Zoomed out, all 17 regions:** regional fairness using published SY 2021–22 Grade 6 NAT, 2021 regional poverty, learners per school, city+municipal SEF per learner, and FY 2021 DepEd GAA appropriations. GAA is kept separate from SEF.
- **Zoomed in, all cities and municipalities:** fairness using FY 2023 SEF, SY 2023–24 public enrolment and 2023 municipal poverty. Municipal NAT (SY 2023–24) is added only where it can be computed, in CAR and Regions I, III, VIII and IX.
- Fairness uses the transparent, rank-based method in PRD section 10, with published adjustable weights.
- No NAT forecast, imputation or cross-round trend, and no cross-level ranking.
- A source-backed PDF is available on request.

Complete phases in dependency order. An indicator can remain unavailable when its source gate is unmet; missing evidence is never presented as fact. Annual SEF collections and expenditure support a spending-to-collection ratio, not budget-utilization claims.

<<<<<<< Updated upstream
## Phase 0: Product contract and project setup
=======
- [ ] Confirm the single-dashboard layout, shared filters, small optional map, optional PDF action, first-release indicators, and exclusions against the PRD.
- [ ] Adopt Python/FastAPI for authoritative analytical results and JSON endpoints, and React/TypeScript with Vite for the browser interface. Document a frontend build served with the API from one local FastAPI process; public hosting is not required.
- [ ] Define the selected-place profile and first charts: peer comparison dot plot and assessment-coverage bar. Plan municipal SEF trend and spending-category charts below the decision summary; retain the heatmap as a later enhancement.
- [ ] Define the five-region municipality and 12-other-region historical decision states, their exact FY/SY pairings, separate GAA and SEF labels, Grade 6 source populations, and unavailable states; never mix their peer rows.
- [ ] Approve a versioned action-rule sheet before reviewing flags: peer groups, low/high definitions, minimum matched eligible Grade 6 school coverage, test-taker count, regional/municipal peer size, and suppression reasons.
- [ ] Define the first-release fiscal years and LGU types based on verified data coverage, not assumed file ranges.
- [ ] Create an indicator catalog with formula, unit, geography, period, accounting stage, source, and enablement rule for each measure.
- [ ] Use “spending-to-collection ratio” for expenditure divided by annual collections in the dashboard, exports, tests, and PDF; agree on plain-language missing-data and review-flag labels.
- [ ] Establish pinned Python and JavaScript dependencies, directory conventions, and commands to rebuild data, build the frontend, and start the self-hosted server. Default to a host-local address; document private-network access as an explicit operator choice.
- [ ] Record open source and licensing questions in a decision log.
>>>>>>> Stashed changes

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
- [ ] Establish the project environment (`.venv`, pinned dependencies), directory conventions and rebuild/launch commands.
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
<<<<<<< Updated upstream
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
- [ ] Derive action results from the approved rule sheet. Keep both fired and suppressed rules, with inputs and reasons.
- [ ] Generate lineage and reconciliation reports. Reject unexplained duplicate keys or row multiplication.
=======
- [ ] Build separate ARI, SRE, school enrollment, regional public enrollment, regional DepEd GAA, regional NAT, selected-school assessment, and poverty tables according to the ERD.
- [ ] Calculate validated indicators, including SEF collections per learner and the separate total/basic-education spending-to-collection ratios, with explicit zero-denominator and missing-data behavior.
- [ ] Calculate region-tagged DepEd GAA appropriation per public learner only for compatible fiscal/school-year pairs; keep appropriation and SEF spending streams separate.
- [ ] Build two separate, versioned decision-profile outputs with their own eligible geography, peer cohorts, source dates, matching/coverage fields, and explicit unavailable states. Exclude predicted NAT and cross-track ranks.
- [ ] Derive evidence-gated action results from the approved rule sheet: learning/resource review, resource-delivery/barrier review, accounting-record request, data-verification request, or historical regional review. Retain fired and suppressed rules with inputs and reasons.
- [ ] Define typed API response contracts for place profiles, peer rows, coverage, rule evidence, source drill-down, and unavailable states. Keep all calculations in Python so browser charts and PDF use the same values.
- [ ] Generate source-to-output lineage and reconciliation reports; reject unexplained duplicate unit-year keys or row multiplication.
- [ ] Automate data validation and produce rebuildable analytical outputs for the application.
>>>>>>> Stashed changes

**Exit check:** A clean rebuild yields the same amounts and fairness results, and flags any unexplained change.

<<<<<<< Updated upstream
## Phase 4: Core dashboard (search first)

- [ ] Implement the one-page layout, level selector, place search, shared filters and persistent context strip (place, FY/SY/poverty year, weights, data version).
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

**Exit check:** A user can find any LGU, see its fairness result and trace every number to its source. **First usable milestone.**
=======
## Phase 4 — Self-hosted application and fiscal profile

- [ ] Implement read-only FastAPI endpoints for place search, profile, fiscal indicators, source/calculation details, and CSV export. Serve the built React frontend from the same local process for normal use.
- [ ] Implement the React single-page shell, decision-track selection, place search, shared geography filters, and a persistent place/FY/SY/source-version header. Selecting a place opens one profile; keep municipal fiscal-only search available outside the five NAT regions with learning actions unavailable.
- [ ] In municipality and fiscal-only LGU views, show SEF collected, total SEF spent, identifiable elementary and secondary spending, and other categories separately.
- [ ] In the historical regional track, display validated FY 2021 region-tagged DepEd GAA appropriations as appropriations, with Central/Nationwide exclusions disclosed; never merge them with LGU SEF.
- [ ] Add plain-language definitions, spending-to-collection labels and caveats, and source-row drill-down.
- [ ] Add downloadable displayed values with source version and calculation details.
- [ ] Show a dated fiscal profile and clear placeholders for education, peer, and action sections until their validated endpoints are ready.
- [ ] Test representative LGUs, years with missing values, zero collections, and a province-government record.

**Exit check:** A resident can start the local server, find an LGU in the browser, and trace each headline fiscal amount to its reported source. This is the first usable product milestone.
>>>>>>> Stashed changes

## Phase 5: Map, peers and patterns

<<<<<<< Updated upstream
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
=======
- [ ] Define municipality cohorts by LGU type and other justified attributes, and a separate 12-region historical cohort; display cohort size and membership.
- [ ] Build a sortable comparison table with exact values, units, peer reference values, and missing-data states.
- [ ] Expose peer rows and exact reference values through the API; keep the cohort and track in each response so browser views cannot silently mix municipality and regional observations.
- [ ] Define minimum cohort and missingness rules; implement modified Z-score screening only where the cohort and distribution support it, explaining each flag with underlying figures.
- [ ] Add comparable-year persistence and sensitivity to peer or threshold changes.
- [ ] Obtain a permitted, versioned Philippine administrative-boundary asset; validate levels, dates, geometry, and reviewed `LGU_MAP_MATCH` and `REGION_MAP_MATCH` links.
- [ ] Add a small locator map for selecting a validated region or LGU; synchronize selection with search and analysis level. A region shape selects the regional analysis, not an implied sum of LGU budgets.
- [ ] Keep keyboard-accessible search available for every LGU, including those with missing or unmatched shapes.
- [ ] Verify that province-government and component-government values never appear as one combined total.
>>>>>>> Stashed changes

**Exit check:** Map values equal table values and map selection equals search. If boundary validation fails, release with search only.

## Phase 6: Education and poverty context

<<<<<<< Updated upstream
- [ ] Show public K–12 enrolment, learners per school and year-to-year coverage for the selected place.
- [ ] Regional NAT: show SY 2021–22 as gap from national for all 17 regions. Earlier rounds may appear only as separately dated, within-round rankings with a "different test versions" label; no trend lines.
- [ ] Municipal NAT: show SY 2023–24 observed tested-school MPS and its value relative to the region, with test-taker count and matched-school coverage, only where the gate passes. Show "not available" elsewhere.
- [ ] Optional: NAT + ELLNA cross-check panel in the five regions. Education access indicators (barangay ES coverage, small-school share, SHS availability) shown as access conditions, not learning.
- [ ] Show poverty with year, level, CV and reliability flag.
- [ ] Review all wording to prevent causal claims.
=======
- [ ] Show validated DepEd public Kindergarten–Grade 12 enrollment and year-to-year coverage for the selected region or LGU; reconcile regional counts to included schools.
- [ ] Display fiscal year and school year together with the documented alignment rule.
- [ ] Show published SY 2021–22 regional Grade 6 NAT in the 12-region historical decision track, excluding the national-total row; pair with validated SY 2021–22 enrollment and separately labeled FY 2021 GAA. Label every review prompt historical and request current evidence.
- [ ] Show observed tested-school SY 2023–24 Grade 6 NAT only for matched selected schools in CAR and Regions I, III, VIII, IX, with eligible/matched school counts and test-taker coverage; suppress municipality learning actions below the approved gate. Other municipalities explicitly show NAT unavailable. Apply separate file-specific gates to ELLNA and CRLA outside the main decision rules.
- [ ] Complete the selected-place profile with a track-specific peer comparison dot plot and an eligible-versus-matched Grade 6 school coverage bar for municipalities. Show regional NAT coverage metadata where published. Each plot has exact values, source/period labels, and a table or text equivalent; never combine funding and NAT units on one axis.
- [ ] Put the track-specific evidence-gated action queue beside the peer and coverage evidence, with requested next records, rule version, peer benchmark, and a clear reason for suppressed learning flags.
- [ ] After the peer and coverage visuals, add municipal SEF collections/expenditure fiscal-year trend and spending-category charts below the decision summary, with units and data-coverage labels; do not imply a NAT outcome trend from one wave.
- [ ] Show validated municipal SAE estimates at matched municipalities and other poverty series only at their measured geography and survey year; report reliability and match coverage.
- [ ] Add school equipment or resources only after validating an official compatible source; otherwise show the data gap.
- [ ] Review all finance/education wording to prevent unsupported claims about causation or school-level allocations.
>>>>>>> Stashed changes

**Exit check:** Every education value has a valid place, period, population or sample definition and source; unavailable measures are explicit.

## Phase 7: Investigation methods and optional PDF

<<<<<<< Updated upstream
- [ ] Scatterplots and Spearman correlations (e.g. poverty vs SEF per learner; NAT vs SEF per learner within the NAT set) with n, missingness and exclusions.
- [ ] Sensitivity report: rank stability across weight presets and exclusions; list of places that are "high need, low SEF" under every setting.
- [ ] Benjamini–Hochberg only for predefined batches.
- [ ] Optional PDF from the same result object, including weights, method, periods, coverage, sources and suppressed rules.
- [ ] Test statistical edge cases: ties, constant variables, small cohorts, MAD = 0, empty NAT set.
=======
- [ ] Add the optional scatterplot and Spearman correlation panel with observation count, missingness, axis definitions, and unavailable states.
- [ ] Implement defensible uncertainty methods only for data that meet their assumptions; record seeds and assumptions.
- [ ] Apply Benjamini–Hochberg correction only to predefined, logged test batches when appropriate.
- [ ] Explain arithmetic relationships caused by shared numerators or denominators and distinguish exploratory filters from prespecified tests.
- [ ] Export displayed comparisons, flags, filters, methods, source versions, and coverage information.
- [ ] Build an optional Generate PDF API endpoint using a controlled Python report template and the same versioned decision profile and action queue as the dashboard; include track, exact FY/SY, funding-stream labels, NAT coverage and historical status, rule/suppression reasons, sources, filters, accounting caveats, and unavailable context. Trigger the download from React only on user request.
- [ ] Verify that generating a PDF is not required for dashboard search, filtering, or source drill-down.
- [ ] Test known statistical edge cases, including ties, constant variables, small cohorts, and zero median absolute deviation.
>>>>>>> Stashed changes

**Exit check:** A researcher can reproduce any displayed result with its weights and assumptions. The PDF matches the screen.

## Phase 8: End-to-end verification and release

<<<<<<< Updated upstream
- [ ] Test planner and resident journeys: map → region → municipality → fairness → source → PDF.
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
=======
- [ ] Test resident and planner journeys across the dashboard, from search and filters through source record and optional PDF.
- [ ] Verify a clean local build starts the built React app and JSON API from one FastAPI server, with no public hosting or account dependency. Test the documented host-local address and any explicitly configured private-network access.
- [ ] Reconcile chart, table, source drill-down, CSV, and any generated PDF values for sampled LGUs and years; check map selection against search when enabled.
- [ ] Verify FY 2021 regional GAA, SY 2021–22 public enrollment, and published Grade 6 NAT for the 12-region historical track; verify FY 2023 municipal SEF, SY 2023–24 public enrollment, and selected-school Grade 6 NAT for the five-region track. Check that no regional score is copied onto a municipality, no selected-school result is labeled municipality-wide, and no cross-track ranking or predicted NAT appears.
- [ ] Test every action rule and suppression gate with representative records, including insufficient matched-school coverage, zero denominators, small peer cohorts, unavailable outcomes, and a valid accounting-pattern review.
- [ ] Review accessibility, keyboard navigation, mobile layout, loading, empty, and error states.
- [ ] Check performance on the full validated dataset and optimize slow joins or calculations.
- [ ] Publish source citations, indicator definitions, coverage limits, known gaps, and an as-of date.
- [ ] Document the offline refresh procedure, including validation, versioning, regression checks, and rollback of a bad refresh.
- [ ] Run the PRD acceptance checklist and record any explicitly disabled features and their unmet gates.
>>>>>>> Stashed changes

**Exit check:** The dashboard rebuilds in a clean environment, core workflows work without the map or PDF, and every enabled claim meets its data gate.

## After the first release

- [ ] Add the 2018/2021 fairness rounds for comparison over time (SEF and poverty only; no NAT trend).
- [ ] Seek official approved budgets, obligations, disbursements and balances for true budget utilization.
- [ ] Seek school-level allocation and classroom data before making school-level resource claims.
- [ ] Consider regression or panel analysis only where data quality and interpretation support it.

Automatic funding decisions, binding allocation formulas and optimization remain outside the first release. Fairness results and the action queue support review and prioritization; they do not decide funding.
