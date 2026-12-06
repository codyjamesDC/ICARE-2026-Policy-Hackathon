# DepEd Basic Education SEF Transparency Dashboard — Roadmap

**Status:** Proposed implementation plan
**Date:** 6 December 2026
**Companions:** [PRD.md](PRD.md) · [ERD.md](ERD.md)

## Objective and release rule

Deliver one filterable decision-support dashboard with two separate Grade 6 tracks. The municipality track covers CAR and Regions I, III, VIII, and IX using selected-school NAT and public enrollment from SY 2023–24 alongside FY 2023 LGU SEF. The historical regional track covers the other 12 regions using published Grade 6 NAT and public enrollment from SY 2021–22 alongside FY 2021 region-tagged DepEd GAA appropriations. A small optional map helps find a place; users may generate a source-backed PDF on request. The education scope is DepEd public Kindergarten through Grade 12. No NAT forecast or cross-track ranking is used.

Complete phases in dependency order. An indicator can remain unavailable when its source gate is unmet; missing evidence cannot be presented as fact. Annual SEF collections and expenditures support a spending-to-collection ratio, not approved-budget utilization or idle-funds claims. Keep true utilization disabled until compatible official budget and execution records are validated. The proposed ₱26/₱86 per-learner comparison remains outside product claims until reproduced from documented SEF, enrollment, poverty, and matching rules.

## Phase 0 — Product contract and project setup

- [ ] Confirm the single-dashboard layout, shared filters, small optional map, optional PDF action, first-release indicators, and exclusions against the PRD.
- [ ] Define the five-region municipality and 12-other-region historical decision states, their exact FY/SY pairings, separate GAA and SEF labels, Grade 6 source populations, and unavailable states; never mix their peer rows.
- [ ] Approve a versioned action-rule sheet before reviewing flags: peer groups, low/high definitions, minimum matched eligible Grade 6 school coverage, test-taker count, regional/municipal peer size, and suppression reasons.
- [ ] Define the first-release fiscal years and LGU types based on verified data coverage, not assumed file ranges.
- [ ] Create an indicator catalog with formula, unit, geography, period, accounting stage, source, and enablement rule for each measure.
- [ ] Use “spending-to-collection ratio” for expenditure divided by annual collections in the dashboard, exports, tests, and PDF; agree on plain-language missing-data and review-flag labels.
- [ ] Establish the project environment, pinned dependencies, directory conventions, and commands to rebuild data and launch the application.
- [ ] Record open source and licensing questions in a decision log.

**Exit check:** The team can identify exactly what each first-release screen may claim and can reproduce the project environment.

## Phase 1 — Source inventory and data audit

- [ ] Inventory SEF, ARI, SRE, enrollment, published regional NAT, selected-school NAT, municipal SAE, other poverty, PSGC, census, and BetterGov DepEd GAA files with source version, years, grain, units, and permitted use.
- [ ] Profile missing, zero, suppressed, duplicate, and non-reporting values separately.
- [ ] Inspect SEF income and expenditure sheets, category hierarchies, and year-to-year definition changes; prevent parent/child double counting.
- [ ] Validate all nine enrollment years, including school IDs, management values, grade counts, and location coverage; document changes across years.
- [ ] Validate the supplied municipal SAE workbook's codes, 2018/2021 estimates, CV, exclusions, and correspondence with the PSGC crosswalk; record assessment sample coverage separately for NAT, ELLNA, and CRLA.
- [ ] Verify the FY 2021 BetterGov DepEd Office of the Secretary agency-region subset, appropriation units, Central/Nationwide exclusions, and basic-education scope; identify the published SY 2021–22 regional Grade 6 NAT wave and confirm the 12 eligible regions.
- [ ] Audit selected-school Grade 6 NAT SY 2023–24 in the five regions against eligible public Grade 6 school records; report matched-school shares, test-taker counts, and unmatched locations by municipality.
- [ ] Reproduce or reject the proposed ₱26/₱86 per-learner poverty-group medians using a saved source snapshot, matching rules, cohort definition, and calculation before citing them.
- [ ] Produce a coverage and data-quality report listing usable indicators and excluded records by source and year.

**Exit check:** No indicator is enabled solely because a column exists; its meaning and usable coverage are documented.

## Phase 2 — Geographic and temporal matching

- [ ] Build reviewed LGU identifiers and a crosswalk for fiscal names, LGU type, region, province, and validity period.
- [ ] Match DepEd school locations to LGUs; publish matched, ambiguous, and unmatched counts for each school year.
- [ ] Define and validate explicit fiscal-year to school-year pairings for every education comparison; document both periods in the UI.
- [ ] Validate FY 2023 SEF with SY 2023–24 school enrollment/NAT for the municipality track, and FY 2021 GAA with SY 2021–22 regional enrollment/NAT for the historical track; record why each pairing is appropriate and its limits.
- [ ] Build reviewed region mappings across DepEd school locations, BetterGov GAA tags, and PSA NAT labels; keep national totals and Central/Nationwide records out of region peer rows.
- [ ] Keep province-government records separate from component-city and municipality-government records.
- [ ] Check boundary changes, school relocations, school-ID changes, and HUC treatment before longitudinal or poverty joins.
- [ ] Approve only joins whose geography and period are compatible; retain failures for review rather than guessing.

**Exit check:** Every published regional or LGU result and learner denominator has a documented, reproducible geography and period match path.

## Phase 3 — Reproducible analytical data

- [ ] Preserve raw source rows and build versioned staging tables.
- [ ] Normalize SEF collections and mutually exclusive spending categories into the `SEF_ANNUAL` grain.
- [ ] Build separate ARI, SRE, school enrollment, regional public enrollment, regional DepEd GAA, regional NAT, selected-school assessment, and poverty tables according to the ERD.
- [ ] Calculate validated indicators, including SEF collections per learner and the separate total/basic-education spending-to-collection ratios, with explicit zero-denominator and missing-data behavior.
- [ ] Calculate region-tagged DepEd GAA appropriation per public learner only for compatible fiscal/school-year pairs; keep appropriation and SEF spending streams separate.
- [ ] Build two separate, versioned decision-profile outputs with their own eligible geography, peer cohorts, source dates, matching/coverage fields, and explicit unavailable states. Exclude predicted NAT and cross-track ranks.
- [ ] Derive evidence-gated action results from the approved rule sheet: learning/resource review, resource-delivery/barrier review, accounting-record request, data-verification request, or historical regional review. Retain fired and suppressed rules with inputs and reasons.
- [ ] Generate source-to-output lineage and reconciliation reports; reject unexplained duplicate unit-year keys or row multiplication.
- [ ] Automate data validation and produce rebuildable analytical outputs for the application.

**Exit check:** A clean rebuild yields the same reported amounts and flags any unexplained change in coverage or totals.

## Phase 4 — Core filterable dashboard

- [ ] Implement one-page dashboard sections, decision-track selection, place search, shared geography filters, and a persistent place/FY/SY/source-version header. Keep municipal fiscal-only search available outside the five NAT regions with learning actions unavailable.
- [ ] In municipality and fiscal-only LGU views, show SEF collected, total SEF spent, identifiable elementary and secondary spending, and other categories separately.
- [ ] In the historical regional track, display validated FY 2021 region-tagged DepEd GAA appropriations as appropriations, with Central/Nationwide exclusions disclosed; never merge them with LGU SEF.
- [ ] Add annual trend and spending-category charts with units and data-coverage labels.
- [ ] Add plain-language definitions, spending-to-collection labels and caveats, and source-row drill-down.
- [ ] Add downloadable displayed values with source version and calculation details.
- [ ] Put the track-specific action queue beside the evidence, with requested next records, rule version, coverage, peer benchmark, and a clear explanation for suppressed learning flags.
- [ ] Test representative LGUs, years with missing values, zero collections, and a province-government record.

**Exit check:** A resident can find an LGU and trace each headline amount to its reported source on the dashboard. This is the first usable product milestone.

## Phase 5 — Peer patterns and small place-finder map

- [ ] Define municipality cohorts by LGU type and other justified attributes, and a separate 12-region historical cohort; display cohort size and membership.
- [ ] Build a sortable comparison table with exact values, units, peer reference values, and missing-data states.
- [ ] Define minimum cohort and missingness rules; implement modified Z-score screening only where the cohort and distribution support it, explaining each flag with underlying figures.
- [ ] Add comparable-year persistence and sensitivity to peer or threshold changes.
- [ ] Obtain a permitted, versioned Philippine administrative-boundary asset; validate levels, dates, geometry, and reviewed `LGU_MAP_MATCH` and `REGION_MAP_MATCH` links.
- [ ] Add a small locator map for selecting a validated region or LGU; synchronize selection with search and analysis level. A region shape selects the regional analysis, not an implied sum of LGU budgets.
- [ ] Keep keyboard-accessible search available for every LGU, including those with missing or unmatched shapes.
- [ ] Verify that province-government and component-government values never appear as one combined total.

**Exit check:** The peer table and dashboard funding figures agree, and map selection matches search when enabled. If boundary validation fails, release the dashboard with search and the peer table while keeping the map disabled.

## Phase 6 — Education and poverty context

- [ ] Show validated DepEd public Kindergarten–Grade 12 enrollment and year-to-year coverage for the selected region or LGU; reconcile regional counts to included schools.
- [ ] Display fiscal year and school year together with the documented alignment rule.
- [ ] Show published SY 2021–22 regional Grade 6 NAT in the 12-region historical decision track, excluding the national-total row; pair with validated SY 2021–22 enrollment and separately labeled FY 2021 GAA. Label every review prompt historical and request current evidence.
- [ ] Show observed tested-school SY 2023–24 Grade 6 NAT only for matched selected schools in CAR and Regions I, III, VIII, IX, with eligible/matched school counts and test-taker coverage; suppress municipality learning actions below the approved gate. Other municipalities explicitly show NAT unavailable. Apply separate file-specific gates to ELLNA and CRLA outside the main decision rules.
- [ ] Show validated municipal SAE estimates at matched municipalities and other poverty series only at their measured geography and survey year; report reliability and match coverage.
- [ ] Add school equipment or resources only after validating an official compatible source; otherwise show the data gap.
- [ ] Review all finance/education wording to prevent unsupported claims about causation or school-level allocations.

**Exit check:** Every education-context value has a valid place, period, population or sample definition, and source; unavailable measures are explicit.

## Phase 7 — Investigation methods and optional PDF

- [ ] Add the optional scatterplot and Spearman correlation panel with observation count, missingness, axis definitions, and unavailable states.
- [ ] Implement defensible uncertainty methods only for data that meet their assumptions; record seeds and assumptions.
- [ ] Apply Benjamini–Hochberg correction only to predefined, logged test batches when appropriate.
- [ ] Explain arithmetic relationships caused by shared numerators or denominators and distinguish exploratory filters from prespecified tests.
- [ ] Export displayed comparisons, flags, filters, methods, source versions, and coverage information.
- [ ] Build an optional Generate PDF action using a controlled report template and the same versioned decision profile and action queue as the dashboard; include track, exact FY/SY, funding-stream labels, NAT coverage and historical status, rule/suppression reasons, sources, filters, accounting caveats, and unavailable context.
- [ ] Verify that generating a PDF is not required for dashboard search, filtering, or source drill-down.
- [ ] Test known statistical edge cases, including ties, constant variables, small cohorts, and zero median absolute deviation.

**Exit check:** A researcher can reproduce a displayed result and its assumptions. If requested, the PDF agrees with the on-screen result; unsupported inference produces an explanatory unavailable state.

## Phase 8 — End-to-end verification and release

- [ ] Test resident and planner journeys across the dashboard, from search and filters through source record and optional PDF.
- [ ] Reconcile chart, table, source drill-down, CSV, and any generated PDF values for sampled LGUs and years; check map selection against search when enabled.
- [ ] Verify FY 2021 regional GAA, SY 2021–22 public enrollment, and published Grade 6 NAT for the 12-region historical track; verify FY 2023 municipal SEF, SY 2023–24 public enrollment, and selected-school Grade 6 NAT for the five-region track. Check that no regional score is copied onto a municipality, no selected-school result is labeled municipality-wide, and no cross-track ranking or predicted NAT appears.
- [ ] Test every action rule and suppression gate with representative records, including insufficient matched-school coverage, zero denominators, small peer cohorts, unavailable outcomes, and a valid accounting-pattern review.
- [ ] Review accessibility, keyboard navigation, mobile layout, loading, empty, and error states.
- [ ] Check performance on the full validated dataset and optimize slow joins or calculations.
- [ ] Publish source citations, indicator definitions, coverage limits, known gaps, and an as-of date.
- [ ] Document the offline refresh procedure, including validation, versioning, regression checks, and rollback of a bad refresh.
- [ ] Run the PRD acceptance checklist and record any explicitly disabled features and their unmet gates.

**Exit check:** The dashboard can be rebuilt in a clean environment, users can complete core workflows without a map or PDF, optional PDF generation works when requested, and every enabled claim meets its data gate.

## After the first release

- [ ] Add an optional indicator heatmap once the peer table and action rules are stable. Use separate municipality and historical regional views; show funding per learner, Grade 6 NAT, assessment coverage, and review status with units, dates, and explicit missing/suppressed cells. Reconcile each cell to the existing peer table and preserve exact-value access without colour.
- [ ] Seek official approved budgets, obligations, disbursements, and balances; add true budget-utilization measures only after accounting reconciliation.
- [ ] Seek verified school-level allocation and equipment records before showing school-level funding or resource-gap claims.
- [ ] Consider regression, inequality measures, or a capacity/spending matrix only where data quality and interpretation support them.

Funding allocation simulation, composite rankings, automatic funding or policy decisions, and optimization remain outside the first release as specified in the PRD. The evidence-gated action queue provides review tasks only.
