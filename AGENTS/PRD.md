# Product Requirements Document

**Product:** DepEd Basic Education Budget Transparency DSS
**Version:** 1.0 — proposed MVP
**Date:** 6 December 2026  
**Context:** Philippine LGU and DepEd basic education planning and oversight  
**Goal:** Let citizens inspect how LGU education funds are collected and spent, and help planners investigate gaps in budget execution and school conditions

## 1. Product purpose

Build a public, reproducible decision support system that shows each LGU's funding and identifiable spending for DepEd basic education, its trend over time, and clearly defined flags for further review. Provide Kindergarten–Grade 12 enrollment, assessment, school resource, and poverty context where valid data are available.

The education scope is public kindergarten, elementary, junior high school, and senior high school under DepEd. Higher education, universities, colleges, and TVET are excluded from education outcomes and education spending claims. Fiscal capacity, spending composition, transfer dependence, poverty, and available basic education indicators are potential explanatory dimensions. The product must support findings that contradict the initial hypotheses.

The MVP uses three citizen-first views, with investigation methods available within them:

1. **My LGU's Education Funds** — reported collections, spending, trends, and source records.
2. **Compare LGUs** — peer comparison, map, and documented flags for review.
3. **Education Context** — enrollment, available school conditions, and measured need alongside fiscal history.

## 2. Problem statement

Citizens cannot easily see how much their LGU collected for education, what was recorded as spent, and which questions remain unanswered. Planners also need to distinguish limited fiscal capacity, delayed execution, different spending priorities, reporting gaps, and educational need. Simple rankings of total spending cannot distinguish these conditions.

Users need comparisons that account for geography, time, LGU type, and relevant denominators. They also need to inspect the source records and assumptions behind a relationship or anomaly flag.

## 3. Users and decisions

| User | Primary need | Decision supported |
|---|---|---|
| Citizens and civil society groups | See sourced LGU education finance figures in plain language | Identify questions to raise through official accountability channels |
| LGU planners and Local School Boards | Compare education finances with relevant peers | Select spending patterns for review |
| DepEd planners and basic education researchers | Examine fiscal and school resource disparities | Identify places and questions requiring further study |
| Oversight and policy analysts | Inspect unusual or persistent observations | Prioritize verification and requests for supporting records |

## 4. Research questions

- How does identifiable basic education expenditure vary with LGU revenue capacity?
- How do basic education expenditure shares differ among comparable LGUs where the source categories permit them to be calculated?
- Does dependence on national transfers accompany different education spending priorities?
- How closely do SEF expenditures track annual collections, including possible delays?
- Where do recorded appropriations, obligations, disbursements, and balances show a genuine execution gap, if those records become available?
- Which LGUs have unusual expenditure composition or persistent spending deviations?
- Where do enrollment, school resources, assessment results, and poverty suggest further questions about funding distribution or service conditions?

These are research questions, not predetermined conclusions. Associations and flags do not independently establish causation, inefficiency, or wrongdoing.

## 5. Scope and priorities

### Required MVP

- Reproducible data preparation and validation.
- A citizen-readable LGU finance summary showing reported SEF collections, identifiable elementary and secondary expenditure, other SEF categories labeled separately, source year, and coverage.
- Search by LGU, select a fiscal year, and navigate between the three views while preserving place, period, and data version.
- An accounting-status label: **verified budget utilization** only when a valid budget/available-funds denominator and compatible spending stage are present; otherwise **spending-to-collection ratio**.
- Dataset coverage and provenance display.
- Compatible geography, year, and LGU-type filters.
- Peer comparisons in a table and interactive Philippine map, subject to validated boundary data and geographic joins.
- Modified Z-score screening and plain-language explanations of potential anomalies.
- An optional investigation panel for scatterplots and Spearman correlation, with appropriate uncertainty estimates and Benjamini–Hochberg adjustment for predefined batches when assumptions permit.
- Persistence summaries where comparable annual observations exist.
- Source-record drill-down and CSV exports of displayed results.
- Side-by-side observations for enrollment, available school resources, selected-school assessments, and poverty, with coverage labels and no causal language.
- Sensitivity checks for peer definitions, thresholds, and questionable observations.

### Optional extensions after the MVP

- Multiple or panel regression for selected relationships.
- Gini coefficients and Lorenz curves with explicit units and weighting.
- Capacity/spending quadrant matrix, if its denominators and accounting interpretation are validated.

### Deferred

- Funding allocation simulator and optimization.
- Policy brief generator or automated policy recommendations.
- Composite performance rankings, TOPSIS, and K-means clustering.
- School-level budgeting without verified school-level data.
- Accounts, role management, live data ingestion, and mandatory cloud hosting.

## 6. Data requirements

This PRD is based on repository documentation, a file/header/coverage scan of the supplied datasets, and a structural inspection of the 2024–25 school enrollment CSV. Fiscal–enrollment joins and the other enrollment years have not yet been validated.

| Source | Intended role | Documented coverage or constraint |
|---|---|---|
| LGF SEF | Earmarked education collections and identifiable basic education expenditure | LGU × year; 2009–2025; income and expenditure sheets stacked separately; expenditure categories also include higher education, TVET, adult education, sports, culture, and administration |
| LGU approved budgets, obligations, disbursements, and balances | Genuine budget utilization and execution-stage analysis | Not established in the supplied SEF/ARI/SRE data; obtain an official comparable source before calculating true utilization or calling funds idle |
| LGF ARI | Revenue capacity, revenue composition, transfer dependence | LGU × year; 2009–2025; 2025 preliminary; income-class coverage changes |
| LGF SRE | Total expenditure and broad education-sector context | LGU × year; historical unit and schema changes; sectoral expenditure more usable from approximately 2009; broad education amounts may mix levels |
| PSA basic education | Kindergarten through senior high enrollment rates, schools, public teachers, elementary textbooks, survival rates | Primarily regional; indicator-specific years; rates are not enrollment counts |
| PSA learning and literacy | DepEd NAT Grade 6, Grade 10, and Grade 12 scores | Regional; selected assessment years; general literacy measures span ages beyond basic education and are excluded from the core analysis |
| PSA poverty | Poverty incidence, magnitude, and uncertainty | Dictionaries specify 2018, 2021, 2023; regions, provinces, HUCs, and other listed aggregates |
| School equipment and resource inventory | Context for resource gaps | Not established from the enrollment or selected-school assessment CSVs; verify a public DepEd source before adding equipment indicators |
| National education finance | Public elementary, junior high, and senior high enrollment counts | Counts are national × year only: elementary and junior high 2000–2023, senior high 2016–2023; cannot normalize LGU or regional SEF directly |
| Regional vital mortality | Approximate population denominators | `implied_pop_thousands` is regional × year and derived from a rounded death rate; unsuitable as an LGU denominator |
| External school enrollment CSVs | DepEd basic education learner counts by school location | Nine school years, 2017–18 through 2025–26, are present. The inspected 2024–25 file has school ID, region, province, municipality, sector, management, and grade/sex counts. Other years and the fiscal join remain unvalidated. |
| Population denominators | Per-capita LGU measures | No directly matching LGU population count found in the supplied fiscal/PSA CSV schemas; official PSA census is a candidate source |
| Philippine administrative boundaries | Search/navigation and geographic comparison map | No validated boundary asset has been established for the product; use only a permitted, versioned public source with reviewed LGU joins and boundary dates |

The 2024–25 school file has 60,129 unique school rows, including 47,972 public schools and 47,954 with `school_management == "DepEd"`. Its 62 documented Kindergarten–Grade 12 count columns have no blanks or noninteger entries among those 47,954 rows. The observed management value is `DepEd`, while the README says `DepEd Managed`; implementation must use observed category values after checking each year. A complete fiscal–enrollment denominator requires reviewing location matches, school year alignment, and changes in school IDs and boundaries.

The README mentions municipal Small Area Estimates, but no municipal poverty file or corresponding schema was found in the supplied dataset scan. The poverty panels contain national, regional, provincial, highly urbanized city, and NCR district rows for 2018, 2021, and 2023. Municipal poverty comparisons remain disabled until supported by verified data.

### Candidate official supplemental sources

| Source | Potential use | Verification still required |
|---|---|---|
| [PSA 2024 census release, Table B workbook](https://psa.gov.ph/statistics/population-and-housing/node/1684077791) | Province, city, and municipality population counts and growth rates from the 2024 census | Open attachment “Table B” on the release page; validate its geographic fields and boundary changes; census counts are not annual estimates |
| [PSA 2020 census Table B](https://psa.gov.ph/statistics/population-and-housing/node/164811) | Official province, city, and municipality counts for a 2020 cross-section | Obtain the linked workbook and validate geography against fiscal rows |
| [DepEd Project Bukas machine-ready files](https://www.deped.gov.ph/machine-ready-files/) | School-level public basic education enrollment for aggregation to LGUs | Verify direct file access, years, school location identifiers, public-sector flags, and terms before use; the portal could not be opened through the research tool |

Before use, the project must verify each supplemental source's permitted use, record its provenance, version, and refresh date, and cite it in the application and documentation. Data must be obtained through published downloads or authorized access, without unauthorized scraping.

Every source must have recorded provenance, publication date, permitted use, and chart-level citations. Data-source terms and the project's software license must be recorded separately.

### Geographic and temporal rules

- The fiscal analytical unit is one LGU × fiscal year after reshaping source sheets.
- Distinguish provinces, cities, and municipalities; a province-government row is not automatically the sum of governments within that province.
- Join using validated geographic identifiers or a reviewed crosswalk, never unreviewed name similarity alone.
- Do not assign regional education results to individual LGUs as their measured outcomes.
- Do not assign provincial poverty estimates to municipalities as municipal estimates.
- Regional analyses require validated aggregation, coverage reporting, and checks for intergovernmental transfers or overlapping amounts.
- Respect HUC exclusions from provincial poverty figures and geographic boundary changes.
- Align fiscal and school years explicitly. Do not invent annual values between survey waves.
- For maps, keep province-government finances separate from component city and municipality finances. Display one government level at a time; a province polygon does not imply a total of its component governments.
- Record boundary vintage and report unmatched LGUs and polygons. Do not place an LGU value on an unverified or obsolete shape.

### Validation rules

- Preserve raw data; transformations produce separate analytical outputs.
- Record a source version and as-of date for each release; validate every manual data refresh before it replaces published results.
- Distinguish true zero, missing, suppressed, and documented non-reporting values.
- Resolve duplicates and expenditure parent/child hierarchies before aggregation.
- Check SEF/SRE overlap before combining amounts.
- Keep SEF's elementary and secondary expenditure categories distinct from university/college, vocational/technical, and adult education categories. The secondary category is not documented as separate junior and senior high amounts.
- Treat SEF administration, subsidiary services, sports, and culture as separate categories until records establish which portion directly supports DepEd basic education.
- Treat the SRE education-sector total as broad contextual spending unless its basic education portion can be isolated and validated.
- Harmonize currency units; use an identified deflator for real monetary trends.
- Record structural breaks, including the 2022 transfer change and relevant education measurement changes.
- Publish matched, excluded, and unmatched record counts for every analytical dataset.

## 7. Indicator definitions

| Indicator | Definition | Interpretation and gate |
|---|---|---|
| Identifiable basic education expenditure share | Validated SEF elementary and secondary expenditure / compatible SEF expenditure total | Measures the share of SEF spent in these two reported categories; does not capture all DepEd basic education funding |
| SEF spending-to-collection ratio | Verified total SEF expenditure / annual SEF collections | Context for the entire SEF; includes categories outside identifiable basic education; undefined when collections are zero |
| Verified SEF budget utilization | Compatible obligations or disbursements / approved available budget, using one documented accounting stage | Disabled until the required official records and definitions are validated; show numerator, denominator, and year |
| Identified basic education spending-to-collection ratio | SEF elementary plus secondary expenditure / annual SEF collections | Narrower DepEd proxy; excludes mixed categories that may still support basic education; undefined when collections are zero |
| SEF administrative share | SEF general administration expenditure / verified total SEF expenditure | Category definitions and non-overlapping totals required |
| Local revenue share | Locally sourced revenue / compatible income total | Denominator must follow the source accounting definition |
| Transfer dependence | National transfer revenue / compatible income total | Observe changes in transfer definitions |
| SEF collections per learner | SEF collections / compatible public-school learner count | Disabled without a matching geographic and temporal denominator |
| SEF collections per capita | SEF collections / compatible population count | Clearly labeled population-based alternative, not equivalent to per learner |
| Annual real expenditure change | Change in inflation-adjusted expenditure | Undefined percentage change where the previous value is zero |

Amounts spent above annual collections may involve previous balances or other receipts. A collection–expenditure difference must not be labeled confirmed idle funds. School counts must not be labeled classroom availability, and staff counts must not be labeled staffing adequacy without an appropriate denominator or standard. DepEd national school operating allocations and LGU SEF expenditure are separate funding streams and must not be combined without reconciliation.

The supplied data do not establish that a particular LGU allocated a stated amount to a particular school. Enrollment and NAT/ELLNA/CRLA results are observed conditions, not proven effects of LGU spending. The application may show them together for investigation, with matching period, geography, and coverage clearly stated. It must not label spending above annual collections as “over-utilization.”

## 8. Product views and user flows

### View 1 — My LGU's Education Funds

This is the landing view. Search for an LGU, choose a fiscal year, and show reported SEF collections, total SEF spending, identifiable elementary and secondary spending, and other categories separately. Show a year-by-year chart, category chart, accounting-status label, source version, and source-row drill-down. Each amount has a plain-language definition. Explain the difference between annual collections and an approved budget; never call their ratio verified utilization.

A small locator map may help users find a place, but search must remain available when map geometry is missing or a user cannot operate the map. A province-government record is explicitly identified as such. Do not display a component LGU's amounts as part of a province-government amount.

### View 2 — Compare LGUs

Choose a fiscal year, indicator, government level, and documented peer cohort. Show the same observations in a sortable table and an interactive Philippine map. The table is the exact-value reference; the map reveals spatial patterns and supports click-through to an LGU profile. Show one measure, unit, year, and government level at a time. Provide a legend with labeled ranges; missing, suppressed, unmatched, and zero values are distinguishable. Selecting a map area and selecting its table row must produce the same LGU, value, and source.

Map boundaries require a versioned, permitted public geometry source and reviewed joins to fiscal LGUs. Region, province, city, and municipality layers are separate. A province polygon may represent a province-government record only when labeled that way; it never represents an automatic sum of component-government budgets. Do not silently aggregate mixed levels or interpolate missing map values. If the map cannot be validated or loaded, the peer table remains usable. Keyboard access and a non-map path to every place are required.

Show peer medians and potential anomaly flags with the underlying amounts, cohort size, history, and a plain-language reason for review. Flags describe unusual reported values, not confirmed under-utilization, waste, or misconduct. Filters that change the benchmark must visibly recompute it. Scatterplots and correlation are in an expandable **Investigate pattern** panel rather than the default screen.

### View 3 — Education Context

For the selected place, show validated DepEd public Kindergarten–Grade 12 enrollment and its trend. Add verified school-resource measures only when their source and match are available. Show NAT, ELLNA, and CRLA as selected-school observations with assessment year, test-taker count, and coverage; do not treat them as full-LGU outcomes without adequate representativeness. Show poverty only at its measured geography, with that level prominent. State the fiscal-year/school-year pairing and any unmatched records.

Present finance and education conditions side by side to generate questions for follow-up. Do not imply that an LGU expenditure caused enrollment or assessment results. School-level funding claims require validated allocation records.

## 9. Analysis methods behind the views

**Peer benchmarking:** Define cohorts using LGU type and other justified characteristics. Show cohort membership and size. Keep the benchmark cohort separate from display-only filters; changing the cohort must explicitly recompute and relabel the benchmark. If the cohort is too small, suppress classification or offer a disclosed broader cohort.

**Modified Z-score:** For a selected indicator x within a cohort, calculate `MAD = median(abs(x - median(x)))` and `M_i = 0.6745 * (x_i - median(x)) / MAD`. Use `abs(M_i) > 3.5` as an initial potential-outlier rule, not an automatic finding of poor performance. Evaluate skew and peer suitability. A zero MAD makes this score unavailable; any alternative IQR/percentile method must have its own label and documented rule.

**Persistence and sensitivity:** Report flagged years out of valid comparable years and whether flags are consecutive; missing years do not count as normal observations. Recalculate flags under documented alternative peers and thresholds. Show whether a flag is stable or depends strongly on one choice.

**Optional investigation panel:** Default to one year and one observation per geographic unit. For valid paired observations, compute Spearman rank correlation and report rho, sample size, missingness, and uncertainty method. Label any fitted visual trend separately. Identify axes as levels, shares, rates, or changes. Return an unavailable result for constant variables or insufficient information. Flag shared numerators or denominators that can induce arithmetic association. Keep exploratory filter changes distinct from prespecified inference.

For small independent cross-sections, prefer exact or seeded Monte Carlo permutation inference when exchangeability is defensible; use an appropriate bootstrap for confidence intervals and disclose ties or unstable intervals. Geographic dependence and repeated observations can invalidate unrestricted resampling. If no defensible procedure is available, display descriptive correlation without an inferential claim. Apply Benjamini–Hochberg only within a defined, logged test batch; report raw and adjusted p-values and batch size. Do not describe a small p-value as proof, importance, or causation.

**Optional extensions:** A justified regression may include LGU and year effects for longitudinal data with suitable clustered uncertainty, subject to sample size, collinearity, influence, and identification checks. Lorenz curves and Gini coefficients require compatible nonnegative measures, positive aggregate resources, and stated LGU or learner weighting. A capacity/spending quadrant matrix may be added only after per-learner or per-capita denominators and the accounting interpretation are validated; shared collections in its axes can create a mechanical negative relationship. No peer median or quadrant is an official funding standard.

## 10. Shared interface requirements

- Persistent context strip: geography, period, cohort, indicator definitions, and data version.
- Preserve selected LGU and year across views; make the LGU search and view navigation usable without a map.
- Explicit loading, empty, insufficient-data, incompatible-selection, and calculation-error states.
- No silent substitution of geography, denominator, year, or algorithm.
- Explain flags in plain language and show the underlying numbers.
- Distinguish “reported amount,” “calculated ratio,” “verified budget utilization,” and “requires follow-up” visually and in exports.
- Provide a source and method panel that a citizen can understand without statistical training.
- Source citations appear on charts and exported results.
- Use labels or symbols in addition to color; tables support keyboard navigation and readable contrast.
- Exports include filters, method, thresholds, seed where relevant, sample size, and source version.
- Authorized maintainers can load a new source version through a documented offline refresh process; users see the as-of date and any changes in coverage.

## 11. Technical approach

Proposed stack: Python, Streamlit, Plotly, Pandas and/or DuckDB, SciPy, and Statsmodels. Pin compatible versions during implementation; do not assume the supplied requirements file is installable without verification.

Separate modules for ingestion, validation, indicators, statistics, geography, and presentation. All three views must consume the same validated analytical tables and indicator definitions.

Precompute expensive joins and cache analysis using the data version and complete filter/method configuration. Record random seeds for reproducibility. Set performance targets against a measured reference environment during implementation; show progress for longer calculations.

## 12. Acceptance criteria

- [ ] Every enabled indicator has a verified source, unit, geography, period, and denominator.
- [ ] All education outcomes refer to DepEd kindergarten through senior high; higher education, TVET, and adult education are excluded from core indicators.
- [ ] SEF elementary and secondary expenditure are identifiable; mixed or broad education categories are labeled and excluded from basic education totals until validated.
- [ ] Validated analytical tables contain no unexplained duplicate unit-year keys.
- [ ] No join increases row counts unexpectedly; unmatched records are reported.
- [ ] Missing, zero, and suppressed values remain distinguishable.
- [ ] Invalid or incompatible selections return explanatory states rather than fabricated results.
- [ ] Spearman results agree with a trusted implementation on known examples, including ties and constant inputs.
- [ ] Permutation/bootstrap outputs are reproducible with the same data and configuration.
- [ ] Multiple-testing results match the defined family and correction method.
- [ ] Modified Z-scores handle ordinary, extreme, and zero-MAD examples correctly.
- [ ] Peer flags match displayed cohorts and thresholds; display-only filtering does not silently alter peers.
- [ ] Zero collections do not produce infinite ratios or automatic poor-performance labels.
- [ ] Per-learner and per-capita comparisons are disabled without compatible denominators; the peer table remains usable with other valid indicators.
- [ ] The map is disabled until boundary provenance, version, permitted use, and fiscal-LGU joins are validated; the table and search remain usable.
- [ ] Map and table agree on LGU, government level, fiscal year, measure, unit, value, missingness, and source; map selection opens the same profile as table selection.
- [ ] Province-government and component-government records are shown in separate map layers, without implied aggregation or duplicate totals.
- [ ] Map legends distinguish zero, missing, suppressed, and unmatched areas; every mapped place can also be reached by keyboard-accessible search or table.
- [ ] Total SEF and identified basic education ratios remain separate and correctly labeled in views and exports.
- [ ] No screen, export, or flag calls a collections-based ratio true budget utilization, idle funds, or over-utilization.
- [ ] No school-level funding allocation or equipment measure is shown without a validated source at that level.
- [ ] Education outcomes and poverty context show geographic, period, and selected-school coverage and are not described as caused by LGU spending.
- [ ] Persistence counts only valid comparable years.
- [ ] Chart, table, drill-down, and export values agree.
- [ ] All three views support a complete place-to-source workflow; the optional investigation panel can reproduce a valid analysis, including a weak or null finding.
- [ ] Source citations and all material analytical assumptions are visible.
- [ ] A clean documented environment can rebuild the tables and launch the application.
- [ ] A manual source refresh records its as-of date, coverage changes, validation outcome, and source version before publication.

## 13. Implementation sequence

1. Resolve data access scope and inspect actual file coverage.
2. Establish geographic crosswalks, units, accounting definitions, and available denominators.
3. Build and validate analytical tables and the indicator catalog.
4. Implement the LGU finance profile, source drill-down, search, and shared context strip.
5. Obtain and validate permitted boundary data; implement peer table and matching map, then anomaly screening and persistence.
6. Implement education context with explicit fiscal/school-year pairing and coverage.
7. Add the investigation panel, sensitivity views, provenance, exports, and meaningful statistical/data tests.
8. Validate usability, accessibility, and performance with complete place-to-source workflows; add regression, inequality, or the quadrant matrix only if supported.

## 14. Open questions and release gates

| Question | Release consequence |
|---|---|
| Are municipal poverty estimates actually supplied? | Municipal poverty comparisons remain disabled until verified |
| Can the now-present school enrollment files be joined to SEF LGUs? The 2024–25 CSV has the needed location and count fields, but the match and other years are unvalidated. | Enable LGU per-learner views only for validated years and geography matches; show unmatched school and fiscal records |
| Are matching LGU population counts available? Official PSA census counts are a candidate supplemental source. | Per-capita views remain disabled until the source and geography/year join are validated |
| Can SEF elementary and secondary categories be treated as comparable across years and LGUs? | The identified basic education spending ratio remains disabled until validated |
| Do SEF/SRE amounts overlap or contain transfers? | Combined expenditure measures require reconciliation |
| Are fund balances and appropriations available? | Retain the collection-ratio label unless genuine utilization can be computed |
| Are official school-level allocations and equipment records available? | Disable those claims and keep enrollment/assessment data as contextual observations until verified |
| Can fiscal records be aggregated to education geography without duplication? | Regional fiscal–education comparisons require a validated aggregation |
| Are cohorts and repeated observations sufficient for inference? | Suppress unsupported regression, uncertainty estimates, or classifications |
| Is a permitted, versioned Philippine boundary asset available with reliable matches to fiscal LGUs? | Keep the map disabled and use search plus the peer table until validated |

## 15. References

- `../README.md`
- `../ETHICAL_USE.md`
- `../docs/DATA_DICTIONARY_SEF.md`
- `../docs/DATA_DICTIONARY_ARI.md`
- `../docs/SRE_DATA_DICTIONARY.md`
- `../docs/DATA_DICTIONARY_Region_Basic_Ed.md`
- `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`
- [SciPy: Spearman correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
- [Statsmodels: Multiple-testing correction](https://www.statsmodels.org/stable/generated/statsmodels.stats.multitest.multipletests.html)
- [NIST: Detection of outliers](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
