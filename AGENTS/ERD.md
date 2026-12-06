# DepEd Basic Education SEF Transparency Dashboard — Provisional Data Model

**Version:** 0.7
**Date:** 6 December 2026  
**Companion:** [PRD.md](PRD.md)

This model supports two geographic levels on one map-based dashboard (PRD v0.9), plus an optional generated PDF. The municipal level covers all cities and municipalities with FY 2023 LGU SEF, SY 2023–24 public enrollment and 2023 municipal poverty; selected-school Grade 6 NAT (SY 2023–24) is added only where computable in CAR and Regions I, III, VIII, and IX. The regional level covers all 17 regions with published Grade 6 NAT and public enrollment from SY 2021–22, 2021 regional poverty, city+municipal SEF, and FY 2021 region-tagged DepEd GAA appropriations. Funding streams remain separate and the two levels are never ranked together. Fairness results and decision signals are derived, versioned results with weights, evidence and suppression reasons, not source observations or automatic funding decisions. The PDF is rendered from the same result as the dashboard and is not a stored entity. `MAP_AREA` supports the zoomable map.

## Conceptual ERD

```mermaid
erDiagram
    LGU {
        string lgu_key PK
        string psgc10
        string region_key FK
        string region
        string province
        string municipality_or_city
        string lgu_type
        string geography_version
    }
    REGION {
        string region_key PK
        string region_name
        string geography_version
    }
    MAP_AREA {
        string map_area_key PK
        string geography_level
        string parent_area_key
        string boundary_version
        date valid_from
        date valid_to
        string geometry_ref
        string source_version
        string asset_status
    }
    LGU_MAP_MATCH {
        string lgu_key PK, FK
        string map_area_key PK, FK
        date valid_from PK
        date valid_to
        string match_status
        string review_note
    }
    REGION_MAP_MATCH {
        string region_key PK, FK
        string map_area_key PK, FK
        date valid_from PK
        date valid_to
        string match_status
    }
    LGU_NAME_CROSSWALK {
        string source_system PK
        string source_region PK
        string source_province PK
        string source_locality PK
        string source_lgu_type PK
        string valid_from PK
        string lgu_key FK
        string match_status
        string review_note
    }
    FISCAL_YEAR {
        int fiscal_year PK
    }
    SEF_ANNUAL {
        string lgu_key PK, FK
        int fiscal_year PK, FK
        decimal sef_collections_php
        decimal sef_elementary_spend_php
        decimal sef_secondary_spend_php
        decimal sef_admin_spend_php
        decimal sef_other_spend_php
        decimal sef_total_spend_php
        string source_version
    }
    SEF_BUDGET_EXECUTION {
        string lgu_key PK, FK
        int fiscal_year PK, FK
        decimal approved_available_budget_php
        decimal obligations_php
        decimal disbursements_php
        decimal closing_balance_php
        string accounting_basis
        string source_version
    }
    ARI_ANNUAL {
        string lgu_key PK, FK
        int fiscal_year PK, FK
        decimal locally_sourced_revenue_php
        decimal property_tax_general_php
        decimal national_transfer_php
        string source_version
    }
    SRE_ANNUAL {
        string lgu_key PK, FK
        int fiscal_year PK, FK
        decimal total_expenditure_php
        decimal broad_education_expenditure_php
        string source_units
        string source_version
    }
    SCHOOL_YEAR {
        string school_year PK
        int start_year
        int end_year
    }
    SCHOOL_YEAR_RECORD {
        string school_year PK, FK
        string school_id PK
        string lgu_key FK
        string school_name
        string sector
        string school_management
        int kinder_learners
        int elementary_learners
        int junior_high_learners
        int senior_high_learners
        string source_version
    }
    REGIONAL_PUBLIC_ENROLLMENT {
        string region_key PK, FK
        string school_year PK, FK
        int public_k12_learners
        int matched_school_count
        string source_version
    }
    REGIONAL_DEPED_GAA {
        string region_key PK, FK
        int fiscal_year PK, FK
        string department_code
        string agency_code
        decimal gaa_appropriation_php
        string source_version
    }
    REGIONAL_NAT_OBSERVATION {
        string region_key PK, FK
        string school_year PK, FK
        string grade PK
        string subject PK
        decimal mean_percentage_score
        string source_version
    }
    SCHOOL_RESOURCE_RECORD {
        string school_year PK, FK
        string school_id PK, FK
        string resource_type PK
        decimal resource_value
        string source_version
    }
    SCHOOL_ALLOCATION {
        string allocation_id PK
        string lgu_key FK
        string school_year FK
        string school_id FK
        int fiscal_year FK
        decimal allocated_php
        string fund_type
        string source_version
    }
    ASSESSMENT_OBSERVATION {
        string observation_id PK
        string school_year FK
        string school_id FK
        string assessment_type
        string language
        int test_takers
        decimal result_value
        string result_metric
        string source_version
    }
    FISCAL_SCHOOL_YEAR_ALIGNMENT {
        int fiscal_year PK, FK
        string school_year PK, FK
        string alignment_rule
        string analytical_role
    }
    POVERTY_OBSERVATION {
        string geography_key PK
        int survey_year PK
        string geography_level
        decimal poverty_incidence_pct
        decimal estimate_cv_pct
        string source_version
    }

    LGU ||--o{ SEF_ANNUAL : reports
    REGION ||--o{ LGU : contains
    REGION ||--o{ REGION_MAP_MATCH : matched_to
    MAP_AREA ||--o{ REGION_MAP_MATCH : locates
    REGION ||--o{ REGIONAL_PUBLIC_ENROLLMENT : has_learners
    REGION ||--o{ REGIONAL_DEPED_GAA : has_appropriation
    REGION ||--o{ REGIONAL_NAT_OBSERVATION : has_published_nat
    SCHOOL_YEAR ||--o{ REGIONAL_PUBLIC_ENROLLMENT : contains
    SCHOOL_YEAR ||--o{ REGIONAL_NAT_OBSERVATION : contains
    FISCAL_YEAR ||--o{ REGIONAL_DEPED_GAA : contains
    LGU ||--o{ LGU_MAP_MATCH : matched_to
    MAP_AREA ||--o{ LGU_MAP_MATCH : locates
    LGU ||--o{ SEF_BUDGET_EXECUTION : budgets
    LGU ||--o{ ARI_ANNUAL : reports
    LGU ||--o{ SRE_ANNUAL : reports
    FISCAL_YEAR ||--o{ SEF_ANNUAL : contains
    FISCAL_YEAR ||--o{ ARI_ANNUAL : contains
    FISCAL_YEAR ||--o{ SRE_ANNUAL : contains
    LGU ||--o{ LGU_NAME_CROSSWALK : resolves
    LGU ||--o{ SCHOOL_YEAR_RECORD : hosts
    SCHOOL_YEAR ||--o{ SCHOOL_YEAR_RECORD : contains
    SCHOOL_YEAR_RECORD ||--o{ ASSESSMENT_OBSERVATION : assessed_in
    SCHOOL_YEAR_RECORD ||--o{ SCHOOL_RESOURCE_RECORD : records
    SCHOOL_YEAR_RECORD ||--o{ SCHOOL_ALLOCATION : receives
    LGU ||--o{ SCHOOL_ALLOCATION : allocates
    FISCAL_YEAR ||--o{ FISCAL_SCHOOL_YEAR_ALIGNMENT : maps_to
    SCHOOL_YEAR ||--o{ FISCAL_SCHOOL_YEAR_ALIGNMENT : maps_to
```

`POVERTY_OBSERVATION` is intentionally unconnected in the diagram because its source geography can be municipal, HUC, provincial, or regional. A municipal PSA small-area-estimate workbook and an SEF-to-PSGC crosswalk are now present, but their year, code, reliability, and match coverage must be validated before a municipal poverty join is enabled. Aggregate estimates cannot be copied to ordinary municipalities.

`MAP_AREA` is a versioned geographic shape or area reference, not a fiscal unit. `LGU_MAP_MATCH` and `REGION_MAP_MATCH` record reviewed, period-compatible matches and allow boundary vintages to change without altering analytical records. The small map is supplementary navigation: a click selects a region or an LGU only through an approved match. A region shape selects region-level analysis; it does not sum LGU government budgets. The boundary asset's source, permitted use, version, and effective dates must be recorded before enabling the map. `geometry_ref` points to a validated geometry asset; shapes are not inferred from fiscal names.

`SEF_BUDGET_EXECUTION`, `SCHOOL_RESOURCE_RECORD`, and `SCHOOL_ALLOCATION` are future entities. The supplied files reviewed so far do not establish approved budgets, obligations, disbursements, school equipment, or allocations to individual schools. They must remain empty and unavailable in the product until official compatible records are obtained and validated.

## Entity grains and source mapping

| Entity | Grain / key | Source | Purpose |
|---|---|---|---|
| `LGU` | One government unit per geography version | Derived from fiscal and enrollment place names | Stable join target; distinguishes province, city, and municipality governments |
| `REGION` | One administrative region per geography version | Reviewed region labels across PSA, DepEd enrollment, and BetterGov GAA | Regional analysis key; excludes the national-total and Central/Nationwide pseudo-regions |
| `MAP_AREA` | One geographic area per boundary version and validity period | Future permitted Philippine administrative-boundary asset | Map shape, level, parent area, and provenance; no fiscal amount is stored here |
| `LGU_MAP_MATCH` | LGU × map area × validity period | Reviewed join between fiscal LGUs and boundary asset | Allows an LGU to map to the correct geometry for each fiscal year and boundary version |
| `REGION_MAP_MATCH` | Region × map area × validity period | Reviewed join between regional analysis and boundary asset | Allows a region shape to select the correct regional analysis for a period and boundary version |
| `LGU_NAME_CROSSWALK` | One reviewed source-name mapping per validity period | Fiscal `REGION/PROVINCE/LGU NAME/LGU TYPE`; enrollment `region/province/municipality` | Prevents accidental joins between similarly named places |
| `SEF_ANNUAL` | LGU × fiscal year | `lgu_sef_2009_2025.csv` | Collections and expenditure by category |
| `SEF_BUDGET_EXECUTION` | LGU × fiscal year × documented accounting basis | Future official budget and execution records | True budget utilization, if comparable stages and denominators are present |
| `ARI_ANNUAL` | LGU × fiscal year | `lgu_ari_2009_2025.csv` | Revenue capacity and transfer context |
| `SRE_ANNUAL` | LGU × fiscal year | `lgu_finance_1992_2025.csv` | Total and broad sectoral expenditure context |
| `SCHOOL_YEAR_RECORD` | School ID × school year, if unique after validation | Nine `enrollment_YYYY-YY.csv` files, SY 2017–18 through 2025–26 | School location, sector, management, and grade-level enrollment |
| `REGIONAL_PUBLIC_ENROLLMENT` | Region × school year | Validated DepEd public school enrollment aggregated by school location | Regional learner denominator; not the PSA net-enrollment rate |
| `REGIONAL_DEPED_GAA` | Region × fiscal year for a validated DepEd agency selection | BetterGov `open_budget_gaa_agency_region_panel_2020_2026.csv` | Region-tagged GAA appropriations, separate from LGU SEF and actual expenditure |
| `REGIONAL_NAT_OBSERVATION` | Region × school year × grade × subject | PSA `region_learning_literacy_2013_2024.csv` NAT columns | Published regional NAT MPS for the grade-specific available waves |
| `SCHOOL_RESOURCE_RECORD` | School × school year × resource type | Future official school inventory | Context on equipment and facilities |
| `SCHOOL_ALLOCATION` | One documented allocation decision | Future official LGU-to-school allocation records | Trace allocation amounts to recipient schools, if available |
| `ASSESSMENT_OBSERVATION` | One source assessment row or explicitly defined result measure | NAT Grade 6 and ELLNA SY 2023–24; CRLA SY 2025–26 | Selected-school learning outcomes |
| `FISCAL_SCHOOL_YEAR_ALIGNMENT` | Fiscal year × school year × analytical rule | Product-defined and documented | Makes the fiscal/school-year pairing explicit |
| `POVERTY_OBSERVATION` | Source geography × survey year | Supplied municipal PSA SAE workbook plus province/HUC/regional PSA files | Contextual poverty estimate at its measured geography, with reliability and match checks |

## Required transformation and join rules

1. **Preserve source rows.** Store source filename, row number, version, and extraction date in staging tables. Never overwrite the original files.
2. **Normalize SEF sheets.** The SEF file stacks `Income` and `Expenditures` rows. Separate them using `source_sheet`, validate one intended record of each type per LGU-year, and only then assemble `SEF_ANNUAL`. Sum mutually exclusive expenditure leaves; do not add parent totals to their children.
3. **Resolve fiscal geography.** Derive `lgu_key` from a reviewed crosswalk that includes region, province, locality, LGU type, and applicable boundary period. Reject ambiguous or unmatched names from analytical joins and report their counts.
4. **Build school-year records.** Preserve school ID as text to retain leading zeros. Calculate enrollment from the documented grade/sex fields; distinguish missing values from zero. Filter to `sector == "Public"` and the observed DepEd management value for that year. The inspected SY 2024–25 CSV uses `school_management == "DepEd"`, while its README says `DepEd Managed`.
5. **Aggregate learners to LGUs.** Join school location to `lgu_key` using a reviewed locality crosswalk. Sum enrollment only after verifying unique school-year records, school sector, management, and complete grade cells. School location represents where learners attend, not necessarily their residence.
6. **Join assessments through school-year records.** Match on both `school_id` and school year, then check region/division concordance. Do not assume one assessment row per school; CRLA may have language-specific rows. Report selected-school coverage and test-taker counts; neither equals total enrollment.
7. **Align time explicitly.** Fiscal years and school years are different periods. Select and document an alignment rule per analysis, and show both labels in the interface. Do not silently assign SY 2023–24 to FY 2023 or FY 2024.
8. **Keep fiscal measures distinct.** SEF elementary and secondary expenditure are the identifiable basic education categories. Broad SRE education spending and total SEF spending may include other levels or programs. Do not sum SEF and SRE without proving they are non-overlapping.
9. **Join poverty only at its measured level.** The supplied municipal SAE workbook requires a validated PSGC correspondence, survey year, and reliability field before joining to municipal finance. Province and HUC estimates cannot be copied onto ordinary municipalities. Do not sum province-government and component-city fiscal records as though they were one government. Regional aggregation requires separate coverage and double-counting checks.
10. **Separate accounting stages.** SEF collections, approved available budget, obligations, disbursements, and expenditure are distinct measures. Expenditure divided by annual collections is a spending-to-collection ratio, not verified budget utilization. The supplied SEF file cannot establish idle funds, savings, or the source of spending above current-year collections.
11. **Treat outcomes as context.** Enrollment and assessment results can be displayed alongside LGU finance after valid geographic and temporal joins. They do not establish that LGU spending caused a score or enrollment level. School-level spending and equipment claims require the future entities above.
12. **Join map areas explicitly.** Match the LGU government to a boundary area at the correct level and validity period through `LGU_MAP_MATCH`. Require one approved match per selectable LGU-year and boundary version; suppress ambiguous, unmatched, or obsolete shapes and report their counts. Map a province-government record to its province area only with that label; do not sum or merge its value with component-city or municipality-government records. Search remains available without a map.
13. **Render the PDF from dashboard results.** The optional report consumes the exact validated result object and filter state used on screen, including source versions, indicator definitions, missingness, peer rules, and limitations. It does not create a second indicator calculation or require a persistent report table.
14. **Build regional learners from schools.** Sum validated DepEd public K–12 enrollment by school region and school year. Do not use PSA net-enrollment rates as counts; record unmatched schools and boundary changes. School location does not necessarily equal learner residence.
15. **Keep regional appropriations separate.** Filter the BetterGov agency-region panel to the validated DepEd Office of the Secretary subset (`department_code == "07"`, `agency_code == "001"`) and review basic-education scope, units, and region tags. `Central/Nationwide` appropriations are disclosed separately and never assigned to a region by assumption. GAA appropriations are not LGU SEF, obligations, or actual spending; do not sum these streams.
16. **Respect NAT grain and wave.** Published PSA regional NAT is stored by region, grade, subject, and actual assessment school year; exclude the `PHL` national-total row. The regional level uses the SY 2021–22 Grade 6 published result for all 17 regions (PRD v0.9). The selected-school SY 2023–24 Grade 6 NAT file supports observed tested-school municipal context only inside those five regions after school/location matching. Never copy a regional NAT score onto a municipality, call selected schools the full municipality, or treat the two waves as concurrent observations.
17. **Derive level-specific results.** Build separate municipal and regional result objects. The municipal object covers all non-HUC cities and municipalities (HUCs as a separate peer set) and carries FY 2023 SEF, SY 2023–24 public enrollment and schools, 2023 poverty with CV, and, only where the NAT gate passes, selected-school NAT MPS (relative to regional median), eligible and matched Grade 6 school counts, and test-taker count. The regional object covers all 17 regions and carries FY 2021 region-tagged GAA, FY 2021 city+municipal SEF, SY 2021–22 public enrollment and schools, 2021 official regional poverty, published regional Grade 6 NAT gap from national, and historical status. Both carry source versions, rule version, thresholds, evidence, follow-up action, and explicit suppression reason. Do not join the two objects into one ranked cohort or impute missing NAT.
18. **Compute fairness (PRD §10).** `FAIRNESS_RESULT` is derived per place × level × period × weight setting: need percentiles, need index, resource percentile, fairness gap, quadrant, needs-weighted benchmark, fair-share ratio, top-up, and (NAT set only) NAT-adjusted need and rank shift. System summaries (concentration index with bootstrap CI, Gini) are stored per comparison set. Base and NAT-adjusted results are never stored in one ranked list; weights and method version are stored with every row.
19. **Gate action rules before display.** Apply prespecified school-coverage, test-taker, peer-size, denominator, geographic-match, and fiscal/school-year alignment rules. Low observed NAT with low SEF per learner prompts a learning-needs and resource review; low observed NAT with relatively higher SEF prompts a resource-delivery and barrier review; an unusual spending-to-collection ratio prompts a request for official execution records. Inadequate NAT coverage prompts data verification and suppresses learning-based actions. The regional action is a historical pattern review and request for current evidence, never a current deficiency verdict. Store/display inputs and suppression reasons; these are derived outputs, not new measured facts.

## Analytical outputs

| Output | Grain | Required inputs |
|---|---|
| LGU fiscal profile | LGU × fiscal year | `SEF_ANNUAL`, optionally `ARI_ANNUAL` and `SRE_ANNUAL` |
| Verified budget utilization | LGU × fiscal year × accounting basis | `SEF_BUDGET_EXECUTION`, only after official source and denominator validation |
| LGU enrollment profile | LGU × school year | Validated `SCHOOL_YEAR_RECORD` rows |
| Per-learner fiscal profile | LGU × documented fiscal/school-year pair | Fiscal profile, enrollment profile, `FISCAL_SCHOOL_YEAR_ALIGNMENT` |
| School assessment profile | School × school year × assessment | Matched `ASSESSMENT_OBSERVATION` and `SCHOOL_YEAR_RECORD` |
| Regional profile | One of 17 regions × FY 2021 / SY 2021–22 | Validated `REGIONAL_PUBLIC_ENROLLMENT`, `REGIONAL_DEPED_GAA`, city+municipal `SEF_ANNUAL` sum (labeled), regional `POVERTY_OBSERVATION` 2021, published Grade 6 `REGIONAL_NAT_OBSERVATION`; GAA is appropriation, not spending |
| Municipal profile | City/municipality × FY 2023 / SY 2023–24 / poverty 2023 | `SEF_ANNUAL`, public `SCHOOL_YEAR_RECORD`, municipal `POVERTY_OBSERVATION` 2023; NAT layer only where gate passes: selected-school Grade 6 `ASSESSMENT_OBSERVATION`, eligible/matched school counts, test-taker count |
| Fairness result (derived) | Place × level × period × weight setting × method version | Municipal or regional profile; need percentiles, need index, gap, quadrant, benchmark, fair-share ratio, NAT-adjusted variant (NAT set only); system concentration index and Gini per comparison set |
| Evidence-gated action queue (derived view) | Level × geography × paired periods × rule version | One of the two profiles and its fairness result, threshold/coverage gates, peer reference, source versions, follow-up text, and suppression reason; no cross-track ranking |
| Optional indicator heatmap (derived view, later enhancement) | Track × geography × indicator × paired periods | Reuse validated peer-table values and action states; retain unit, source, coverage, and missing/suppression status per cell; never mix municipal and regional rows |
| Compatible poverty overlay | Measured municipal, HUC, province, or region × survey year | PSA poverty observations plus reviewed PSGC/geographic correspondence |
| Small-map selection | LGU × fiscal year × boundary version | Approved `LGU_MAP_MATCH`, `MAP_AREA`; no selectable shape for unmatched places |
| Optional PDF report payload | Selected track × geography × paired periods × filter and data version | Same validated profile and action queue as the dashboard, including rule version and suppressed actions; generated on request |

## Validation gates

- Confirm uniqueness of `(school_year, school_id)` and `(lgu_key, fiscal_year)` after source normalization. If a key is not unique, retain source-row identifiers and resolve the cause before aggregation.
- Reconcile enrollment grade sums with any published source totals and compare coverage across years. Review all nine supplied school-year files before enabling their per-learner measures.
- Check every crosswalk match and publish unmatched/ambiguous counts for each source and year.
- Detect school-ID changes, school relocations, annex changes, and administrative boundary changes before longitudinal analysis.
- Prespecify the minimum matched eligible Grade 6 school coverage, test-taker count, and peer size before enabling a municipality learning-based action; label every municipal MPS as observed tested schools even when it passes. If inadequate, show a data-verification prompt and suppress the learning-based action.
- Keep per-learner measures disabled for LGU-years without a verified enrollment match. Keep per-capita measures disabled until the supplied population workbooks are validated and joined compatibly.
- Validate municipal SAE (2023 workbook: 2018/2021/2023) PSGC correspondence and reliability before publishing poverty-group comparisons; reproduce the prototype ₱547 vs ₱120 per-learner quintile medians in the pipeline before citing them.
- Reconcile SY 2021–22 regional learner sums to included school records and verify region mapping; exclude regional NAT national totals. The regional cohort is all 17 regions with published Grade 6 SY 2021–22.
- Verify the regional GAA subset and separately report Central/Nationwide amounts; do not present appropriations as expenditure or merge them with SEF.
- Disable municipality-level NAT outside CAR and Regions I, III, VIII, IX; it enters fairness only where the NAT gate passes, and its weight is never redistributed for municipalities without NAT. Where matching or coverage is inadequate within them, retain any supportable school observations but suppress a municipality-level learning action.
- Verify the FY 2023/SY 2023–24 municipal and FY 2021/SY 2021–22 regional pairings, distinct funding measures, peer cohorts, rule versions, and suppression reasons in every dashboard result and PDF. No forecast or cross-track rank may enter the output.
- If the optional indicator heatmap is enabled, reconcile every cell to the peer table and show insufficient coverage as missing/suppressed, never as a low score. The heatmap needs no additional source entity or geographic boundary asset.
- Confirm an optional PDF's values, source versions, and filter state match the dashboard; PDF generation cannot be a dependency of basic dashboard use.
- Record source versions and update dates so each chart can be reproduced.
- Validate boundary source rights, area identifiers, topology, and validity periods. Report mapped, unmatched, and obsolete LGUs by year; compare every map value with its peer-table row.

## Source files reviewed for this model

- Fiscal CSV headers: `data/LGF/SEF/lgu_sef_2009_2025.csv`, `data/LGF/ARI/lgu_ari_2009_2025.csv`, `data/LGF/SRE/lgu_finance_1992_2025.csv`
- Enrollment README files: `data/External/Enrollment/Enrollment-in-SY-*/.../README.md`; SY 2024–25 CSV structure checked
- Municipal SAE workbooks and SEF-to-PSGC crosswalk: `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` (2018/2021/2023; all 1,612 codes map to PSGC in prototype), `data/External/2018 - 2021 SAE_with PSGC_noHUC.xlsx` (earlier rounds), `data/External/sef_psgc_crosswalk.csv`; analytical joins still require pipeline validation
- Assessment CSV headers: `data/External/.../nat_2023-24_selected.csv`, `ellna_2023-24_selected.csv`, `crla_2025-26_selected.csv`
- Existing dictionaries: `docs/DATA_DICTIONARY_SEF.md`, `docs/DATA_DICTIONARY_ARI.md`, `docs/SRE_DATA_DICTIONARY.md`, `docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`
- Regional sources: `data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.csv`, `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv`; regional public learner counts are derived from validated school files
