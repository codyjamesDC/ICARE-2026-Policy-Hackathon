# Product Requirements Document

**Product:** DepEd Basic Education SEF Transparency Dashboard
**Version:** 0.8 — two-track decision support
**Date:** 6 December 2026  
**Context:** Philippine LGU Special Education Fund (SEF) and DepEd basic education planning  
**Goal:** Let citizens and planners choose evidence-backed follow-up actions from separately dated municipal and regional basic education profiles, and optionally download a sourced PDF report

## 1. Product purpose

Build one filterable, reproducible decision-support dashboard with two explicitly dated analysis tracks. It helps citizens and planners answer four questions about DepEd basic education resources:

1. **Equity:** Are SEF resources distributed fairly relative to the number of learners and their needs?
2. **Spending:** What SEF collections and expenditures did each LGU report, and how did they change over time?
3. **Patterns:** Which values differ from comparable LGUs or persist across years and warrant a closer look?
4. **Context:** What enrollment, poverty, and NAT information is available at the selected geographic level and period?

The **municipality track** covers CAR and Regions I, III, VIII, and IX. It pairs selected-school Grade 6 NAT from SY 2023–24 with validated public enrollment for SY 2023–24 and separately dated LGU SEF records for FY 2023. It supports local follow-up where assessment coverage is adequate. The **regional track** covers the other 12 regions, using the latest published regional Grade 6 NAT wave, SY 2021–22, validated regional public enrollment for SY 2021–22, and separately dated region-tagged DepEd GAA appropriations for FY 2021. It supports a historical regional review, not a current learning-outcome verdict. Neither track uses predicted NAT. These tracks have different geography, assessment coverage, funding streams, and dates; their figures are never pooled or ranked together.

The dashboard turns validated indicators into a short, evidence-gated queue of follow-up actions. Each action names the underlying values, peer rule, coverage, period, and records to check. It assigns no automatic need score or funding entitlement. An unusual value is a question for follow-up, not a verdict.

The education scope is public kindergarten to senior high school under DepEd. Higher education, TVET and adult education are excluded from basic education claims.

## 2. Problem statement

The SEF is funded by a 1% tax on the assessed value of real property, so collections depend in part on local property values. The dashboard will examine whether SEF collections per public-school learner vary with municipal poverty, using validated geographic matches and enrollment counts.

Users need to see whether gaps exist, how reported SEF spending compares with collections, and which LGUs warrant closer review. Every number, filter, denominator, and assumption must be visible and defensible.

## 3. Users and decisions

| User | Primary need | Decision supported |
|---|---|---|
| Citizens and civil society | Find their LGU's SEF record and its source | Ask informed questions through official channels |
| National policy makers and DepEd central office | See the distribution of reported SEF resources relative to learners | Identify places and questions for further review |
| DepEd regional and division offices | Compare municipalities within their area | Prioritize technical assistance and monitoring |
| Mayors, governors and Local School Boards | Benchmark their LGU against similar LGUs | Review their own SEF collection and spending |

The SEF is each LGU's own reported fund. This MVP does not model redistribution of existing SEF or allocate a hypothetical national support pool.

## 4. Research questions

- **RQ1, equity:** How is SEF per learner distributed across municipalities, and how does it vary with poverty?
- **RQ2, needs:** How do enrolment per school and SEF per learner compare across municipalities and peer groups?
- **RQ3, spending pattern:** How does recorded expenditure compare with same-year SEF collections, and how has that ratio changed?
- **RQ4, follow-up:** Which unusual or persistent reported values remain after comparison with a documented peer group?
- **RQ5, regional context:** In assessment waves with compatible data, how do region-tagged DepEd GAA appropriations per public learner and published regional NAT results vary across regions?
- **RQ6, municipal context:** Within CAR and Regions I, III, VIII, and IX, what patterns appear when selected-school NAT results are shown beside validated municipal SEF and enrollment data?

These questions guide decisions about what to review next. Associations do not establish causation, and flags do not establish inefficiency or wrongdoing. Show that limitation beside any claimed relationship.

## 5. Scope and priorities

### MVP experience

One dashboard has a **Municipality / Region decision-track selector**, shared filters, a small optional locator map, reported funding, peer patterns, and an action queue. **Generate PDF report** is an optional user action; the dashboard works without generating a report or loading the map. There are no tabs. The main Grade 6 decision view uses the five-region municipality track and the 12-other-region historical regional track defined above. Municipal SEF records elsewhere remain searchable as fiscal records, with a clear "municipal NAT unavailable" state and no learning-based action flag.

### Required across the MVP

- Reproducible data preparation, with reviewed geographic crosswalks and PSGC matches where available.
- Dataset coverage and provenance shown in the app.
- Geography (region, province, city/municipality), year and LGU-type filters.
- Peer groups by LGU type and income class.
- Source drill-down and CSV export of displayed results.
- Sensitivity checks for peer definitions and anomaly thresholds.
- The optional PDF uses the same validated results and filters as the screen and includes sources, methods, and data gaps.

### Optional extensions

- An indicator heatmap with places as rows and funding, Grade 6 NAT, assessment coverage, and review status as columns. Build it after the core dashboard and action queue; it is not a first-release requirement.
- Panel or multiple regression for selected relationships.
- Gini and Lorenz analysis where measures and weighting are compatible.

### Deferred

- Land area and population density as need factors.
- Classroom or seat capacity (no public source identified).
- Causal estimates of SEF effects on learning outcomes.
- Composite need scores, funding allocation formulas, eligibility floors, and automatic funding decisions.
- NAT forecasting, synthetic missing-year outcomes, and mixed-year national learning rankings.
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
| Regional public learner counts | Derived from validated DepEd school enrolment files | Denominator for regional per-learner measures | Sum by school location and school year; the PSA regional basic education file supplies rates, not learner counts |
| DepEd NAT Grade 6 (selected schools) | `data/External/National-Achievement-Test-…/` | School-level mean percentage scores | SY 2023-24; **Regions I, III, VIII, IX and CAR only** |
| DepEd ELLNA and CRLA (selected schools) | `data/External/` | Early-grade literacy and numeracy | Validate each file's year and geographic coverage separately before enabling |
| PSA regional learning and literacy | `data/PSA/Education/Regional_Learning_Literacy/` | Published regional NAT Grade 6, 10, and 12 MPS | Assessment waves vary by grade; regional Grade 6 includes SY 2016–17, 2017–18, and 2021–22; the source also has a national-total row that must be excluded from regional comparisons |
| BetterGov DepEd agency-region GAA panel | `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv` | Region-tagged DepEd appropriations by agency and expense class | FY 2020–2026; filter DepEd Office of the Secretary (`department_code == "07"`, `agency_code == "001"`), validate its basic-education scope, and keep Central/Nationwide amounts separate |
| BLGF ARI | `data/LGF/ARI/` | Income class (2009–2022) and revenue context | Every LGU |
| SEF → PSGC crosswalk | `data/External/sef_psgc_crosswalk.csv` | Links SEF names to PSGC codes | Built by `pipeline/build_sef_psgc_crosswalk.py`; name fixes reviewed |
| Philippine administrative boundaries | To obtain from a permitted, versioned public source | Small locator map | Disabled until geography and boundary dates are validated |
| Official approved budgets, obligations, disbursements, and balances | Not supplied | Future verified budget utilization | Disabled until compatible official records are obtained |

All supplemental sources must have provenance, permitted-use records, and citations wherever their data appear, including the PDF. Source-specific publication or notification requirements must be checked before release.

### 6.2 Geographic and temporal rules

- The municipal analytical unit is **one city or municipality × year**, identified by its 10-digit PSGC code; the historical regional track uses **one region × period**.
- Province governments are a separate unit and are never summed with their municipalities.
- **HUCs** get poverty values from the PSA HUC series, not the municipal SAE file. Provincial poverty excludes HUCs.
- Never assign a provincial or regional value to a municipality as if it were that municipality's own estimate.
- Use only the **public** sector for enrolment-based SEF measures, because the SEF funds public schools.
- **Year alignment:** fiscal year *t* is provisionally paired with school year *t*–(*t*+1), for example FY 2023 with SY 2023–24. Validate this rule for each comparison and display both periods.
- Regional GAA appropriations, LGU SEF collections/expenditure, and NAT scores are different measures at different grains. Never sum DepEd GAA with LGU SEF or call GAA appropriations actual expenditure. Regional NAT is available only in its published grade and school-year waves; do not carry a score into another year or treat the selected-school SY 2023–24 file as a nationally complete regional wave.
- Regional public learner counts are sums of validated public DepEd school records by school location. Exclude the `PHL` national-total NAT row from a region comparison. Regional GAA records tagged `Central/Nationwide` are disclosed separately and not allocated to regions by assumption.
- Municipal NAT comparisons are enabled only for CAR and Regions I, III, VIII, and IX, and only where selected schools match validated municipal locations. All other municipalities show NAT unavailable at municipality level, even if a regional NAT score exists.
- For the main Grade 6 decision view, pair municipal FY 2023 SEF with SY 2023–24 enrollment and selected-school NAT. In the other 12 regions, pair FY 2021 region-tagged DepEd GAA with SY 2021–22 enrollment and published regional Grade 6 NAT. Keep each fiscal and school-year label visible; pairing does not prove that funding preceded or caused outcomes. Other waves and years may be inspected as separately dated source series, outside the main decision comparison.
- Do not infer a municipality-wide NAT result from selected schools. State matched tested schools divided by eligible public Grade 6 schools, test-taker count, and missing coverage. Suppress learning-based action flags below a prespecified minimum coverage and sample rule. The regional published NAT has its own published population and coverage limits.
- **Poverty is never interpolated.** Municipal poverty exists for 2018 and 2021. Other years show poverty as unavailable or use the nearest round, labeled with its actual year.
- School IDs can change between school years (DepEd README). Year-to-year school tracking must report unmatched IDs.
- The map is a place finder, not an aggregation rule. A province-government budget is distinct from component-city and municipality-government budgets; a region shape selects the validated regional analysis and never implies a sum of component-government budgets.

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
| **Regional public learners** | Sum of validated DepEd public K–12 school enrollment located in the region and school year | Derived count; not the PSA net-enrollment rate and not a count by learner residence |
| **SEF collections per learner** | SEF RPT collections ÷ public learners | Main LGU-level equity measure, separate from regional DepEd GAA appropriations per learner |
| **Region-tagged DepEd GAA appropriation per learner** | Validated DepEd Office of the Secretary GAA appropriation tagged to a region ÷ compatible regional public learners | National appropriation measure, separate from LGU SEF and actual spending; excludes Central/Nationwide items from the regional numerator |
| **SEF collections per capita** | SEF collections ÷ population | Labeled alternative; Census 2020 or PSGC 2024 population |
| **SEF spending-to-collection ratio** | Total reported SEF expenditure ÷ reported SEF collections, same year | Descriptive comparison, not budget utilization; undefined when collections are zero |
| **3-year pooled spending-to-collection ratio** | Sum of reported expenditure ÷ sum of reported collections across three comparable years | Descriptive; does not establish saving or release timing; undefined at zero pooled collections |
| **Identifiable basic education spending-to-collection ratio** | Validated elementary plus secondary expenditure ÷ reported SEF collections | Narrower; shown separately and not labeled total basic education funding |
| **Enrolment per school** | Public learners ÷ number of matched public schools in the municipality | Descriptive average school size; not a measure of classroom adequacy or capacity pressure |
| **Poverty incidence** | PSA SAE population poverty incidence (%) with CV | Municipal (2018, 2021); HUC from PSA HUC series |
| **Observed tested-school NAT Grade 6 overall MPS** | Test-taker-weighted mean of matched selected-school overall MPS within a municipality, where the source supports that weighting | Five-region municipality track, SY 2023–24; label as observed tested schools and show coverage, never as all municipal learners |
| **Published regional NAT Grade 6 MPS** | Published PSA regional Grade 6 result for SY 2021–22 | Historical 12-region decision track; use the published value directly, exclude the national-total row, and do not infer a current score |

Accounting rule: the supplied SEF data contain annual collections and expenditure, not approved available budgets, obligations, disbursements, opening balances, or closing balances. These ratios cannot establish budget utilization, idle funds, saving, or an absorptive gap. A value above 100% does not prove use of prior balances; other receipts, timing, and classification may matter. Show the reported numerator, denominator, year, and accounting limitation on screen and in any PDF. Verified budget utilization remains disabled until compatible official budget and execution records are validated.

## 8. Dashboard layout and interaction

The dashboard is a single page. Its sections share one filter state; they can be collapsed for readability but are not tabs. The analysis-level selector changes the available indicators and peer group without treating a regional value as an LGU observation.

### 8.1 Filters and place finder

- Choose **Region** or **LGU** analysis. Search for a region or a city, municipality, or province government as appropriate; display government type, fiscal year, school year or NAT wave, indicator, and peer group.
- A small optional Philippine map helps users find an area. Clicking a validated shape selects the same LGU as search. Search and filters remain usable without the map.
- Enable the map only after obtaining a permitted boundary asset and validating geographic and temporal matches. A region shape can select the validated regional analysis; it does not imply a sum of province-government budgets. Never imply province-government totals include component governments.

### 8.2 Reported funding

- In the municipality track and fiscal-only LGU search, show SEF collections, total expenditure, identifiable elementary and secondary expenditure, and other categories separately, with source version and units.
- In the historical regional track, show validated FY 2021 region-tagged DepEd GAA appropriations as a national-government funding measure. Label these as appropriations, not SEF, releases, obligations, or actual spending. Keep Central/Nationwide appropriations visible as an excluded amount or coverage limitation.
- Show category composition and comparable-year trends. Distinguish zero, missing, suppressed, and non-reporting values.
- Show the total and identifiable basic education spending-to-collection ratios only for LGU SEF records, with numerator, denominator, definition, and accounting caveat.
- Every figure opens a source-record and calculation view.

### 8.3 Peers and patterns

- Show a sortable table of comparable municipalities or regions within the selected track, with exact values, cohort membership and size, median, period, denominator, and source coverage. Province-government fiscal records have their own type and never enter the municipality decision cohort.
- A later indicator heatmap may summarize the same validated peer-table rows. Render municipality and historical region tracks separately, identify each column's unit and period, and use an explicit "insufficient data" pattern for missing or suppressed NAT. Colour must never turn missing coverage into an apparent low score. Clicking a cell opens its value, source, and rule evidence. The peer table remains the accessible exact-value view.
- Show separate, explainable observations such as low collections per learner, an unusual spending-to-collection ratio, or a persistent category pattern. No composite score, automatic priority ranking, or funding allocation is produced.
- A potential anomaly is described as a reason to inspect records. Do not infer idle funds, poor management, an absorptive gap, or a need for technical assistance from the ratio alone.
- An expandable investigation area may show scatterplots, Spearman correlation, and inequality measures when paired observations and assumptions permit. Results state sample size, exclusions, method, and uncertainty.

### 8.4 Education context

- Show validated DepEd public Kindergarten–Grade 12 enrollment with fiscal year and paired school year. School location indicates where learners attend, not necessarily residence.
- In the **regional decision track**, show FY 2021 region-tagged DepEd GAA appropriations, SY 2021–22 aggregated public learner counts, and published SY 2021–22 Grade 6 NAT for the other 12 regions. Treat this as a historical snapshot. Any other grade or wave is a separately dated source view and cannot drive the main decision rules.
- Show municipal poverty only where the supplied SAE workbook's estimate, PSGC match, year, and reliability are validated. Other poverty data retain their published geographic level and survey year.
- In the **municipality decision track**, show selected-school Grade 6 NAT only in CAR and Regions I, III, VIII, IX, with SY 2023–24, test-taker count, school-match coverage, and limitations. Elsewhere the municipal NAT measure is unavailable. ELLNA and CRLA follow their own validated file-specific coverage and do not drive the Grade 6 decision rules. A selected-school result is never labeled an LGU-wide outcome.
- School equipment and school-level allocation measures remain unavailable until official compatible records are validated. Enrollment per school is not classroom adequacy.

### 8.5 Evidence-gated action queue

Define peer cohorts, minimum school coverage and test-taker counts, minimum peer size, and all thresholds in a versioned rule sheet **before** examining output flags. Display each fired rule, its inputs, dates, coverage, peer reference, requested follow-up, and reason when a rule is suppressed. A rule produces a review task; users decide whether and how to act.

| Condition in municipality track | Follow-up action |
|---|---|
| Lower observed tested-school Grade 6 NAT and lower SEF collections per learner than eligible peers, with adequate matched-school coverage | Review learning needs and whether additional support or an allocation review is warranted; inspect school and LGU records before deciding |
| Lower observed tested-school NAT with relatively higher SEF collections per learner, with adequate coverage | Review how resources reach tested schools and check other possible learning barriers; do not infer misuse or causation |
| Unusual SEF spending-to-collection ratio against a valid fiscal peer group | Request approved budget, obligations, disbursements, and balances to explain the accounting pattern; do not infer idle funds or over-utilization |
| Inadequate assessment coverage or an invalid geography, year, or denominator match | Request data verification or collection; suppress learning-based funding and outcome flags |

For the **historical regional track**, compare only the 12 eligible regions using the published SY 2021–22 Grade 6 result and FY 2021 GAA appropriations per learner if the scope and pairing pass validation. Its action is a **regional review of the historical pattern and a request for current evidence**. Do not label a region currently underperforming, rank it against municipalities, or interpret appropriation as delivered school resources. Fiscal-only review tasks can remain available when outcome data fail their gate, clearly separated from learning-based tasks.

## 9. Optional PDF report

- A **Generate PDF report** action downloads a dated snapshot for the selected region or LGU, fiscal year or NAT wave, peer group, and filters. PDF generation is optional; all core dashboard functions work without it.
- The report contains the displayed funding summary, category composition and trend, peer comparison, supported observations, available education context, and explicit data gaps.
- Include indicator definitions, units, source titles and versions, data as-of date, fiscal/school-year alignment, cohort and method definitions, match coverage, and any thresholds. Identify source records where possible.
- State the decision track and exact fiscal and school years. For regional results, distinguish FY 2021 DepEd GAA appropriations from LGU SEF, disclose Central/Nationwide exclusions, and label the SY 2021–22 NAT historical. For municipal NAT, state the five-region, selected-school SY 2023–24 coverage and the FY 2023 SEF pairing. Include the action rule and any suppressed-rule reason.
- Render from the same validated analytical result and filter state as the screen. Do not independently recalculate metrics in the PDF renderer. Screen, table, source drill-down, and PDF values must agree.
- Omit unsupported claims and state why an indicator or map is unavailable. The PDF does not require the map. Mark action prompts as decision-support leads requiring verification against official records.

## 10. Analytical methods

- **Peer benchmarking:** Define municipal cohorts by LGU type and other justified attributes; compare the 12 regional-track regions only with regional peers. Publish membership, usable size, and minimum-size rules before enabling flags. Recompute and relabel a benchmark whenever its cohort changes.
- **Decision rules:** Apply the prespecified action table in section 8.5 only after geography, period, denominator, assessment-coverage, and peer-size gates pass. Store the rule version, underlying values, suppression reason, and recommended follow-up in the analytical result. No rule estimates the causal effect of funding on NAT.
- **Modified Z-score:** For a suitable peer indicator, calculate `MAD = median(|x − median(x)|)` and `M_i = 0.6745 (x_i − median(x)) / MAD`. Treat an extreme score as a review flag, not a performance verdict. Suppress the score when MAD is zero, the cohort is too small, or the distribution is unsuitable.
- **Persistence and sensitivity:** Count flagged years among valid comparable years only. Show whether peer or threshold changes alter the finding.
- **Correlation:** Spearman's rho is descriptive unless valid uncertainty assumptions support inference. Report paired sample size, missingness, and exclusions. Do not present a small p-value as proof of importance or causation. Apply Benjamini–Hochberg only to a predefined logged batch when appropriate.
- **Inequality:** Gini and Lorenz views require compatible nonnegative measures and an explicit choice of LGU or learner weighting. Inequality alone does not prove inequity.
- Reproducibility requires versioned inputs, logged filter and method settings, and fixed seeds where resampling is used. Regression and clustering are outside the MVP unless separately justified.

## 11. Shared interface requirements

- Persistent context strip: selected track and place, government type where applicable, fiscal and school years, peer group, indicator, and data version.
- Explicit states for loading, empty, insufficient data, incompatible selection and errors.
- No silent substitution of geography, denominator, year or method.
- Plain-language explanations of every flag, with the underlying numbers shown.
- Citations on charts, tables, CSV exports, and any PDF; colour is never the only signal.
- Search, filters, source records, and report generation must be keyboard accessible. The map is supplementary navigation.

## 12. Technical approach

Use Python with Streamlit for the dashboard, Plotly for charts, Pandas and/or DuckDB for validated analytical tables, and SciPy for supported statistics. For the optional PDF, render a controlled HTML/CSS report template with WeasyPrint and offer the resulting bytes through Streamlit's download button. Pin compatible versions and verify WeasyPrint's runtime dependencies in the deployment environment. A simpler Python PDF renderer is an acceptable fallback if document layout requirements are modest.

Separate ingestion, validation, geographic matching, indicators, analysis, dashboard presentation, and PDF rendering. The dashboard and PDF must consume the same versioned analytical result object. Generate the PDF only on user request; no account or stored report is required. Cache data by source version and complete filter/method configuration.

## 13. Acceptance criteria

- [ ] A user can select the five-region municipality track or 12-other-region historical regional track and inspect funding, peer comparison, education context, and an evidence-gated action queue on one dashboard without tabs, a map, or a PDF.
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
- [ ] A clean environment can rebuild validated data, launch the dashboard, and generate a PDF from documented commands.
- [ ] A source refresh records versions, coverage changes, validation results, and an as-of date before publication.

## 14. Open questions and release gates

| Question | Status / consequence |
|---|---|
| Are municipal poverty estimates supplied and validated? | The PSA SAE workbook is present; validate its estimate, year, CV, exclusions, and PSGC joins before enabling municipal poverty views. |
| Are matching enrollment counts available? | Nine DepEd school-year files are present; enable per-learner views only for validated public-school counts, locations, and fiscal/school-year pairs. |
| Is selected-school assessment coverage adequate for a municipality-level action prompt? | Prespecify and validate matched eligible Grade 6 school coverage, test-taker counts, and peer size; suppress learning-based prompts if inadequate and always label the MPS as observed tested schools. |
| Do regional DepEd GAA, enrollment, and a published NAT wave overlap at a compatible year and geography? | Enable a joint regional comparison only for validated overlap; show the separate series and their dates otherwise. |
| Is the DepEd Office of the Secretary regional GAA panel a valid basic-education appropriation measure for the selected year? | Validate department/agency codes, region tagging, units, and scope; keep Central/Nationwide separate and suppress unsupported per-learner claims. |
| Which SEF categories count as basic education? | Elementary and secondary only by default; other categories shown separately. |
| Does zero spending mean non-use or non-reporting? | To verify before flags use these rows. |
| Are fund balances, approved available budgets, and execution-stage records available? | No compatible supplied records have been validated. Use spending-to-collection labels and keep verified budget utilization unavailable. |
| Is a permitted, versioned boundary asset matched to LGUs? | Keep the small locator map disabled; search and dashboard remain usable. |
| Can the claimed ₱26 and ₱86 per-learner poverty-group medians be reproduced? | Keep the figures out of product claims until the exact SEF, enrollment, and poverty source snapshots, geographic joins, cohort rule, and calculation are documented. |

## 15. Changes through v0.8

- Replaced the four-tab layout with one filterable dashboard and a small optional place-finder map.
- Made source-backed PDF generation an optional user action using the same analytical results as the screen.
- Renamed collections-based ratios as spending-to-collection measures and deferred true budget-utilization claims.
- Removed the composite need score, allocation formula, and automatic funding eligibility condition from the MVP.
- Kept SEF collections per public-school learner as the main equity measure; the preliminary ₱26/₱86 comparison remains withheld pending reproducible calculation.
- Added region-level DepEd GAA appropriation, aggregated public enrollment, and published regional NAT analysis; limited municipality-level NAT to five validated regions.
- Defined two Grade 6 decision tracks with separate fiscal and school years, geography, funding streams, peer groups, and action rules; excluded predicted NAT.
- Added evidence-gated follow-up prompts and a historical-evidence warning for the 12-region track.

## 16. References

- `../README.md`, `../ETHICAL_USE.md`, `../HACKATHON_GUIDE.md`
- `../docs/DATA_DICTIONARY_SEF.md`, `../docs/DATA_DICTIONARY_ARI.md`, `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- DepEd enrolment and assessment READMEs in `../data/External/`
- [BetterGov regional GAA agency panel dictionary](../data/BetterGov/Open_Budget_Data/DATA_DICTIONARY_Open_Budget_Data.md)
- [Regional basic education dictionary](../docs/DATA_DICTIONARY_Region_Basic_Ed.md) and [regional NAT dictionary](../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md)
- [PSA Small Area Estimates of Poverty](https://psa.gov.ph/statistics/poverty-sae)
- [PSA Philippine Standard Geographic Code](https://psa.gov.ph/classification/psgc)
- [PSA 2020 Census of Population and Housing](https://psa.gov.ph/statistics/population-and-housing/stat-tables)
- [SciPy: Spearman correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html)
- [Statsmodels: multiple-testing correction](https://www.statsmodels.org/stable/generated/statsmodels.stats.multitest.multipletests.html)
- [NIST: detection of outliers](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
- [DBM: obligation rate and budget utilization](https://www.dbm.gov.ph/wp-content/uploads/Our%20Budget/Our%20Budget/2016/2016%20People%27s%20Budget%20PART%202%20OLD.pdf#page=77)
- [WeasyPrint PDF API](https://doc.courtbouillon.org/weasyprint/stable/api_reference.html)
- [Streamlit download button](https://docs.streamlit.io/develop/api-reference/widgets/st.download_button)
