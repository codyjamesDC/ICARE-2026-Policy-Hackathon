# Product Requirements Document

**Product:** Basic Education SEF Equity & Utilization DSS  
**Version:** 0.5 — revised MVP (replaces v0.4)  
**Date:** 6 December 2026  
**Context:** Philippine LGU Special Education Fund (SEF) and DepEd basic education planning  
**Goal:** Show whether local education resources are distributed equitably across municipalities, whether collected funds are used, and which municipalities should be prioritized for support

## 1. Product purpose

Build a transparent, reproducible decision support system (DSS) that helps national and local decision makers answer four questions about basic education resources at the city and municipal level:

1. **Equity:** Are SEF resources distributed fairly relative to the number of learners and their needs?
2. **Needs:** Do municipalities have enough resources for their learners?
3. **Utilization:** Are municipalities spending the SEF they collect?
4. **Priority:** Which municipalities should come first for equitable support, such as national equalization funding or technical assistance?

Learning outcomes (NAT) are shown as **descriptive context** where data exists. They are not used to claim that SEF spending causes learning results.

The DSS takes an **equitable** (needs-based) approach: places with greater need receive greater weight. An **equal** split (the same amount per municipality) is shown only as a comparison.

The education scope is public kindergarten to senior high school under DepEd. Higher education, TVET and adult education are excluded from basic education claims.

## 2. Problem statement

The SEF is funded by a 1% tax on the assessed value of real property, so it depends on local property values. Poorer municipalities tend to raise less SEF per learner. Preliminary analysis of 2021 data found that the poorest fifth of municipalities collected a median of ₱23 per person, against ₱86 in the least poor fifth (Spearman ρ = −0.47). The poorest fifth also spent a smaller share of what they collected (median 52% vs 67%).

Decision makers need to see where these gaps are, whether funds are being used, and which municipalities to prioritize. They also need every number, weight and assumption to be visible and defensible.

## 3. Users and decisions

| User | Primary need | Decision supported |
|---|---|---|
| National policy makers and bureaucrats (DBM, DepEd central office) | See the national distribution of SEF relative to need | Design and target national equalization or top-up funding |
| DepEd regional and division offices | Compare municipalities within their area | Prioritize technical assistance and monitoring |
| Mayors, governors and Local School Boards | Benchmark their LGU against similar LGUs | Review their own SEF collection and spending |

The SEF is each LGU's own revenue and is not reallocated between LGUs. The priority and allocation views therefore model **a hypothetical national support pool** distributed to municipalities. They do not model redistribution of existing SEF.

## 4. Research questions

- **RQ1, equity:** How is SEF per learner distributed across municipalities, and how does it vary with poverty?
- **RQ2, needs:** How do enrolment per school and SEF per learner compare across municipalities and peer groups?
- **RQ3, utilization:** What share of collected SEF do municipalities spend, how has this changed from 2009 to 2025, and which municipalities are persistently low?
- **RQ4, priority:** Under transparent, adjustable weights, which municipalities rank highest in need for support?
- **RQ5, outcomes (descriptive):** In regions with school-level NAT results, do municipalities with more SEF per learner show different NAT performance?

These are research questions, not predetermined conclusions. Associations do not establish causation, and flags do not establish inefficiency or wrongdoing. Always state "correlation, not causation."

## 5. Scope and priorities

### MVP, in build order

1. **Tab 1: Equity Explorer**
2. **Tab 2: Utilization Tracker**
3. **Tab 3: Needs-Based Priority & Allocation**
4. **Tab 4: Learning Outcomes Context** (descriptive; limited coverage)

Tabs 1 and 2 are built and validated before Tabs 3 and 4.

### Required across the MVP

- Reproducible data preparation, with every join made on official PSGC codes.
- Dataset coverage and provenance shown in the app.
- Geography (region, province, city/municipality), year and LGU-type filters.
- Peer groups by LGU type and income class.
- Source drill-down and CSV export of displayed results.
- Sensitivity checks for weights, peer definitions and thresholds.

### Optional extensions

- Panel or multiple regression for selected relationships.
- K-Means clustering as a robustness check of peer groups only.

### Deferred

- Land area and population density as need factors.
- Classroom or seat capacity (no public source identified).
- Causal estimates of SEF effects on learning outcomes.
- Accounts, live data ingestion and mandatory cloud hosting.

## 6. Data requirements

### 6.1 Sources

| Source | Location | Role | Coverage |
|---|---|---|---|
| BLGF LGU SEF panel | `data/LGF/SEF/` | SEF collections and expenditure by category | Every LGU, FY 2009–2025 |
| PSA city and municipal poverty estimates (SAE) | `data/External/2018 - 2021 SAE_with PSGC_noHUC.xlsx` | Municipal poverty incidence and reliability (CV) | 2000–2021 rounds; 2018 and 2021 are primary. Excludes HUCs, Pateros, Isabela City and Cotabato City |
| PSA provincial and HUC poverty | `data/PSA/Poverty/` | Poverty for HUCs and excluded cities; 2023 at province/HUC level | 2018, 2021, 2023 |
| PSA PSGC (3Q 2026) | `data/External/PSGC-3Q-2026-Publication-Datafile.xlsx` | Official codes, HUC status, income class, 2024 population | Current |
| PSA 2020 Census Table B | `data/External/Table_20B_…xlsx` | Population by city/municipality | 2000, 2010, 2015, 2020 |
| DepEd school enrolment | `data/External/Enrollment/` | Learners by school, grade and sector; school location | SY 2017-18 to 2025-26 |
| DepEd NAT Grade 6 (selected schools) | `data/External/National-Achievement-Test-…/` | School-level mean percentage scores | SY 2023-24; **Regions I, III, VIII, IX and CAR only** |
| DepEd ELLNA and CRLA (selected schools) | `data/External/` | Early-grade literacy and numeracy | Same 5 regions only |
| PSA regional learning and literacy | `data/PSA/Education/Regional_Learning_Literacy/` | Regional NAT over time | 17 regions, selected years 2013–2024 |
| BLGF ARI | `data/LGF/ARI/` | Income class (2009–2022) and revenue context | Every LGU |
| SEF → PSGC crosswalk | `data/External/sef_psgc_crosswalk.csv` | Links SEF names to PSGC codes | Built by `pipeline/build_sef_psgc_crosswalk.py`; name fixes reviewed |

All supplemental (external) sources must be cited in the README and on every chart that uses them, and the Organizing Committee must be notified (HACKATHON_GUIDE.md §4.1).

### 6.2 Geographic and temporal rules

- The analytical unit is **one city or municipality × year**, identified by its 10-digit PSGC code.
- Province governments are a separate unit and are never summed with their municipalities.
- **HUCs** get poverty values from the PSA HUC series, not the municipal SAE file. Provincial poverty excludes HUCs.
- Never assign a provincial or regional value to a municipality as if it were that municipality's own estimate.
- Use only the **public** sector for enrolment-based SEF measures, because the SEF funds public schools.
- **Year alignment:** fiscal year *t* is paired with school year *t*–(*t*+1). For example, FY 2023 is paired with SY 2023-24.
- **Poverty is never interpolated.** Municipal poverty exists for 2018 and 2021. Other years show poverty as unavailable or use the nearest round, labeled with its actual year.
- School IDs can change between school years (DepEd README). Year-to-year school tracking must report unmatched IDs.

### 6.3 Validation rules

- Preserve raw data. Transformations produce separate analytical tables.
- Every join reports matched, excluded and unmatched counts. No join may increase row counts unexpectedly.
- Name-based matching is allowed only through the reviewed crosswalk and fix tables.
- Distinguish true zero, missing, suppressed and non-reporting values. Zero recorded spending must be checked before it is treated as non-use.
- Use the SEF `Total Expenditures` column, or sum only the category columns, never both.
- Flag poverty estimates with CV above 20% as unreliable. They are excluded from inferential statistics by default.
- Record structural breaks, including the 2022 transfer change, the 2022 Maguindanao split, the 2013 creation of Davao Occidental, and the 2020–2021 pandemic years.

## 7. Indicator definitions

| Indicator | Definition | Notes |
|---|---|---|
| **Public learners** | Sum of public-school enrolment, Kinder–G12, in the municipality | DepEd enrolment, matching school year |
| **SEF collections per learner** | SEF RPT collections ÷ public learners | Main equity measure |
| **SEF collections per capita** | SEF collections ÷ population | Labeled alternative; Census 2020 or PSGC 2024 population |
| **SEF utilization rate** | Total SEF expenditure ÷ SEF collections, same year | Measures spending relative to collections. **Not** obligations ÷ appropriations, which the data cannot provide. Values above 100% indicate use of prior balances. Undefined when collections are zero |
| **3-year pooled utilization rate** | Sum of spending ÷ sum of collections over 3 years | Smooths multi-year saving, for example for construction |
| **Basic education utilization rate** | (Elementary + Secondary expenditure) ÷ SEF collections | Narrower; shown separately and labeled |
| **Enrolment per school** | Public learners ÷ number of public schools in the municipality | Capacity-pressure indicator; not a measure of classroom adequacy |
| **Poverty incidence** | PSA SAE population poverty incidence (%) with CV | Municipal (2018, 2021); HUC from PSA HUC series |
| **NAT Grade 6 overall MPS** | Test-taker-weighted mean of school overall MPS within a municipality | Pilot regions only; SY 2023-24 |

Wording rules: a gap between collections and spending is never called "idle funds" or "waste". It is called "unspent within the year" and explained alongside possible reasons: prior balances, multi-year projects, reporting timing.

## 8. Tab 1 — Equity Explorer

**Question:** Is SEF distributed fairly relative to learners and need?

- Scatterplot of **poverty incidence vs SEF per learner**, one dot per municipality, filtered by year, region and LGU type.
- **Spearman's ρ** as the headline, with a bootstrap confidence interval, sample size, and the number excluded for unreliable poverty estimates. Pearson r may be shown beside it, labeled.
- **Poverty quintile table:** median SEF per learner and utilization rate for each fifth.
- **Lorenz curve and Gini coefficient** of SEF per learner, nationally and by region or income class, with the weighting stated: by learner or by municipality.
- Click-through to a municipality's underlying numbers.
- Label: "Correlation, not causation. SEF depends on local property values."

## 9. Tab 2 — Utilization Tracker

**Question:** Are municipalities spending the SEF they collect?

- National and regional **trend of the utilization rate, 2009–2025**, median and spread.
- **Distribution bands:** below 50%, 50–85%, 85–100%, above 100%.
- **Capacity vs utilization quadrant:** x = SEF per learner; y = utilization rate; boundaries = peer medians; colour = poverty.

  | Position | Display interpretation |
  |---|---|
  | Low SEF per learner, high utilization | **Fiscally constrained:** uses what it has; candidate for national support |
  | High SEF per learner, low utilization | **Absorptive gap:** candidate for technical assistance and spending review |
  | Low SEF per learner, low utilization | Review both capacity and spending records |
  | High SEF per learner, high utilization | Review spending composition |

- **Low-utilization flag:** modified z-score within peers (same LGU type and income class).
  `MAD = median(|x − median(x)|)`, `M_i = 0.6745 (x_i − median(x)) / MAD`; flag when `M_i < −3.5`. If MAD = 0, the score is unavailable.
- **Persistence:** years flagged out of valid years, and whether they are consecutive.
- **Spending composition:** shares for elementary, secondary, administration, sports and other categories.
- Framed only as **"priority for technical assistance"**, never as wrongdoing.

## 10. Tab 3 — Needs-Based Priority & Allocation

**Question:** Which municipalities should be prioritized, and how would an equitable allocation differ from an equal one?

**Need score.** Min-max normalize each indicator to 0–1 within the selected year, then:

`Score_i = w1 · Poverty_i + w2 · LowSEFCapacity_i + w3 · EnrolmentPerSchool_i`

- `LowSEFCapacity` = 1 − normalized SEF per learner.
- Weights are user-adjustable sliders that sum to 1. Defaults are published and justified.
- An optional learning-deficit term is available **only** in pilot regions with NAT, and is labeled as such.

**Allocation of a hypothetical national support pool (₱, user input).** The tab compares three rules side by side:

| Rule | Share for municipality *i* |
|---|---|
| Equal (comparison) | Pool ÷ number of municipalities |
| Per learner | Pool × Learners_i ÷ Σ Learners |
| **Equitable (recommended)** | Pool × (Score_i × Learners_i) ÷ Σ (Score × Learners) |

- Show a **priority ranking**, a before/after table, and a chart of who gains or loses relative to the equal and per-learner splits.
- **Sensitivity:** show how the top-ranked list changes under alternative weights.
- Optional: a utilization condition. Show the effect of requiring a minimum utilization rate (for example 85%) before a municipality receives top-up funding, labeled as a policy option.

## 11. Tab 4 — Learning Outcomes Context (descriptive)

**Question:** In regions with data, do municipalities with more resources show different learning results?

- **Pilot-region panel:** NAT Grade 6 SY 2023-24 school results aggregated to about 263 municipalities in Regions I, III, VIII, IX and CAR, plotted against SEF per learner and poverty.
- **Regional panel:** regional NAT trends over time from the PSA regional dataset, for all 17 regions.
- Permanent banner: "Covers 5 selected regions only; not nationally representative. NAT samples about 21% of Grade 6 pupils per school. Descriptive, not causal."

## 12. Statistical methods

- **Spearman correlation** with bootstrap CIs (seeded). If assumptions fail or n is too small, show descriptive results without inference.
- **Benjamini–Hochberg** adjustment within predefined batches of tests; report raw and adjusted p-values.
- **Regression (optional):** panel fixed effects (municipality and year) only where at least 3 consistent years exist; otherwise cross-section or regional OLS labeled descriptive.
- **Inequality:** Gini and Lorenz curves only for non-negative measures, with the weighting stated.
- Reproducibility: fixed seeds, logged configuration, and versioned inputs.

## 13. Shared interface requirements
Separate modules for ingestion, validation, indicators, statistics, geography, and presentation. All three views must consume the same validated analytical tables and indicator definitions.

- Persistent context strip: geography, year, peer group, indicator definitions and data version.
- Explicit states for loading, empty, insufficient data, incompatible selection and errors.
- No silent substitution of geography, denominator, year or method.
- Plain-language explanations of every flag, with the underlying numbers shown.
- Citations on charts and exports; colour is never the only signal.

## 14. Technical approach

Python, Streamlit, Plotly, Pandas/DuckDB, SciPy, Statsmodels and scikit-learn. Separate modules for ingestion (`pipeline/`), validation, indicators, statistics and presentation. All tabs use the same validated analytical tables. Pin package versions once the environment is set up.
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

## 15. Acceptance criteria

- [ ] Every analytical table is keyed by PSGC code and has no duplicate unit-year keys.
- [ ] Join reports show matched, excluded and unmatched counts for SEF, poverty, population and enrolment.
- [ ] SEF per learner uses public enrolment for the matching school year.
- [ ] Utilization rate is undefined, not infinite, when collections are zero; zero spending is distinguished from non-reporting.
- [ ] Total and basic-education utilization rates are separate and labeled.
- [ ] Unreliable poverty estimates (CV > 20%) are flagged and excluded from inference by default.
- [ ] Spearman and bootstrap results are reproducible with the same seed.
- [ ] Modified z-scores handle normal, extreme and zero-MAD cases.
- [ ] Allocation shares sum exactly to the pool under all three rules.
- [ ] Changing weights recomputes scores and rankings and shows the sensitivity view.
- [ ] Tab 4 never presents pilot-region results as national.
- [ ] Chart, table and export values agree, and citations are visible.
- [ ] A clean environment can rebuild the tables and launch the app from documented steps.

## 16. Open questions and release gates

| Question | Status / consequence |
|---|---|
| Are municipal poverty estimates supplied? | **Resolved: yes**, for 2018 and 2021 (PSA SAE, linked by PSGC). 2023 is province/HUC only. |
| Are matching enrolment counts available? | **Resolved: yes**, DepEd school enrolment SY 2017-18 to 2025-26. Enrolment → PSGC linking is in progress (about 93% automatic). |
| Is municipal NAT available nationwide? | **No.** School-level NAT covers 5 regions, SY 2023-24 only. Tab 4 stays descriptive and limited to those regions. |
| Which SEF categories count as basic education? | Elementary and secondary only by default; other categories shown separately. |
| Does zero spending mean non-use or non-reporting? | To verify before flags use these rows. |
| Are fund balances or appropriations available? | No. Use the "SEF utilization rate (spending ÷ collections)" label. |
| Has the Organizing Committee been notified of the external sources? | Pending. |

## 17. Changes from v0.4

- Reframed around **equity, needs, utilization and priority**, following the team's decisions on 6 December 2026.
- **Added** Tab 3 (needs-based priority and allocation) and Tab 4 (learning outcomes context). These were deferred in v0.4.
- **Added** DepEd enrolment (per-learner denominator), PSA municipal SAE, PSGC, Census Table B and DepEd NAT/ELLNA/CRLA as supplemental sources.
- **Adopted** "SEF utilization rate (spending ÷ collections)" as the utilization measure, with its limits stated.
- **Moved** Gini and Lorenz into Tab 1.
- **Deferred** land area, classroom capacity and causal outcome claims.

## 18. References

- `../README.md`, `../ETHICAL_USE.md`, `../HACKATHON_GUIDE.md`
- `../docs/DATA_DICTIONARY_SEF.md`, `../docs/DATA_DICTIONARY_ARI.md`, `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- DepEd enrolment and assessment READMEs in `../data/External/`
- [PSA Small Area Estimates of Poverty](https://psa.gov.ph/statistics/poverty-sae)
- [PSA Philippine Standard Geographic Code](https://psa.gov.ph/classification/psgc)
- [PSA 2020 Census of Population and Housing](https://psa.gov.ph/statistics/population-and-housing/stat-tables)
- [SciPy: Spearman correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
- [Statsmodels: multiple-testing correction](https://www.statsmodels.org/stable/generated/statsmodels.stats.multitest.multipletests.html)
- [NIST: detection of outliers](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
