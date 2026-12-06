# Product Requirements Document

**Product:** DepEd Basic Education SEF Fairness Dashboard
**Version:** 0.10: map-based, two-level fairness assessment on the 2024 data snapshot (NAT removed)
**Date:** 6 December 2026
**Context:** Philippine LGU Special Education Fund (SEF) and DepEd basic education planning
**Goal:** Let planners and citizens see, on a map of the Philippines, whether education resources match education need. They can zoom from regions to cities and municipalities, and every fairness result shows its criteria, weights, sources and dates.

## 1. Product purpose

Build one filterable, reproducible decision-support dashboard built around a **zoomable Philippine map**. It helps planners and citizens answer four questions about DepEd basic education resources:

1. **Fairness:** Are SEF resources distributed in line with education need? Need is defined by learners per school and poverty everywhere, and also by population functional literacy at regional level.
2. **Spending:** What SEF collections and expenditures did each LGU report, and how does reported spending compare with collections?
3. **Patterns:** Which places differ from comparable places or persist across years, and so warrant a closer look?
4. **Context:** What enrolment, poverty and literacy information exists at the selected level and period?

**Demonstration year.** The prototype is demonstrated on a single **2024 data snapshot** of real published data. Each source uses its year closest to 2024:
- FY 2024 SEF;
- SY 2024–25 enrolment;
- 2024 functional literacy;
- FY 2024 DepEd GAA;
- 2023 poverty, the latest round, labeled as 2023.

It is not simulated data. The pipeline is year-parameterized, so other years can be rebuilt later.

The dashboard has **two geographic levels**. Their figures are never pooled or ranked together.

- **Regional level (zoomed out), all 18 regions,** including the Negros Island Region (NIR), created in 2024. It shows:
  - **2024 functional literacy** (PSA FLEMMS, population aged 10–64), the regional learning-outcome measure;
  - 2023 official regional poverty;
  - SY 2024–25 public learners per school;
  - FY 2024 city+municipal SEF per learner (labeled); and
  - FY 2024 region-tagged DepEd GAA appropriations per learner, kept separate from SEF.
- **Municipal level (zoomed in), all cities and municipalities.** Uses FY 2024 SEF, SY 2024–25 public enrolment and 2023 municipal poverty.
  - No learning-outcome measure exists at municipal level, so it is never shown.
  - Regional literacy is never copied onto municipalities.

The fairness assessment uses these criteria:

| Criterion | Regional level | Municipal level |
|---|---|---|
| Learners per school (need) | ✅ | ✅ |
| Poverty incidence (need) | ✅ | ✅ |
| Functional literacy (need: lower literacy = more need) | ✅ | not available |
| SEF per public learner (resource) | ✅ | ✅ |

**NAT is not used.** It covers only five regions at municipal level, and its regional rounds come from incompatible test versions.

The method is transparent and rank-based (section 10). Weights are published and adjustable. No black-box model is used and no value is predicted or imputed. The output describes relative need and resources and flags places for review. **It is not a funding entitlement or an automatic allocation.**

The education scope is public Kindergarten to Grade 12 under DepEd. Higher education, TVET and adult education are excluded from basic education claims.

## 2. Problem statement

The SEF is funded by a 1% tax on the assessed value of real property, so collections depend largely on local property values. Poorer municipalities therefore tend to raise less SEF for each learner they serve.

Prototype result on the 2024 snapshot: FY 2024 SEF collections, SY 2024–25 public learners, PSA 2023 municipal poverty, 1,523 non-HUC cities and municipalities.
- The least-poor fifth of municipalities has a median of **₱580** in SEF collections per public learner. The poorest fifth has **₱125**.
- The learner-weighted concentration index of SEF per learner, ranked by poverty, is **+0.45**, which means SEF is concentrated in less-poor places.
- **433** places are "high need, low SEF".
- Lifting every place below its needs-weighted benchmark would take about **₱0.96 billion** (hypothetical).
- These figures must be reproduced by the validated pipeline before release (section 14).

Users need to see where need and resources are mismatched, how reported SEF spending compares with collections, and where national support or technical review should look first. Every number, filter, weight, denominator and assumption must be visible and defensible.

## 3. Users and decisions

| User | Primary need | Decision supported |
|---|---|---|
| National policy makers, DBM and DepEd central office | See where education need and SEF resources are mismatched | Prioritize places for national support or equalization review |
| DepEd regional and division offices | Compare municipalities within their area | Prioritize technical assistance and monitoring |
| Mayors, governors and Local School Boards | Benchmark their LGU against similar LGUs | Review their own SEF collection, spending and priorities |
| Citizens and civil society | Find their LGU's SEF record and its source | Ask informed questions through official channels |

The SEF is each LGU's own revenue; the national government does not allocate it. "Fair" here means **whether local SEF capacity lines up with education need**. The policy lever the dashboard informs is **national support**: DepEd funds or an equalization mechanism directed to places with high need and low SEF. The needs-weighted benchmark (section 10.4) is a **hypothetical** reference and creates no entitlement.

## 4. Research questions

- **RQ1, fairness (system):** How unequally is SEF per learner distributed, and is it concentrated in poorer or less-poor places?
- **RQ2, fairness (place):** Which cities and municipalities have high education need but low SEF per learner relative to other places?
- **RQ3, spending pattern:** How does reported expenditure compare with same-year SEF collections, and how has that ratio changed?
- **RQ4, regional learning context:** Across all 18 regions in 2024, how do functional literacy, poverty, learners per school, SEF per learner and DepEd GAA appropriations per learner relate, and which regions combine low literacy with low resources?
- **RQ5, follow-up:** Which unusual or persistent values remain after comparison with a documented peer group?

Associations do not establish causation, and flags do not establish inefficiency or wrongdoing. Show this beside every claimed relationship.

## 5. Scope and priorities

### MVP experience

- One self-hosted browser dashboard built around a **zoomable Philippine map**:
  - **Zoomed out:** regions shaded by a selected regional indicator.
  - **Zoomed in:** cities and municipalities shaded by a selected municipal indicator or fairness result.
- **Search and filters work without the map**, so every LGU is reachable even if its shape is missing.
- Shared filters, a fairness panel, reported funding, peer patterns and an action queue.
- **Generate PDF report** is optional. There are no tabs.

### Required across the MVP

- Reproducible data preparation with reviewed geographic crosswalks and PSGC matches.
- Dataset coverage and provenance shown in the app.
- A selected place opens a profile with dated funding and education measures, peer comparison, evidence coverage, action prompts, and source/calculation details.
- The first profile charts are a peer comparison dot plot and a criteria breakdown (each criterion's percentile). Municipality fiscal trend and SEF spending breakdown follow once the corresponding values are validated.
- Geography (region, province, city/municipality) and LGU-type filters. The year is fixed to the 2024 snapshot in the prototype.
- Fairness computation per section 10, with published default weights, weight sliders and a sensitivity view.
- Peer groups by LGU type and income class.
- Source drill-down and CSV export of displayed results.
- The optional PDF uses the same validated results and filters as the screen and includes sources, methods, weights and data gaps.

### Optional extensions

- Indicator heatmap (places × indicators) that reuses the peer table.
- Education access indicators: share of barangays with a public elementary school, share of small (<100 learner) schools, and SHS-offering schools per 1,000 Grade 10 learners. These are shown as access conditions, not learning measures.
- Literacy by sex (male/female functional literacy, 2024) at regional level.
- A year selector to rebuild the same views for other years (e.g. FY 2021 / SY 2021–22 / poverty 2021).
- Panel regression for selected relationships.

### Deferred

- Land area and population density as need factors.
- Classroom or seat capacity (no public source identified).
- Causal estimates of SEF effects on learning outcomes.
- **Automatic** funding decisions, binding allocation formulas and optimization.
- **NAT and other school assessments** (NAT, ELLNA, CRLA). Removed in v0.10: municipal coverage is limited to five regions and regional rounds are not comparable. They may be revisited if nationwide school-level results are released.
- Learning-outcome estimates for municipalities (none are published; never imputed from regional literacy).
- Accounts, live data ingestion and public cloud hosting.

## 6. Data requirements

### 6.1 Sources

| Source | Location | Role | Coverage |
|---|---|---|---|
| BLGF LGU SEF panel | `data/LGF/SEF/` | SEF collections and expenditure by category | Every LGU, FY 2009–2025 |
| PSA city and municipal poverty (SAE), 2023 release | `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` | Municipal poverty incidence, CV, SE and 90% CI for **2018, 2021 and 2023** in one sheet | 1,612 areas. Excludes HUCs; Kalayaan not estimated; Maguindanao grouped |
| PSA city and municipal poverty (SAE), earlier rounds | `data/External/2018 - 2021 SAE_with PSGC_noHUC.xlsx` | 2000–2018 historical rounds | Excludes HUCs, Pateros, Isabela City and Cotabato City |
| PSA regional, provincial and HUC poverty | `data/PSA/Poverty/` | HUC poverty, official regional poverty | 2018, 2021, 2023; the 2023 regional series includes NIR |
| PSA PSGC (3Q 2026) | `data/External/PSGC-3Q-2026-Publication-Datafile.xlsx` | Official codes, HUC status, income class, 2024 population, barangay list | Current |
| PSA 2020 Census Table B | `data/External/Table_20B_…xlsx` | Population by city/municipality | 2000, 2010, 2015, 2020 |
| DepEd school enrolment | `data/External/Enrollment/` | Learners by school, grade and sector; school location | SY 2017-18 to 2025-26 |
| PSA regional learning and literacy (FLEMMS) | `data/PSA/Education/Regional_Learning_Literacy/` | **2024 functional literacy** (`func_lit_pct_total`, by sex) and basic literacy, population aged 10–64 | 18 regions incl. NIR, plus `PHL` (exclude from comparisons). Also 2013 and 2019. The NAT columns in this file are not used |
| BetterGov DepEd agency-region GAA panel | `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv` | Region-tagged DepEd appropriations | FY 2020–2026; filter DepEd OSEC (`department_code == "07"`, `agency_code == "001"`); keep Central/Nationwide separate. **FY 2024 has no NIR tag**: NIR appropriations sit under Regions VI and VII |
| BLGF ARI | `data/LGF/ARI/` | Income class (2009–2022), revenue context | Every LGU |
| SEF → PSGC crosswalk | `data/External/sef_psgc_crosswalk.csv` | Links SEF names to PSGC codes | Built by `pipeline/build_sef_psgc_crosswalk.py` |
| Administrative boundaries | To obtain, e.g. OCHA HDX COD-AB Philippines (open licence, PSGC-coded) | Map shapes for regions and cities/municipalities | Validate version and PSGC match before enabling |
| Official approved budgets, obligations, disbursements and balances | Not supplied | Future verified budget utilization | Disabled |

All outside sources (SAE, PSGC, Census, boundaries) must have provenance, permitted-use records and citations wherever they appear, including the PDF. The Organizing Committee must be notified of team-supplied sources with links (HACKATHON_GUIDE §4.1).

### 6.2 Geographic and temporal rules

- The municipal unit is **one city or municipality × year**, identified by its 10-digit PSGC code. The regional unit is **one region × period**.
- Province governments are a separate fiscal unit and are never summed with their municipalities. Regional SEF per learner sums **city and municipal** SEF only, labeled as such. Province-government SEF is shown separately.
- **HUCs** get poverty from the PSA HUC series, not the municipal SAE file.
- Never assign a provincial or regional value to a municipality as its own estimate. **Never copy regional literacy onto a municipality.**
- Use only the **public** sector for enrolment-based SEF measures.
- **2024 snapshot alignment:** FY 2024 SEF and GAA + SY 2024–25 enrolment + 2024 functional literacy + **2023** poverty (latest round; never interpolated or projected to 2024). Show every period on screen.
- **Negros Island Region (NIR):** created in 2024 from Negros Occidental, Negros Oriental (from Regions VI and VII) and Siquijor (from Region VII). Enrolment, literacy, PSGC and 2023 regional poverty use NIR; FY 2024 GAA does not.
  - **For GAA per learner**, compare Regions VI, VII and NIR as one combined group, or show NIR's GAA as "not separately appropriated". Never split VI/VII appropriations by assumption.
  - City+municipal SEF is assigned to regions using current PSGC, so NIR gets its own SEF total.
- **Literacy is regional only.** FLEMMS functional literacy measures the population aged 10–64, not current pupils. Label it "population functional literacy (2024)", never school performance.
- **Poverty is never interpolated.** Show the actual survey year. Flag CV > 20% as unreliable. Such places are included in the fairness score only with a visible reliability flag, and the sensitivity view shows results excluding them.
- School IDs can change between school years. Year-to-year school tracking must report unmatched IDs.
- On the map, a region shape selects the regional analysis. It never implies a sum of province-government budgets.

### 6.3 Validation rules

- Preserve raw data; transformations produce separate analytical tables.
- Every join reports matched, excluded and unmatched counts. No join may increase row counts unexpectedly.
- Name-based matching only through the reviewed crosswalk and fix tables.
- Distinguish true zero, missing, suppressed and non-reporting values.
- Use the SEF `Total Expenditures` column or sum only the category columns, never both.
- Record structural breaks: 2022 transfer change, 2022 Maguindanao split, 2013 creation of Davao Occidental, 2020–2021 pandemic years, 2024 creation of NIR.

## 7. Indicator definitions

| Indicator | Definition | Notes |
|---|---|---|
| **Public learners** | Sum of public-school enrolment, Kinder–G12 | DepEd enrolment, matching school year |
| **Learners per school** | Public learners ÷ public schools | Fairness criterion. Higher = larger average school, read as school-size pressure. Not classroom adequacy |
| **Poverty incidence** | PSA poverty incidence (%) with CV | Fairness criterion. Municipal: 2023 SAE; HUC and regional: PSA official 2023 series |
| **Functional literacy rate** | PSA FLEMMS 2024 share of the population aged 10–64 who are functionally literate | Regional fairness criterion (lower = more need). 18 regions. Population outcome, not school performance |
| **SEF collections per learner** | SEF RPT collections ÷ public learners | Fairness resource measure |
| **Region-tagged DepEd GAA appropriation per learner** | DepEd OSEC region-tagged appropriation ÷ regional public learners | Regional context; never summed with SEF |
| **SEF spending-to-collection ratio** | Total reported SEF expenditure ÷ reported SEF collections, same year | Not budget utilization; undefined at zero collections |
| **3-year pooled spending-to-collection ratio** | Sum of expenditure ÷ sum of collections, three comparable years | Descriptive |
| **Identifiable basic education spending-to-collection ratio** | Elementary + secondary expenditure ÷ SEF collections | Shown separately |
| **Need index** | Weighted mean of need percentiles (section 10.2) | Derived; weights shown |
| **Resource percentile** | Percentile of SEF per learner within the comparison set | Derived |
| **Fairness gap** | Need index − resource percentile | Derived; positive = fewer resources than need rank implies |
| **Needs-weighted benchmark and fair-share ratio** | Section 10.4 | Hypothetical reference, not entitlement |
| **Concentration index** | Section 10.1 | System-level fairness summary |

Accounting rule: the SEF data contain annual collections and expenditure, not approved budgets, obligations, disbursements or balances. Spending-to-collection ratios cannot establish budget utilization, idle funds or an absorptive gap. Show numerator, denominator, year and limitation everywhere. Spending-to-collection is **not** part of the fairness score; it is a separate lens.

## 8. Dashboard layout and interaction

The browser dashboard is a single page with collapsible sections sharing one filter state. Selecting a place through the map, search or the peer table opens the same **place profile**.

### 8.1 Map and place finder

- **Zoomed out:** 18 regions, shaded by a chosen regional indicator (e.g. functional literacy 2024, SEF per learner, need index). The legend states indicator, unit and period.
- **Zoomed in** (or after selecting a region): cities and municipalities shaded by a chosen municipal indicator or fairness result. Places without a value use a distinct "not available" hatch, never the low end of the colour scale.
- The two levels use **separate colour scales**. Each legend names its level and period, e.g. "Regional functional literacy, 2024" or "Municipal SEF per learner, FY 2024".
- Clicking a shape selects the same place as search. Search and filters remain fully usable without the map. If boundary validation fails, the dashboard ships with search only.

### 8.2 Selected-place profile

- Lead with the place name, level (region or city/municipality), exact fiscal, school, literacy and poverty years, and data version.
- Show funding, public enrolment, learners per school, poverty, the fairness result (8.3), peer reference and action prompts together. Regional profiles add 2024 functional literacy (total and by sex) and GAA per learner. Municipal profiles show the region's literacy only as labeled context ("Region X, 2024"), never as the municipality's value.
- Charts, in priority order:
  1. a peer comparison dot plot, with funding per learner and (regional) literacy as **separate labeled measures**, each compared only with peers at the same level;
  2. a criteria breakdown bar showing each criterion's percentile and weight;
  3. below the summary, a municipal SEF collections/expenditure fiscal-year trend and an SEF spending-category bar.
- Fiscal trends use fiscal years only. Literacy is a single 2024 value in the main view.
- Every chart exposes exact values, units, periods, source and missingness, plus a table or text equivalent. Selecting a mark opens the same source and calculation details as the profile table.

### 8.3 Fairness panel

- Shows the place's criteria values and percentiles, need index, resource percentile, fairness gap, quadrant, fair-share ratio and benchmark top-up, each with period and source.
- **Weight sliders** for the need criteria. Defaults are equal weights and are published. Changing weights updates the map, table and ranks, and the sensitivity view shows how stable the result is.
- For regions: the need result with and without literacy, so users see how much the learning outcome changes a region's relative need.
- A system summary: Lorenz curve and Gini of SEF per learner, concentration curve and index by poverty, and a poverty-quintile table.

### 8.4 Reported funding

- SEF collections, total expenditure, identifiable elementary and secondary expenditure, and other categories, with source version and units.
- Regional level: FY 2024 region-tagged DepEd GAA appropriations, labeled as appropriations and kept separate from SEF; Central/Nationwide disclosed; NIR handled per section 6.2.
- Spending-to-collection ratios with numerator, denominator and caveat. Every figure opens a source-record and calculation view.

### 8.5 Peers and patterns

- A sortable comparison table within the selected level, with exact values, cohort membership and size, median, period and coverage.
- Modified z-score flags within peer cohorts (section 10.7), as review prompts only.

### 8.6 Action queue

Define thresholds, cohorts and gates in a versioned rule sheet **before** examining results. Each fired rule shows its inputs, dates, coverage, weights and suggested follow-up. A rule produces a review task; users decide whether and how to act.

| Condition | Follow-up action |
|---|---|
| High need and low SEF per learner (need index ≥ 0.5, resource percentile < 0.5, fairness gap above a prespecified threshold) | Priority for national support or equalization review; verify records |
| Fair-share ratio well below 1 under default and alternative weights (robust result) | Flag as robustly under-resourced relative to need |
| Region with low functional literacy and low SEF and/or GAA per learner | Regional review of learning needs and national support; no causal inference |
| Region with low functional literacy despite relatively high resources per learner | Review how resources reach schools and other barriers; do not infer misuse |
| Unusual spending-to-collection ratio against a fiscal peer group | Request approved budget, obligations, disbursements and balances; do not infer idle funds |
| Unreliable poverty (CV > 20%), zero or missing SEF that may be non-reporting, or invalid geography/year/denominator | Data-verification prompt; suppress dependent flags |

All prompts state the snapshot periods (FY 2024 / SY 2024–25 / literacy 2024 / poverty 2023).

## 9. Optional PDF report

- A **Generate PDF report** action downloads a dated snapshot for the selected place: funding summary, fairness criteria and result with the weights used, peer comparison, action prompts and data gaps.
- Include indicator definitions, sources and versions, fiscal/school/poverty years, method and weight settings, coverage, and suppressed-rule reasons.
- Render from the same validated result object as the screen. Do not recalculate in the renderer.

## 10. Fairness and analytical methods

All methods are rank- or ratio-based, deterministic and fully published. Compute municipal results within **one comparison set**: all non-HUC cities and municipalities with valid FY 2024 SEF, SY 2024–25 public learners and 2023 poverty. HUCs are a separate peer set using HUC poverty. Regional results are computed within the 18 regions only.

### 10.1 System-level fairness

- **Concentration index (CI)** of SEF per learner, with places ranked from poorest to least poor and weighted by public learners:
  `CI = 2 · cov_w(y, R) / μ_w`, where `R` is the learner-weighted fractional poverty rank.
  - CI < 0 means SEF is concentrated in poorer places (pro-poor).
  - CI > 0 means it is concentrated in less-poor places.
  - Report a bootstrap 95% interval with a fixed seed.
- **Gini and Lorenz curve** of SEF per learner, with the weighting stated.
- **Poverty-quintile table**: median SEF per learner and fair-share ratio by quintile.

### 10.2 Need index (place level)

For each need criterion `k`, compute the percentile rank `p_ik ∈ (0, 1]` within the comparison set, oriented so that higher means more need:
- Poverty incidence: higher = more need.
- Learners per school: higher = more need (school-size pressure).
- Functional literacy (regional level only): **lower** = more need, so rank the negative of literacy.

`Need_i = Σ_k w_k · p_ik / Σ_k w_k`.

- Default weights are equal. Municipal: poverty ½, learners per school ½. Regional: poverty ⅓, learners per school ⅓, functional literacy ⅓.
- Users can change weights with sliders.
- Percentiles are used instead of min–max scaling so that outliers (e.g. a few very large schools) cannot dominate.

### 10.3 Resource position and fairness gap

- `Res_i` = percentile rank of SEF collections per public learner within the same comparison set.
- `Gap_i = Need_i − Res_i`, ranging from −1 to 1. A positive gap means the place has fewer resources than its need rank implies.
- Quadrants at 0.5:
  - High need, low SEF (priority)
  - High need, high SEF
  - Low need, low SEF
  - Low need, high SEF

### 10.4 Needs-weighted benchmark (hypothetical)

- `Target_i = M · (1 + Need_i) / mean(1 + Need)`, where `M` is the median SEF per learner in the comparison set. The neediest place's benchmark is about double the least-needy place's.
- Fair-share ratio `FSR_i = SEF per learner_i / Target_i`. Below 1 means below the needs-weighted benchmark.
- Benchmark top-up = `Σ learners_i · max(0, Target_i − SEF per learner_i)`. This is the hypothetical cost of lifting every place below its benchmark up to it.
- The median is used instead of the national mean because a few high-value cities would otherwise make nearly every municipality look under-resourced.
- The benchmark and top-up are labeled **hypothetical reference values, not entitlements**.

### 10.5 Regional level

- Uses the same need index, gap, quadrant and benchmark across the 18 regions, with literacy as the third need criterion.
- The resource measure is city+municipal SEF per learner. GAA per learner is shown beside it as a separate resource view, never summed with SEF.
- The NIR GAA rule from section 6.2 applies.
- With n = 18, results are descriptive charts and tables, not significance claims.
- Regional and municipal results are never placed in one ranked list.

### 10.6 Gates

- **Poverty:** CV > 20% is flagged.
- **Peer cohort:** at or above a minimum size.
- **Denominators:** learners > 0 and SEF collections reported. Zero SEF is checked for non-reporting before scoring (e.g. Hadji Muhtamad, Basilan, shows ₱0 in FY 2024).
- Places failing a gate show the reason and are excluded from the affected computation only.

### 10.7 Supporting methods

- **Sensitivity:** recompute ranks under alternative weights (e.g. poverty-heavy, school-size-heavy), with and without CV > 20% places, and with the alternative benchmark (pooled mean). Report Spearman rank stability and flag places that stay "high need, low SEF" under all settings.
- **Modified z-score:** `M_i = 0.6745 (x_i − median) / MAD` within peer cohorts for spending patterns. Suppress when MAD = 0 or the cohort is too small.
- **Correlation:** Spearman's rho with n, missingness and exclusions. Descriptive; Benjamini–Hochberg only for predefined batches.

## 11. Shared interface requirements

- Persistent context strip: level (region / municipality), selected place, LGU type, fiscal, school and poverty years, weight setting, peer group and data version.
- Explicit states for loading, empty, insufficient data, not available and errors.
- No silent substitution of geography, denominator, year, method or weights.
- Plain-language explanations of every result and flag, with the underlying numbers shown.
- Citations on charts, tables, exports and the PDF. Colour is never the only signal.
- Keyboard-accessible search, filters, sliders and report generation. The map is navigation, not the only route.

## 12. Technical approach

- **Backend (Python):** ingestion, validation, geographic matching, indicators, the fairness module (section 10), peer rules and action results, using Pandas and/or DuckDB and SciPy. No machine-learning models. **All calculations happen in Python**, including fairness recomputation when weights change.
- **API:** a **FastAPI** JSON API exposes versioned, read-only place profiles, map layer values, fairness results for a given weight setting, peer rows, coverage states, action results and source details. Responses use typed contracts and always carry level, period, weights and data version, so views cannot mix regional and municipal rows.
- **Frontend:** **React + TypeScript with Vite** for the single-page interface. **Plotly.js** for the choropleth map (boundary GeoJSON simplified for web display and joined on PSGC), peer dot plot, criteria breakdown, fiscal trend and category charts. The browser only displays values returned by the API.
- **Hosting:** build the frontend into static files and serve them and the API from **one FastAPI process** for self-hosted use. The default address is local to the host; private-network access is an explicit operator choice. No public hosting or accounts are required.
- **PDF:** WeasyPrint renders an HTML/CSS template in Python and returns it through a FastAPI download endpoint. A simpler Python renderer is an acceptable fallback. Dashboard, API, exports and PDF consume the same versioned result object.

## 13. Acceptance criteria

- [ ] A user can zoom from the 18-region map to cities and municipalities and inspect funding, fairness, peers and the action queue on one page without tabs. Search works without the map.
- [ ] Selecting a place through the map, search or peer table opens the same profile, with exact FY/SY/literacy/poverty years, funding, education context, fairness result, peer benchmark, action prompts and source details.
- [ ] The peer dot plot and criteria breakdown agree with the profile's exact values and missing-data states. Fiscal trend and category charts use fiscal measures only; no combined-unit axis appears.
- [ ] Every indicator has a source, unit, geography, period, denominator, definition and data version. Joins report matched, excluded, ambiguous and unmatched counts.
- [ ] SEF totals reconcile without double counting; no unexplained duplicate LGU-year keys.
- [ ] Municipal fairness uses FY 2024 SEF, SY 2024–25 public learners and 2023 poverty. Regional fairness uses the same plus 2024 functional literacy for all 18 regions. Periods are shown, and poverty is labeled 2023.
- [ ] The fairness method, default weights and formulas in section 10 are displayed in the app and PDF. Changing weights updates all views consistently.
- [ ] No NAT or other school-assessment result appears. Regional literacy is never shown as a municipality's own value and is always labeled as population literacy.
- [ ] NIR is handled per section 6.2 in every regional view; no GAA amount is split between VI, VII and NIR by assumption.
- [ ] The app and PDF describe the prototype as a 2024 snapshot of real published data, not simulated data.
- [ ] Missing values are visually distinct from low values on the map and in tables.
- [ ] The fair-share benchmark and top-up are labeled hypothetical and never called an entitlement or allocation.
- [ ] Spending-to-collection ratios are undefined at zero collections, distinguish zero from non-reporting, and are never called budget utilization or idle funds.
- [ ] Sensitivity results (rank stability under alternative weights and exclusions) are available for every fairness ranking.
- [ ] Province-government and component-government records are never displayed as one government total.
- [ ] If a PDF is generated, it matches the dashboard's values, weights, flags, limitations and citations.
- [ ] A clean environment can rebuild validated data, build the React frontend, start one self-hosted FastAPI server for the built frontend and JSON API (host-local by default), and generate an optional PDF from documented commands.

## 14. Open questions and release gates

| Question | Status / consequence |
|---|---|
| Are municipal poverty estimates supplied? | **Yes.** The 2023 SAE workbook has 2018, 2021 and 2023 with CV, SE and CI; all 1,612 codes map to PSGC. HUCs come from the PSA HUC series. |
| Are matching enrolment counts available? | Yes, nine school years. The enrolment → PSGC crosswalk (reviewed fix table) is still to build; the prototype auto-links 1,557 places. |
| Default fairness weights? | **Confirmed (6 Dec 2026): equal weights** (municipal ½ poverty, ½ learners per school; regional ⅓ each incl. literacy). Sliders allow change. |
| Direction of learners per school? | **Confirmed: higher = more need** (school-size pressure). Small-school share stays an optional access indicator. |
| Do FY 2024 GAA, SY 2024–25 enrolment and 2024 literacy align by region? | Mostly. GAA FY 2024 lacks NIR (section 6.2 rule). Validate the GAA subset, units and scope; keep Central/Nationwide separate. |
| Is municipal SEF assigned to NIR correctly? | Use current PSGC region codes for Negros Occidental, Negros Oriental and Siquijor LGUs. |
| Is a permitted boundary asset matched to PSGC? | Obtain (e.g. OCHA HDX COD-AB). Search-only release if not validated. |
| Can the ₱580 vs ₱125 per-learner quintile medians (2024 snapshot) be reproduced? | Prototype result from a scratch script. Must be reproduced by the validated pipeline before being cited. |
| Does zero spending mean non-use or non-reporting? | To verify before flags use these rows. |
| Are official budget execution records available? | No. Verified budget utilization remains disabled. |

## 15. Changes from v0.8 through v0.10

- Made the **zoomable map the main navigation** (regions → cities/municipalities), with search as the accessible fallback.
- **Regional level now covers all 17 regions** (SY 2021–22 NAT), adding regional poverty, learners per school and city+municipal SEF per learner beside DepEd GAA.
- **Municipal level now covers all cities and municipalities** for fiscal and fairness results; NAT is a layer only where computable (five regions, gate passed).
- Restored a **transparent fairness assessment** on four criteria (learners per school, poverty, NAT where computable, SEF per learner): percentile need index, fairness gap and quadrants, needs-weighted benchmark, and concentration index, with published adjustable weights and sensitivity. It remains decision support, not automatic allocation.
- Added the **2023 municipal SAE** (2018/2021/2023 in one workbook); municipal analysis pairs FY 2023 / SY 2023–24 / poverty 2023.
- Added the NAT comparability rule (no cross-round trends) based on the regional rank-stability check.
- Replaced the unreproduced ₱26/₱86 figure (originally ₱23/₱86 per person) with the prototype per-learner figures ₱547 vs ₱120, pending pipeline reproduction.
- Added poverty and learners per school to the action rules.
- (Teammate, v0.9) Defined a selected-place profile with prioritized peer and coverage charts, followed by municipal fiscal charts.
- (Teammate, v0.9) Replaced the Streamlit plan with a self-hosted React/TypeScript frontend and Python/FastAPI API served from one local process.
- v0.9.1: merged the two v0.9 edits after a stash conflict was committed with conflict markers (commit 75c0bcf).
- **v0.10:**
  - **Removed NAT** and other school assessments (NAT, ELLNA, CRLA) entirely.
  - The learning outcome is now **2024 regional functional literacy** (PSA FLEMMS), used as a regional need criterion only.
  - **Demonstrated on a 2024 snapshot:** FY 2024 SEF and GAA, SY 2024–25 enrolment, literacy 2024, poverty 2023.
  - Regional level is now **18 regions incl. NIR**, with an NIR rule for GAA.
  - Municipal fairness uses 2 need criteria (poverty, learners per school) plus SEF.
  - Updated prototype figures (₱580 vs ₱125; CI +0.45; 433 high-need/low-SEF; ₱0.96B hypothetical top-up).

## 16. References

- `../README.md`, `../ETHICAL_USE.md`, `../HACKATHON_GUIDE.md`
- `../docs/DATA_DICTIONARY_SEF.md`, `../docs/DATA_DICTIONARY_ARI.md`, `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- DepEd enrolment and assessment READMEs in `../data/External/`
- [BetterGov regional GAA agency panel dictionary](../data/BetterGov/Open_Budget_Data/DATA_DICTIONARY_Open_Budget_Data.md)
- [PSA: Functional Literacy, Education and Mass Media Survey (FLEMMS)](https://psa.gov.ph/statistics/flemms)
- [PSA: 2023 City and Municipal Level Poverty Estimates](https://psa.gov.ph/content/881-cities-and-municipalities-recorded-poverty-incidence-20-percent-or-lower-2023)
- [PSA Small Area Estimates of Poverty](https://psa.gov.ph/statistics/poverty-sae)
- [PSA Philippine Standard Geographic Code](https://psa.gov.ph/classification/psgc)
- [PSA 2020 Census of Population and Housing](https://psa.gov.ph/statistics/population-and-housing/stat-tables)
- [OCHA HDX: Philippines subnational administrative boundaries](https://data.humdata.org/dataset/cod-ab-phl)
- O'Donnell, van Doorslaer, Wagstaff & Lindelow (2008), *Analyzing Health Equity Using Household Survey Data*, World Bank, ch. 8 (concentration index).
- [SciPy: Spearman correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
- [NIST: detection of outliers](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
- [DBM: obligation rate and budget utilization](https://www.dbm.gov.ph/wp-content/uploads/Our%20Budget/Our%20Budget/2016/2016%20People%27s%20Budget%20PART%202%20OLD.pdf#page=77)
- [WeasyPrint PDF API](https://doc.courtbouillon.org/weasyprint/stable/api_reference.html)
- [FastAPI: first steps](https://fastapi.tiangolo.com/tutorial/first-steps/)
- [FastAPI: serving a built frontend](https://fastapi.tiangolo.com/tutorial/frontend/)
- [FastAPI: file responses](https://fastapi.tiangolo.com/advanced/custom-response/)
- [Vite guide](https://vite.dev/guide/)
- [Plotly.js React integration](https://plotly.com/javascript/react/)
