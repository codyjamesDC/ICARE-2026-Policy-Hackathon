# Product Requirements Document

<<<<<<< Updated upstream
**Product:** DepEd Basic Education SEF Fairness Dashboard
**Version:** 0.9: map-based, two-level fairness assessment
**Date:** 6 December 2026
**Context:** Philippine LGU Special Education Fund (SEF) and DepEd basic education planning
**Goal:** Let planners and citizens see, on a map of the Philippines, whether education resources match education need. They can zoom from regions to cities and municipalities, and every fairness result shows its criteria, weights, sources and dates.
=======
**Product:** DepEd Basic Education SEF Transparency Dashboard
**Version:** 0.9 — self-hosted web application and place profiles
**Date:** 6 December 2026  
**Context:** Philippine LGU Special Education Fund (SEF) and DepEd basic education planning  
**Goal:** Let citizens and planners choose evidence-backed follow-up actions from separately dated municipal and regional basic education profiles, and optionally download a sourced PDF report
>>>>>>> Stashed changes

## 1. Product purpose

Build one filterable, reproducible decision-support dashboard built around a **zoomable Philippine map**. It helps planners and citizens answer four questions about DepEd basic education resources:

1. **Fairness:** Are SEF resources distributed in line with education need? Need is defined by learners per school, poverty and learning performance.
2. **Spending:** What SEF collections and expenditures did each LGU report, and how does reported spending compare with collections?
3. **Patterns:** Which places differ from comparable places or persist across years, and so warrant a closer look?
4. **Context:** What enrolment, poverty and NAT information exists at the selected level and period?

The dashboard has **two geographic levels**. Their figures are never pooled or ranked together.

- **Regional level (zoomed out), all 17 regions.** Published regional Grade 6 NAT for SY 2021–22, together with:
  - regional poverty,
  - regional public enrolment per school,
  - regional SEF per learner (cities and municipalities summed, labeled), and
  - FY 2021 region-tagged DepEd GAA appropriations per learner, kept separate from SEF.

  This is a historical snapshot, not a current verdict.
- **Municipal level (zoomed in), all cities and municipalities.** Uses FY 2023 SEF, SY 2023–24 public enrolment and **2023** municipal poverty.
  - **NAT layer:** municipal Grade 6 NAT from SY 2023–24 appears only where it can be computed. These are the matched selected-school municipalities in CAR and Regions I, III, VIII and IX that have at least 30 public test-takers (about 230–250 municipalities).
  - Every other municipality shows "municipal NAT not available" and is scored on the criteria that exist for it.

The fairness assessment uses **four criteria**:
1. learners per school,
2. poverty incidence,
3. NAT performance, only where computable, and
4. SEF per public learner.

The method is transparent and rank-based (section 10). Weights are published and adjustable. No black-box model is used and no value is predicted or imputed. The output describes relative need and resources and flags places for review. **It is not a funding entitlement or an automatic allocation.**

The education scope is public Kindergarten to Grade 12 under DepEd. Higher education, TVET and adult education are excluded from basic education claims.

## 2. Problem statement

The SEF is funded by a 1% tax on the assessed value of real property, so collections depend largely on local property values. Poorer municipalities therefore tend to raise less SEF for each learner they serve.

Prototype result: FY 2023 SEF collections, SY 2023–24 public learners, PSA 2023 municipal poverty, 1,522 non-HUC cities and municipalities.
- The least-poor fifth of municipalities has a median of **₱547** in SEF collections per public learner. The poorest fifth has **₱120**.
- The learner-weighted concentration index of SEF per learner, ranked by poverty, is **+0.45**, which means SEF is concentrated in less-poor places.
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
- **RQ3, learning:** Where municipal NAT is computable, how does adding learning performance change a place's relative need?
- **RQ4, spending pattern:** How does reported expenditure compare with same-year SEF collections, and how has that ratio changed?
- **RQ5, regional context:** Across all 17 regions in SY 2021–22, how do regional NAT, poverty, learners per school, SEF per learner and DepEd GAA appropriations per learner relate?
- **RQ6, follow-up:** Which unusual or persistent values remain after comparison with a documented peer group?

Associations do not establish causation, and flags do not establish inefficiency or wrongdoing. Show this beside every claimed relationship.

## 5. Scope and priorities

### MVP experience

<<<<<<< Updated upstream
- One dashboard built around a **zoomable Philippine map**:
  - **Zoomed out:** regions shaded by a selected regional indicator.
  - **Zoomed in:** cities and municipalities shaded by a selected municipal indicator or fairness result.
- **Search and filters work without the map**, so every LGU is reachable even if its shape is missing.
- Shared filters, a fairness panel, reported funding, peer patterns and an action queue.
- **Generate PDF report** is optional. There are no tabs.
=======
One self-hosted browser dashboard has a **Municipality / Region decision-track selector**, shared filters, place profiles, a small optional locator map, peer patterns, and an action queue. **Generate PDF report** is an optional user action; the dashboard works without generating a report or loading the map. There are no tabs. The main Grade 6 decision view uses the five-region municipality track and the 12-other-region historical regional track defined above. Municipal SEF records elsewhere remain searchable as fiscal records, with a clear "municipal NAT unavailable" state and no learning-based action flag. The application runs locally or on a chosen private network; public website hosting is not required.
>>>>>>> Stashed changes

### Required across the MVP

- Reproducible data preparation with reviewed geographic crosswalks and PSGC matches.
- Dataset coverage and provenance shown in the app.
- A selected place opens a profile with dated funding and education measures, peer comparison, evidence coverage, action prompts, and source/calculation details.
- The first profile charts are a peer comparison dot plot and an assessment-coverage bar. Municipality fiscal trend and SEF spending breakdown follow once the corresponding values are validated.
- Geography (region, province, city/municipality), year and LGU-type filters.
- Fairness computation per section 10, with published default weights, weight sliders and a sensitivity view.
- Peer groups by LGU type and income class.
- Source drill-down and CSV export of displayed results.
- The optional PDF uses the same validated results and filters as the screen and includes sources, methods, weights and data gaps.

### Optional extensions

- Indicator heatmap (places × indicators) that reuses the peer table.
- Education access indicators: share of barangays with a public elementary school, share of small (<100 learner) schools, and SHS-offering schools per 1,000 Grade 10 learners. These are shown as access conditions, not learning measures.
- NAT + ELLNA cross-check in the five NAT regions. The two agree at Spearman 0.86 at municipal level, which supports the reliability of municipal NAT.
- Panel regression for selected relationships.

### Deferred

- Land area and population density as need factors.
- Classroom or seat capacity (no public source identified).
- Causal estimates of SEF effects on learning outcomes.
<<<<<<< Updated upstream
- **Automatic** funding decisions, binding allocation formulas and optimization.
- NAT forecasting, imputed municipal NAT, and NAT trends across incompatible test rounds.
- Accounts, live data ingestion and mandatory cloud hosting.
=======
- Composite need scores, funding allocation formulas, eligibility floors, and automatic funding decisions.
- NAT forecasting, synthetic missing-year outcomes, and mixed-year national learning rankings.
- Accounts, live data ingestion and public cloud hosting.
>>>>>>> Stashed changes

## 6. Data requirements

### 6.1 Sources

| Source | Location | Role | Coverage |
|---|---|---|---|
| BLGF LGU SEF panel | `data/LGF/SEF/` | SEF collections and expenditure by category | Every LGU, FY 2009–2025 |
| PSA city and municipal poverty (SAE), 2023 release | `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` | Municipal poverty incidence, CV, SE and 90% CI for **2018, 2021 and 2023** in one sheet | 1,612 areas. Excludes HUCs; Kalayaan not estimated; Maguindanao grouped |
| PSA city and municipal poverty (SAE), earlier rounds | `data/External/2018 - 2021 SAE_with PSGC_noHUC.xlsx` | 2000–2018 historical rounds | Excludes HUCs, Pateros, Isabela City and Cotabato City |
| PSA regional, provincial and HUC poverty | `data/PSA/Poverty/` | HUC poverty, official regional poverty | 2018, 2021, 2023 |
| PSA PSGC (3Q 2026) | `data/External/PSGC-3Q-2026-Publication-Datafile.xlsx` | Official codes, HUC status, income class, 2024 population, barangay list | Current |
| PSA 2020 Census Table B | `data/External/Table_20B_…xlsx` | Population by city/municipality | 2000, 2010, 2015, 2020 |
| DepEd school enrolment | `data/External/Enrollment/` | Learners by school, grade and sector; school location | SY 2017-18 to 2025-26 |
| DepEd NAT Grade 6 (selected schools) | `data/External/National-Achievement-Test-…/` | School-level MPS | SY 2023-24; CAR, I, III, VIII and IX only; selection covers whole municipalities |
| DepEd ELLNA and CRLA (selected schools) | `data/External/` | Early-grade literacy and numeracy | Same five regions; validate per file |
| PSA regional learning and literacy | `data/PSA/Education/Regional_Learning_Literacy/` | Published regional NAT Grade 6, 10 and 12 | Grade 6 waves SY 2016–17, 2017–18 and 2021–22; exclude the `PHL` row |
| BetterGov DepEd agency-region GAA panel | `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv` | Region-tagged DepEd appropriations | FY 2020–2026; filter DepEd OSEC (`department_code == "07"`, `agency_code == "001"`); keep Central/Nationwide separate |
| BLGF ARI | `data/LGF/ARI/` | Income class (2009–2022), revenue context | Every LGU |
| SEF → PSGC crosswalk | `data/External/sef_psgc_crosswalk.csv` | Links SEF names to PSGC codes | Built by `pipeline/build_sef_psgc_crosswalk.py` |
| Administrative boundaries | To obtain, e.g. OCHA HDX COD-AB Philippines (open licence, PSGC-coded) | Map shapes for regions and cities/municipalities | Validate version and PSGC match before enabling |
| Official approved budgets, obligations, disbursements and balances | Not supplied | Future verified budget utilization | Disabled |

All outside sources (SAE, PSGC, Census, boundaries) must have provenance, permitted-use records and citations wherever they appear, including the PDF. The Organizing Committee must be notified of team-supplied sources with links (HACKATHON_GUIDE §4.1).

### 6.2 Geographic and temporal rules

- The municipal unit is **one city or municipality × year**, identified by its 10-digit PSGC code. The regional unit is **one region × period**.
- Province governments are a separate fiscal unit and are never summed with their municipalities. Regional SEF per learner sums **city and municipal** SEF only, labeled as such. Province-government SEF is shown separately.
- **HUCs** get poverty from the PSA HUC series, not the municipal SAE file.
- Never assign a provincial or regional value to a municipality as its own estimate. **Never copy regional NAT onto a municipality.**
- Use only the **public** sector for enrolment-based SEF measures.
- **Year alignment:** FY *t* is paired with SY *t*–(*t*+1) and with poverty round *t* where one exists.
  - Municipal level: FY 2023 SEF + SY 2023–24 enrolment and NAT + 2023 poverty.
  - Regional level: FY 2021 GAA and SEF + SY 2021–22 enrolment and NAT + 2021 official regional poverty.
  - Show all periods on screen.
- **NAT comparability:** regional NAT rounds before and after SY 2021–22 are different test versions. Regional rankings correlate 0.74 between 2016–17 and 2017–18 but only about 0.2 with 2021–22. Therefore:
  - Never draw NAT trend lines across rounds.
  - Never compare levels across rounds.
  - Never forecast or impute NAT.
  - Each round is compared only within itself (gap from that round's national value, or rank).
- **Municipal NAT is used only where computable:** matched selected schools, at least 30 public test-takers, and the coverage gate in section 10.6. About 55% of municipalities in the five regions have no NAT and show "not available", never blank or zero.
- **Poverty is never interpolated.** Show the actual survey year. Flag CV > 20% as unreliable. Such places are included in the fairness score only with a visible reliability flag, and the sensitivity view shows results excluding them.
- School IDs can change between school years. Year-to-year school tracking must report unmatched IDs.
- On the map, a region shape selects the regional analysis. It never implies a sum of province-government budgets.

### 6.3 Validation rules

- Preserve raw data; transformations produce separate analytical tables.
- Every join reports matched, excluded and unmatched counts. No join may increase row counts unexpectedly.
- Name-based matching only through the reviewed crosswalk and fix tables.
- Distinguish true zero, missing, suppressed and non-reporting values.
- Use the SEF `Total Expenditures` column or sum only the category columns, never both.
- Record structural breaks: 2022 transfer change, 2022 Maguindanao split, 2013 creation of Davao Occidental, 2020–2021 pandemic years, NAT test change around SY 2021–22.

## 7. Indicator definitions

| Indicator | Definition | Notes |
|---|---|---|
| **Public learners** | Sum of public-school enrolment, Kinder–G12 | DepEd enrolment, matching school year |
| **Learners per school** | Public learners ÷ public schools | Fairness criterion. Higher = larger average school, read as school-size pressure. Not classroom adequacy |
| **Poverty incidence** | PSA SAE poverty incidence (%) with CV | Fairness criterion. Municipal 2023 (also 2018, 2021); HUC and regional from PSA official series |
| **Observed tested-school NAT Grade 6 MPS** | Test-taker-weighted mean of matched selected-school overall MPS | Fairness criterion where computable. Five regions, SY 2023–24. Used **relative to the regional median** |
| **Published regional NAT Grade 6 MPS** | PSA regional Grade 6 result, SY 2021–22 | Regional fairness criterion, all 17 regions |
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

<<<<<<< Updated upstream
The dashboard is a single page with collapsible sections sharing one filter state.
=======
The browser dashboard is a single page. Its sections share one filter state; they can be collapsed for readability but are not tabs. Selecting a place through search, table, or the optional map opens the same place profile. The decision-track selector changes the available indicators and peer group without treating a regional value as an LGU observation.
>>>>>>> Stashed changes

### 8.1 Map and place finder

<<<<<<< Updated upstream
- **Zoomed out:** 17 regions, shaded by a chosen regional indicator (e.g. NAT SY 2021–22 gap from national, SEF per learner, need index). The legend states indicator, unit and period.
- **Zoomed in** (or after selecting a region): cities and municipalities shaded by a chosen municipal indicator or fairness result. Places without a value use a distinct "not available" hatch, never the low end of the colour scale. The NAT layer is available only in the five regions.
- The two levels use **separate colour scales and labels**: "Regional NAT G6, SY 2021–22" vs "Municipal NAT G6, SY 2023–24 (selected schools)".
- Clicking a shape selects the same place as search. Search and filters remain fully usable without the map. If boundary validation fails, the dashboard ships with search only.

### 8.2 Fairness panel
=======
- Choose the **Region** or **Municipality** decision track. Search for a region, city, municipality, or province government as appropriate; province-government records and municipalities outside the five NAT regions open fiscal-only profiles. Display government type where applicable, fiscal year, school year or NAT wave, indicator, and peer group.
- A small optional Philippine map helps users find an area. Clicking a validated shape selects the same LGU as search. Search and filters remain usable without the map.
- Enable the map only after obtaining a permitted boundary asset and validating geographic and temporal matches. A region shape can select the validated regional analysis; it does not imply a sum of province-government budgets. Never imply province-government totals include component governments.

### 8.2 Selected-place profile

- Lead with the place name, track, exact fiscal and school years, data version, and whether the regional evidence is historical.
- Show funding, public enrollment, supported Grade 6 NAT result, assessment coverage, peer reference, and evidence-gated follow-up actions together. Municipal NAT is labeled **observed tested schools**; a municipality outside the five covered regions has a fiscal-only profile and an explicit NAT-unavailable state.
- Put a peer comparison dot plot and, for municipalities, an eligible-versus-matched Grade 6 school coverage bar beside the action queue. The dot plot shows funding per learner and NAT as **separate labeled measures**, each compared only with peers from the same track; it does not place unlike units on one axis or combine the tracks.
- Add a municipal SEF collections/expenditure trend line and SEF expenditure-category bar below the decision summary when validated. Fiscal trends use fiscal years only; the single SY 2023–24 NAT observation is not drawn as a matching outcome trend. The historical regional profile shows its FY 2021/SY 2021–22 snapshot without implying a current NAT trend.
- Every chart exposes exact values, units, periods, source, missingness, and a text or table equivalent. Selecting a mark opens the same source and calculation details as the profile table.

### 8.3 Reported funding
>>>>>>> Stashed changes

- Shows the place's four criteria values and percentiles, need index, resource percentile, fairness gap, quadrant, fair-share ratio and benchmark top-up, each with period and source.
- **Weight sliders** for the need criteria. Defaults are equal weights and are published. Changing weights updates the map, table and ranks, and the sensitivity view shows how stable the result is.
- For NAT municipalities: the base result (without NAT) and the NAT-adjusted result side by side, with the rank change, e.g. "need rank 112 → 64 when learning results are included".
- A system summary: Lorenz curve and Gini of SEF per learner, concentration curve and index by poverty, and a poverty-quintile table.

<<<<<<< Updated upstream
### 8.3 Reported funding
=======
### 8.4 Peers and patterns
>>>>>>> Stashed changes

- SEF collections, total expenditure, identifiable elementary and secondary expenditure, and other categories, with source version and units.
- Regional level: FY 2021 region-tagged DepEd GAA appropriations, labeled as appropriations and kept separate from SEF; Central/Nationwide disclosed.
- Spending-to-collection ratios with numerator, denominator and caveat. Every figure opens a source-record and calculation view.

<<<<<<< Updated upstream
### 8.4 Peers and patterns
=======
### 8.5 Education context
>>>>>>> Stashed changes

- A sortable comparison table within the selected level, with exact values, cohort membership and size, median, period and coverage.
- Modified z-score flags within peer cohorts (section 10.7), as review prompts only.

<<<<<<< Updated upstream
### 8.5 Action queue
=======
### 8.6 Evidence-gated action queue
>>>>>>> Stashed changes

Define thresholds, cohorts and gates in a versioned rule sheet **before** examining results. Each fired rule shows its inputs, dates, coverage, weights and suggested follow-up. A rule produces a review task; users decide whether and how to act.

| Condition | Follow-up action |
|---|---|
| High need and low SEF per learner (need index ≥ 0.5, resource percentile < 0.5, fairness gap above a prespecified threshold) | Priority for national support or equalization review; verify records |
| Fair-share ratio well below 1 under default and alternative weights (robust result) | Flag as robustly under-resourced relative to need |
| NAT-adjusted need much higher than base need (low NAT relative to region) | Review learning needs and how resources reach schools; no causal inference |
| Low NAT despite relatively high SEF per learner | Review resource delivery and other learning barriers; do not infer misuse |
| Unusual spending-to-collection ratio against a fiscal peer group | Request approved budget, obligations, disbursements and balances; do not infer idle funds |
| Unreliable poverty (CV > 20%), inadequate NAT coverage, or invalid geography/year/denominator | Data-verification prompt; suppress dependent flags |

Regional-level prompts are labeled **historical (SY 2021–22)** and request current evidence.

## 9. Optional PDF report

- A **Generate PDF report** action downloads a dated snapshot for the selected place: funding summary, fairness criteria and result with the weights used, peer comparison, action prompts and data gaps.
- Include indicator definitions, sources and versions, fiscal/school/poverty years, method and weight settings, coverage, and suppressed-rule reasons.
- Render from the same validated result object as the screen. Do not recalculate in the renderer.

## 10. Fairness and analytical methods

<<<<<<< Updated upstream
All methods are rank- or ratio-based, deterministic and fully published. Compute municipal results within **one comparison set**: all non-HUC cities and municipalities with valid FY 2023 SEF, SY 2023–24 public learners and 2023 poverty. HUCs are a separate peer set using HUC poverty. Regional results are computed within the 17 regions only.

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
- NAT relative to the regional median: **lower** = more need, so use `1 − percentile`. Only where computable.

`Need_i = Σ_k w_k · p_ik / Σ_k w_k`.

- Default weights are equal: base = poverty ½, learners per school ½. NAT-adjusted = ⅓ each.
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

### 10.5 NAT-adjusted variant (only where computable)

- Applies only to municipalities that pass the NAT gate.
- Computed and ranked **only within that set**. Base and NAT-adjusted results are never mixed in one ranked list.
- Never redistribute the NAT weight to other criteria for municipalities without NAT.
- Display each municipality's rank shift between base and NAT-adjusted results.
- In the prototype (232 municipalities), base and NAT-adjusted need ranks correlate at Spearman 0.78. The median shift is 30 places, and 64 municipalities move more than 50 places.

### 10.6 Gates

- **NAT:** at least 30 public test-takers, and matched tested Grade 6 schools ÷ eligible public Grade 6 schools ≥ 50% (confirmed 6 Dec 2026).
- **Poverty:** CV > 20% is flagged.
- **Peer cohort:** at or above a minimum size.
- **Denominators:** learners > 0 and SEF collections reported.
- Places failing a gate show the reason and are excluded from the affected computation only.

### 10.7 Supporting methods

- **Sensitivity:** recompute ranks under alternative weights (e.g. poverty-heavy, school-size-heavy), with and without CV > 20% places, and with the alternative benchmark (pooled mean). Report Spearman rank stability and flag places that stay "high need, low SEF" under all settings.
- **Modified z-score:** `M_i = 0.6745 (x_i − median) / MAD` within peer cohorts for spending patterns. Suppress when MAD = 0 or the cohort is too small.
- **Correlation:** Spearman's rho with n, missingness and exclusions. Descriptive; Benjamini–Hochberg only for predefined batches.
- **Regional level:** the same need index, gap and quadrant across 17 regions, using official regional poverty, regional learners per school and SY 2021–22 NAT gap from national. With n = 17, results are descriptive charts and tables, not significance claims.
=======
- **Peer benchmarking:** Define municipal cohorts by LGU type and other justified attributes; compare the 12 regional-track regions only with regional peers. Publish membership, usable size, and minimum-size rules before enabling flags. Recompute and relabel a benchmark whenever its cohort changes.
- **Decision rules:** Apply the prespecified action table in section 8.6 only after geography, period, denominator, assessment-coverage, and peer-size gates pass. Store the rule version, underlying values, suppression reason, and recommended follow-up in the analytical result. No rule estimates the causal effect of funding on NAT.
- **Modified Z-score:** For a suitable peer indicator, calculate `MAD = median(|x − median(x)|)` and `M_i = 0.6745 (x_i − median(x)) / MAD`. Treat an extreme score as a review flag, not a performance verdict. Suppress the score when MAD is zero, the cohort is too small, or the distribution is unsuitable.
- **Persistence and sensitivity:** Count flagged years among valid comparable years only. Show whether peer or threshold changes alter the finding.
- **Correlation:** Spearman's rho is descriptive unless valid uncertainty assumptions support inference. Report paired sample size, missingness, and exclusions. Do not present a small p-value as proof of importance or causation. Apply Benjamini–Hochberg only to a predefined logged batch when appropriate.
- **Inequality:** Gini and Lorenz views require compatible nonnegative measures and an explicit choice of LGU or learner weighting. Inequality alone does not prove inequity.
- Reproducibility requires versioned inputs, logged filter and method settings, and fixed seeds where resampling is used. Regression and clustering are outside the MVP unless separately justified.
>>>>>>> Stashed changes

## 11. Shared interface requirements

- Persistent context strip: level (region / municipality), selected place, LGU type, fiscal, school and poverty years, weight setting, peer group and data version.
- Explicit states for loading, empty, insufficient data, not available and errors.
- No silent substitution of geography, denominator, year, method or weights.
- Plain-language explanations of every result and flag, with the underlying numbers shown.
- Citations on charts, tables, exports and the PDF. Colour is never the only signal.
- Keyboard-accessible search, filters, sliders and report generation. The map is navigation, not the only route.

## 12. Technical approach

<<<<<<< Updated upstream
- **Stack:** Python with Streamlit, Plotly (choropleth for the map), Pandas and/or DuckDB for analytical tables, and SciPy for statistics. No machine-learning models.
- **Map:** boundary GeoJSON simplified for web display and joined on PSGC.
- **PDF:** WeasyPrint from an HTML template, or a simpler Python renderer.
- **Code structure:** keep ingestion, validation, geographic matching, indicators, fairness computation, presentation and PDF rendering separate. Dashboard and PDF consume the same versioned result object. Cache by source version and full filter/weight configuration.

## 13. Acceptance criteria

- [ ] A user can zoom from the 17-region map to cities and municipalities and inspect funding, fairness, peers and the action queue on one page without tabs. Search works without the map.
- [ ] Every indicator has a source, unit, geography, period, denominator, definition and data version. Joins report matched, excluded, ambiguous and unmatched counts.
- [ ] SEF totals reconcile without double counting; no unexplained duplicate LGU-year keys.
- [ ] Municipal fairness uses FY 2023 SEF, SY 2023–24 public learners and 2023 poverty. Regional fairness uses SY 2021–22 NAT, FY 2021 funding and 2021 poverty for all 17 regions. Periods are shown.
- [ ] The fairness method, default weights and formulas in section 10 are displayed in the app and PDF. Changing weights updates all views consistently.
- [ ] NAT enters the fairness computation only for municipalities passing the NAT gate. Others show "not available". No regional NAT is copied to municipalities, no NAT is predicted, and base and NAT-adjusted results never share one ranked list.
- [ ] No NAT trend line or cross-round level comparison appears.
- [ ] Missing values are visually distinct from low values on the map and in tables.
- [ ] The fair-share benchmark and top-up are labeled hypothetical and never called an entitlement or allocation.
- [ ] Spending-to-collection ratios are undefined at zero collections, distinguish zero from non-reporting, and are never called budget utilization or idle funds.
- [ ] Sensitivity results (rank stability under alternative weights and exclusions) are available for every fairness ranking.
- [ ] Province-government and component-government records are never displayed as one government total.
- [ ] If a PDF is generated, it matches the dashboard's values, weights, flags, limitations and citations.
- [ ] A clean environment can rebuild validated data, launch the dashboard and generate a PDF from documented commands.
=======
Use **Python** for ingestion, validation, geographic matching, indicators, peer rules, and decision results, with Pandas and/or DuckDB for analytical tables and SciPy where a supported statistical method needs it. Expose versioned, read-only place profiles, peer rows, coverage states, action results, and source details through a **FastAPI** JSON API. The Python service owns calculations; the browser displays returned values and must not recompute accounting or decision rules.

Use **React + TypeScript with Vite** for the single-page browser interface. Use a JavaScript chart library such as Plotly.js for the peer dot plot, coverage bar, fiscal trend, and category breakdown. Build the frontend into static files and serve those files and the API from one FastAPI process for normal self-hosted use. The default documented address is local to the host; access on a private network is an explicit operator configuration. No public website, cloud deployment, account system, or external data service is required for normal use. Development may run a separate frontend build server. Pin Python and JavaScript dependencies and document a clean local build/start procedure.

For the optional PDF, render a controlled HTML/CSS template in Python with WeasyPrint and return the generated file through a FastAPI download endpoint. Pin compatible versions and verify WeasyPrint's runtime dependencies in the target environment; a simpler Python PDF renderer is an acceptable fallback if layout needs are modest. Generate the PDF only on request. Dashboard, API, exports, and PDF consume the same versioned analytical result and complete filter/rule configuration. Cache by source version and configuration; no stored report is required.

## 13. Acceptance criteria

- [ ] A user can select the five-region municipality track or 12-other-region historical regional track and inspect funding, peer comparison, education context, and an evidence-gated action queue on one dashboard without tabs, a map, or a PDF.
- [ ] Selecting a place through search, peer table, or enabled map opens the same profile with exact FY/SY, funding, education context, coverage, peer benchmark, action prompts, and source/calculation details.
- [ ] The peer comparison dot plot and municipal assessment-coverage bar agree with the profile's exact values and missing-data states. Municipal fiscal trend and category charts, when enabled, use fiscal measures only; no one-wave NAT trend or combined-unit axis appears.
- [ ] Every enabled indicator has a source, unit, geography, period, denominator, definition, and data version; joins report matched, excluded, ambiguous, and unmatched counts.
- [ ] SEF totals and category leaves reconcile without double counting; no unexplained duplicate LGU-year keys remain.
- [ ] SEF collections per learner uses validated DepEd public K–12 enrollment in a documented paired school year. Per-learner and per-capita measures are disabled without compatible denominators.
- [ ] Regional public learner counts reconcile to included school records and are never substituted with PSA enrollment rates.
- [ ] Regional DepEd GAA appropriations use validated DepEd Office of the Secretary rows, exclude or separately disclose Central/Nationwide amounts, and are never labeled SEF expenditure or actual spending.
- [ ] The regional decision track uses the published SY 2021–22 Grade 6 wave for the other 12 regions, excludes the national-total row, pairs only validated SY 2021–22 enrollment and separately labeled FY 2021 GAA, and never fills a missing year from another wave.
- [ ] The municipality decision track uses matched selected-school SY 2023–24 Grade 6 NAT, SY 2023–24 public enrollment, and separately labeled FY 2023 SEF in CAR and Regions I, III, VIII, IX. Other municipalities explicitly show NAT as unavailable; inadequate coverage suppresses learning-based actions.
- [ ] Regional and municipal comparisons remain at their own grains, with fiscal/school-year alignment and non-overlap states visible on screen and in any PDF.
- [ ] Spending-to-collection ratios are undefined at zero collections, distinguish zero from non-reporting, show their numerator and denominator, and remain separate for total SEF and identifiable basic education.
- [ ] No screen, export, flag, or PDF calls a collections-based ratio verified budget utilization, idle funds, unspent funds, or over-utilization.
- [ ] Peer flags show cohort membership and usable size, rule, underlying values, and comparable-year history; unstable or insufficient-data flags are suppressed.
- [ ] Each decision prompt states its track, evidence, coverage, threshold and rule version, period, and requested verification; suppressed prompts state why. Regional prompts say historical review and request current evidence.
- [ ] No display or export treats selected-school NAT as all municipal schools, compares a municipal NAT result to a published regional result as a peer, or presents predicted NAT.
- [ ] Poverty and assessments show their actual year, geographic level, reliability or selected-school coverage, and are never presented as caused by LGU spending.
- [ ] The small map is disabled until boundary rights, version, and geographic matches are validated; search remains usable. If enabled, map and search select the same LGU.
- [ ] Province-government and component-government records are never displayed as one government total.
- [ ] If a PDF is generated, it matches the dashboard's source version, filters, values, flags, limitations, and citations. Core dashboard workflows do not require PDF generation.
- [ ] If the optional indicator heatmap is added, its cells match the peer table, keep the two tracks separate, and visibly distinguish missing or suppressed values from low values. Core workflows do not require the heatmap.
- [ ] A clean environment can rebuild validated data, build the React frontend, start one self-hosted FastAPI server for the built frontend and JSON API, and generate an optional PDF from documented commands. The default server is local to the host.
- [ ] A source refresh records versions, coverage changes, validation results, and an as-of date before publication.
>>>>>>> Stashed changes

## 14. Open questions and release gates

| Question | Status / consequence |
|---|---|
| Are municipal poverty estimates supplied? | **Yes.** The 2023 SAE workbook has 2018, 2021 and 2023 with CV, SE and CI; all 1,612 codes map to PSGC. HUCs come from the PSA HUC series. |
| Are matching enrolment counts available? | Yes, nine school years. The enrolment → PSGC crosswalk (reviewed fix table) is still to build; the prototype auto-links 1,557 places. |
| Is municipal NAT coverage adequate? | **Gate confirmed: ≥30 public test-takers AND ≥50% of eligible public Grade 6 schools matched.** 247 of 547 municipalities in the five regions pass the test-taker rule; selection covers whole municipalities. The selection rule is unpublished, so ask the data source/DepEd. |
| Default fairness weights? | **Confirmed (6 Dec 2026): equal weights** (base ½ poverty, ½ learners per school; NAT-adjusted ⅓ each). Sliders allow change. |
| Direction of learners per school? | **Confirmed: higher = more need** (school-size pressure). Small-school share stays an optional access indicator. |
| Do regional GAA, enrolment and NAT overlap at FY 2021 / SY 2021–22? | Validate the GAA subset, units and scope; keep Central/Nationwide separate. |
| Is a permitted boundary asset matched to PSGC? | Obtain (e.g. OCHA HDX COD-AB). Search-only release if not validated. |
| Can the ₱547 vs ₱120 per-learner quintile medians be reproduced? | Prototype result from a scratch script. Must be reproduced by the validated pipeline before being cited. |
| Does zero spending mean non-use or non-reporting? | To verify before flags use these rows. |
| Are official budget execution records available? | No. Verified budget utilization remains disabled. |

<<<<<<< Updated upstream
## 15. Changes from v0.8

- Made the **zoomable map the main navigation** (regions → cities/municipalities), with search as the accessible fallback.
- **Regional level now covers all 17 regions** (SY 2021–22 NAT), adding regional poverty, learners per school and city+municipal SEF per learner beside DepEd GAA.
- **Municipal level now covers all cities and municipalities** for fiscal and fairness results; NAT is a layer only where computable (five regions, gate passed).
- Restored a **transparent fairness assessment** on four criteria (learners per school, poverty, NAT where computable, SEF per learner): percentile need index, fairness gap and quadrants, needs-weighted benchmark, and concentration index, with published adjustable weights and sensitivity. It remains decision support, not automatic allocation.
- Added the **2023 municipal SAE** (2018/2021/2023 in one workbook); municipal analysis pairs FY 2023 / SY 2023–24 / poverty 2023.
- Added the NAT comparability rule (no cross-round trends) based on the regional rank-stability check.
- Replaced the unreproduced ₱26/₱86 figure (originally ₱23/₱86 per person) with the prototype per-learner figures ₱547 vs ₱120, pending pipeline reproduction.
- Added poverty and learners per school to the action rules.
=======
## 15. Changes through v0.9

- Replaced the four-tab layout with one filterable dashboard and a small optional place-finder map.
- Made source-backed PDF generation an optional user action using the same analytical results as the screen.
- Renamed collections-based ratios as spending-to-collection measures and deferred true budget-utilization claims.
- Removed the composite need score, allocation formula, and automatic funding eligibility condition from the MVP.
- Kept SEF collections per public-school learner as the main equity measure; the preliminary ₱26/₱86 comparison remains withheld pending reproducible calculation.
- Added region-level DepEd GAA appropriation, aggregated public enrollment, and published regional NAT analysis; limited municipality-level NAT to five validated regions.
- Defined two Grade 6 decision tracks with separate fiscal and school years, geography, funding streams, peer groups, and action rules; excluded predicted NAT.
- Added evidence-gated follow-up prompts and a historical-evidence warning for the 12-region track.
- Defined a selected-place profile with prioritized peer and coverage charts, followed by municipal fiscal charts.
- Replaced the Streamlit implementation plan with a self-hosted React/TypeScript frontend and Python/FastAPI API served from one local process after the frontend build.
>>>>>>> Stashed changes

## 16. References

- `../README.md`, `../ETHICAL_USE.md`, `../HACKATHON_GUIDE.md`
- `../docs/DATA_DICTIONARY_SEF.md`, `../docs/DATA_DICTIONARY_ARI.md`, `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- DepEd enrolment and assessment READMEs in `../data/External/`
- [BetterGov regional GAA agency panel dictionary](../data/BetterGov/Open_Budget_Data/DATA_DICTIONARY_Open_Budget_Data.md)
- [PSA: 2023 City and Municipal Level Poverty Estimates](https://psa.gov.ph/content/881-cities-and-municipalities-recorded-poverty-incidence-20-percent-or-lower-2023)
- [PSA Small Area Estimates of Poverty](https://psa.gov.ph/statistics/poverty-sae)
- [PSA Philippine Standard Geographic Code](https://psa.gov.ph/classification/psgc)
- [PSA 2020 Census of Population and Housing](https://psa.gov.ph/statistics/population-and-housing/stat-tables)
- [OCHA HDX: Philippines subnational administrative boundaries](https://data.humdata.org/dataset/cod-ab-phl)
- O'Donnell, van Doorslaer, Wagstaff & Lindelow (2008), *Analyzing Health Equity Using Household Survey Data*, World Bank, ch. 8 (concentration index).
- [SciPy: Spearman correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
- [NIST: detection of outliers](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
- [DBM: obligation rate and budget utilization](https://www.dbm.gov.ph/wp-content/uploads/Our%20Budget/Our%20Budget/2016/2016%20People%27s%20Budget%20PART%202%20OLD.pdf#page=77)
<<<<<<< Updated upstream
- [Streamlit download button](https://docs.streamlit.io/develop/api-reference/widgets/st.download_button)
=======
- [WeasyPrint PDF API](https://doc.courtbouillon.org/weasyprint/stable/api_reference.html)
- [FastAPI: API and interactive documentation](https://fastapi.tiangolo.com/tutorial/first-steps/)
- [FastAPI: serving a built frontend](https://fastapi.tiangolo.com/tutorial/frontend/)
- [FastAPI: file responses](https://fastapi.tiangolo.com/advanced/custom-response/)
- [Vite: React and TypeScript starter](https://vite.dev/guide/)
- [Plotly.js React integration](https://plotly.com/javascript/react/)
>>>>>>> Stashed changes
