# Product Requirements Document

**Product:** DepEd Basic Education Equity & Spending DSS  
**Version:** 0.4 — proposed MVP  
**Date:** 6 December 2026  
**Context:** Philippine LGU and DepEd basic education planning and oversight  
**Goal:** Support evidence-based decisions about the distribution and use of public education resources

## 1. Product purpose

Build a reproducible decision support system that helps users discover relationships between LGU finances and DepEd basic education resources, compare similar LGUs, and identify unusual spending patterns for further examination.

The education scope is public kindergarten, elementary, junior high school, and senior high school under DepEd. Higher education, universities, colleges, and TVET are excluded from education outcomes and education spending claims. Fiscal capacity, spending composition, transfer dependence, poverty, and available basic education indicators are potential explanatory dimensions. The product must support findings that contradict the initial hypotheses.

The MVP consists of two tabs:

1. **Evidence & Correlation Explorer**
2. **Fiscal Capacity & Spending Triage**

## 2. Problem statement

Education funding differences can reflect differences in local revenue capacity, expenditure priorities, execution timing, educational need, or reporting completeness. Simple rankings of total spending cannot distinguish these conditions.

Users need comparisons that account for geography, time, LGU type, and relevant denominators. They also need to inspect the source records and assumptions behind a relationship or anomaly flag.

## 3. Users and decisions

| User | Primary need | Decision supported |
|---|---|---|
| LGU planners and Local School Boards | Compare education finances with relevant peers | Select spending patterns for review |
| DepEd planners and basic education researchers | Examine fiscal and school resource disparities | Identify places and questions requiring further study |
| Oversight and policy analysts | Inspect unusual or persistent observations | Prioritize verification and requests for supporting records |

## 4. Research questions

- How does identifiable basic education expenditure vary with LGU revenue capacity?
- How do basic education expenditure shares differ among comparable LGUs where the source categories permit them to be calculated?
- Does dependence on national transfers accompany different education spending priorities?
- How closely do SEF expenditures track annual collections, including possible delays?
- Which LGUs have unusual expenditure composition or persistent spending deviations?
- Where do poverty and educational needs coincide with lower education resources?

These are research questions, not predetermined conclusions. Associations and flags do not independently establish causation, inefficiency, or wrongdoing.

## 5. Scope and priorities

### Required MVP

- Reproducible data preparation and validation.
- Dataset coverage and provenance display.
- Compatible geography, year, and LGU-type filters.
- Interactive scatterplots and Spearman correlation.
- Appropriate significance calculations and confidence intervals when assumptions permit.
- Benjamini–Hochberg adjustment for predefined batches of tests.
- Peer comparisons, conditional quadrant classification, and modified Z-score screening.
- Persistence summaries where comparable annual observations exist.
- Source-record drill-down and CSV exports of displayed results.
- Sensitivity checks for peer definitions, thresholds, and questionable observations.

### Optional extensions after the MVP

- Multiple or panel regression for selected relationships.
- Gini coefficients and Lorenz curves with explicit units and weighting.

### Deferred

- Funding allocation simulator and optimization.
- Policy brief generator or automated policy recommendations.
- Composite performance rankings, TOPSIS, and K-means clustering.
- School-level budgeting without verified school-level data.
- Accounts, role management, live data ingestion, and mandatory cloud hosting.

## 6. Data requirements

This PRD is based on repository documentation. Dataset contents have not been inspected or validated. Availability below is documented, not verified.

| Source | Intended role | Documented coverage or constraint |
|---|---|---|
| LGF SEF | Earmarked education collections and identifiable basic education expenditure | LGU × year; 2009–2025; income and expenditure sheets stacked separately; expenditure categories also include higher education, TVET, adult education, sports, culture, and administration |
| LGF ARI | Revenue capacity, revenue composition, transfer dependence | LGU × year; 2009–2025; 2025 preliminary; income-class coverage changes |
| LGF SRE | Total expenditure and broad education-sector context | LGU × year; historical unit and schema changes; sectoral expenditure more usable from approximately 2009; broad education amounts may mix levels |
| PSA basic education | Kindergarten through senior high enrollment rates, schools, public teachers, elementary textbooks, survival rates | Primarily regional; indicator-specific years; rates are not enrollment counts |
| PSA learning and literacy | DepEd NAT Grade 6, Grade 10, and Grade 12 scores | Regional; selected assessment years; general literacy measures span ages beyond basic education and are excluded from the core analysis |
| PSA poverty | Poverty incidence, magnitude, and uncertainty | Dictionaries specify 2018, 2021, 2023; regions, provinces, HUCs, and other listed aggregates |
| Enrollment/population denominators | Per-learner or per-capita measures | Compatible counts must be verified or sourced; never inferred from enrollment rates alone |

The README mentions municipal Small Area Estimates, but a corresponding municipal schema has not been established from the inspected dictionaries. Municipal poverty comparisons remain disabled until supported by verified data.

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
| Identified basic education spending-to-collection ratio | SEF elementary plus secondary expenditure / annual SEF collections | Narrower DepEd proxy; excludes mixed categories that may still support basic education; undefined when collections are zero |
| SEF administrative share | SEF general administration expenditure / verified total SEF expenditure | Category definitions and non-overlapping totals required |
| Local revenue share | Locally sourced revenue / compatible income total | Denominator must follow the source accounting definition |
| Transfer dependence | National transfer revenue / compatible income total | Observe changes in transfer definitions |
| SEF collections per learner | SEF collections / compatible public-school learner count | Disabled without a matching geographic and temporal denominator |
| SEF collections per capita | SEF collections / compatible population count | Clearly labeled population-based alternative, not equivalent to per learner |
| Annual real expenditure change | Change in inflation-adjusted expenditure | Undefined percentage change where the previous value is zero |

Amounts spent above annual collections may involve previous balances or other receipts. A collection–expenditure difference must not be labeled confirmed idle funds. School counts must not be labeled classroom availability, and staff counts must not be labeled staffing adequacy without an appropriate denominator or standard. DepEd national school operating allocations and LGU SEF expenditure are separate funding streams and must not be combined without reconciliation.

## 8. Tab 1 — Evidence & Correlation Explorer

### User flow

1. Select an available geographic level, year, and comparison group.
2. Select two compatible indicators from a curated catalog.
3. Inspect the scatterplot, coverage summary, statistics, and source information.
4. Inspect individual observations and compare results under alternative filters.
5. Optionally run a predefined batch of relationship tests.
6. Export the displayed observations and analysis metadata.

### Required behavior

- Default to one year with one observation per geographic unit.
- Display indicator definitions, units, observation count, missingness, and exclusions.
- Identify axes as levels, shares, rates, or changes.
- Label any fitted visual trend separately from Spearman correlation.
- Return an explicit unavailable result for constant variables or insufficient information.
- Never describe a small p-value as proof of a claim or substantive importance.
- Flag comparisons sharing numerators or denominators because arithmetic can induce association.
- Keep exploratory filter changes distinct from a prespecified inferential analysis.

### Algorithms

**Spearman correlation:** Compute correlation between ranks of valid paired observations. Report rho, sample size, and the selected uncertainty method.

**Significance and uncertainty:** Prefer exact or seeded Monte Carlo permutation procedures for small independent cross-sections when exchangeability is defensible. Use an appropriate bootstrap for confidence intervals; disclose ties or unstable intervals. Geographic dependence and repeated observations can invalidate unrestricted resampling. If a defensible inference procedure is unavailable, display descriptive correlation without an inferential claim. Resampling does not propagate uncertainty in published survey estimates unless explicitly modeled.

**Multiple testing:** Apply Benjamini–Hochberg within a defined, logged batch. Report raw and adjusted p-values and the batch size. Assess dependence assumptions; use a suitable conservative alternative when required. Adjustment does not cover an unlimited sequence of interactive filter searches.

**Optional regression:** Fit a small, justified model. For longitudinal data, consider LGU and year effects with LGU-clustered uncertainty. Check sample size, multicollinearity, influential observations, and residual behavior. Do not estimate time-invariant LGU characteristics separately when absorbed by LGU effects. Suppress models that lack adequate identification or support.

## 9. Tab 2 — Fiscal Capacity & Spending Triage

### User flow

1. Select the year and a documented peer cohort.
2. View the capacity/spending matrix with need shown through color where available.
3. Inspect an LGU's peer position, anomaly flags, and history.
4. Compare the result under alternative cohort or threshold settings.
5. Export the displayed triage results and supporting values.

### Matrix

- X-axis: SEF collections per public-school learner, enabled only with a verified matching learner count. A verified population-based alternative may be offered with explicit labeling. If neither denominator is available, show a peer table and defer the matrix; do not substitute raw collections across differently sized LGUs.
- Y-axis: identified basic education spending-to-collection ratio. Total SEF spending-to-collection ratio may be offered separately and labeled as covering the entire SEF.
- Color: compatible poverty or educational need indicator; missing need remains visibly missing.
- Initial boundaries: peer medians, explicitly labeled relative reference values.
- No claim that a median is an official funding or execution standard.

| Relative position | Display interpretation |
|---|---|
| Lower collections per learner, higher ratio | Possible capacity constraint; review total funds and other school funding |
| Higher collections per learner, lower ratio | Review spending classification, timing, balances, and reporting |
| Lower collections per learner, lower ratio | Examine both capacity and spending records |
| Higher collections per learner, higher ratio | Review expenditure composition and available service indicators |

Collections are realized revenue, not a measurement of the underlying tax base. The axes share collections in opposite positions, which can generate a mechanical negative relationship. The narrower spending ratio also omits mixed categories, so a low value does not establish low overall SEF execution. The matrix is a classification aid, not evidence that capacity causes execution differences.

### Algorithms

**Peer benchmarking:** Define cohorts using LGU type and other justified characteristics. Show cohort membership and size. Keep the benchmark cohort separate from display-only filters; changing the cohort must explicitly recompute and relabel the benchmark. If the cohort is too small, suppress classification or offer a disclosed broader cohort.

**Modified Z-score:** For a selected indicator x within a cohort, calculate:

`MAD = median(abs(x - median(x)))`

`M_i = 0.6745 * (x_i - median(x)) / MAD`

Use `abs(M_i) > 3.5` as an initial potential-outlier rule, not an automatic finding of poor performance. Evaluate skew and peer suitability. A zero MAD makes this score unavailable; any alternative IQR/percentile method must have its own label and documented rule.

**Persistence:** Report flagged years out of valid comparable years, and whether flags are consecutive. Missing years do not count as normal observations. Display annual peer changes and structural breaks alongside the history.

**Sensitivity:** Recalculate classifications under documented alternative peers and thresholds. Show whether a flag is stable or depends strongly on one analytical choice.

**Optional inequality analysis:** Calculate Lorenz curves and Gini coefficients only for compatible nonnegative measures with positive aggregate resources. State whether each LGU receives equal weight or learner counts supply the weights. A per-learner distribution requires actual compatible enrollment counts. Inequality alone does not establish inequity.

## 10. Shared interface requirements

- Persistent context strip: geography, period, cohort, indicator definitions, and data version.
- Explicit loading, empty, insufficient-data, incompatible-selection, and calculation-error states.
- No silent substitution of geography, denominator, year, or algorithm.
- Explain flags in plain language and show the underlying numbers.
- Source citations appear on charts and exported results.
- Use labels or symbols in addition to color; tables support keyboard navigation and readable contrast.
- Exports include filters, method, thresholds, seed where relevant, sample size, and source version.
- Authorized maintainers can load a new source version through a documented offline refresh process; users see the as-of date and any changes in coverage.

## 11. Technical approach

Proposed stack: Python, Streamlit, Plotly, Pandas and/or DuckDB, SciPy, and Statsmodels. Pin compatible versions during implementation; do not assume the supplied requirements file is installable without verification.

Separate modules for ingestion, validation, indicators, statistics, and presentation. Both tabs must consume the same validated analytical tables and indicator definitions.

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
- [ ] Quadrants match displayed boundaries; display-only filtering does not silently alter peers.
- [ ] Zero collections do not produce infinite ratios or automatic poor-performance labels.
- [ ] The matrix is disabled when no matching learner or population denominator is available; the peer table remains usable.
- [ ] Total SEF and identified basic education ratios remain separate and correctly labeled in views and exports.
- [ ] Persistence counts only valid comparable years.
- [ ] Chart, table, drill-down, and export values agree.
- [ ] Both tabs can reproduce at least one valid end-to-end analysis; weak/null findings are acceptable.
- [ ] Source citations and all material analytical assumptions are visible.
- [ ] A clean documented environment can rebuild the tables and launch the application.
- [ ] A manual source refresh records its as-of date, coverage changes, validation outcome, and source version before publication.

## 13. Implementation sequence

1. Resolve data access scope and inspect actual file coverage.
2. Establish geographic crosswalks, units, accounting definitions, and available denominators.
3. Build and validate analytical tables and the indicator catalog.
4. Implement Tab 1 descriptive views and correlation, followed by valid inference and batch adjustment.
5. Implement Tab 2 peers, matrix, anomaly screening, and persistence.
6. Add sensitivity views, provenance, exports, and meaningful statistical/data tests.
7. Validate usability and performance with complete demonstration workflows.
8. Add regression or inequality analysis only if the data and remaining schedule support them.

## 14. Open questions and release gates

| Question | Release consequence |
|---|---|
| Are municipal poverty estimates actually supplied? | Municipal poverty comparisons remain disabled until verified |
| Are matching enrollment or population counts available? | Corresponding normalized capacity views remain disabled until verified |
| Can SEF elementary and secondary categories be treated as comparable across years and LGUs? | The identified basic education spending ratio remains disabled until validated |
| Do SEF/SRE amounts overlap or contain transfers? | Combined expenditure measures require reconciliation |
| Are fund balances and appropriations available? | Retain the collection-ratio label unless genuine utilization can be computed |
| Can fiscal records be aggregated to education geography without duplication? | Regional fiscal–education comparisons require a validated aggregation |
| Are cohorts and repeated observations sufficient for inference? | Suppress unsupported regression, uncertainty estimates, or classifications |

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
