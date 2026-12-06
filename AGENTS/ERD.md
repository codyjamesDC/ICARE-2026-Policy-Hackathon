# DepEd Basic Education SEF Fairness Dashboard: Provisional Data Model

**Version:** 0.8 (aligned to PRD v0.10)
**Date:** 6 December 2026
**Companion:** [PRD.md](PRD.md)

This model supports a map-based dashboard (PRD v0.10) with two geographic levels, demonstrated on a **2024 data snapshot**, plus an optional generated PDF.

**Snapshot periods**

| Data | Period |
|---|---|
| LGU SEF | FY 2024 |
| DepEd GAA appropriations | FY 2024 |
| Public enrolment | SY 2024–25 |
| Functional literacy (PSA FLEMMS) | 2024 |
| Poverty | 2023 (latest round, labeled) |

**Levels**

- **Municipal:** all cities and municipalities. SEF, public enrolment and schools, and 2023 municipal poverty.
- **Regional:** all 18 regions, including the Negros Island Region (NIR). Adds 2024 functional literacy, 2023 official regional poverty, city+municipal SEF and FY 2024 region-tagged DepEd GAA.

**Rules**

- **NAT and other school assessments are not used.**
- Funding streams remain separate.
- The two levels are never ranked together.
- Fairness results and decision signals are derived, versioned results with weights, evidence and suppression reasons. They are not source observations or automatic funding decisions.
- The PDF is rendered from the same result as the dashboard and is not a stored entity.
- `MAP_AREA` supports the zoomable map.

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
        date valid_from
        string predecessor_regions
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
        string reporting_status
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
        int public_school_count
        string source_version
    }
    REGIONAL_DEPED_GAA {
        string region_key PK, FK
        int fiscal_year PK, FK
        string department_code
        string agency_code
        decimal gaa_appropriation_php
        string source_region_tag
        string nir_status
        string source_version
    }
    REGIONAL_LITERACY_OBSERVATION {
        string region_key PK, FK
        int survey_year PK
        string literacy_type PK
        string sex PK
        decimal literacy_rate_pct
        string population_definition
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
        decimal estimate_se
        string source_version
    }

    LGU ||--o{ SEF_ANNUAL : reports
    REGION ||--o{ LGU : contains
    REGION ||--o{ REGION_MAP_MATCH : matched_to
    MAP_AREA ||--o{ REGION_MAP_MATCH : locates
    REGION ||--o{ REGIONAL_PUBLIC_ENROLLMENT : has_learners
    REGION ||--o{ REGIONAL_DEPED_GAA : has_appropriation
    REGION ||--o{ REGIONAL_LITERACY_OBSERVATION : has_literacy
    SCHOOL_YEAR ||--o{ REGIONAL_PUBLIC_ENROLLMENT : contains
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
    SCHOOL_YEAR_RECORD ||--o{ SCHOOL_RESOURCE_RECORD : records
    SCHOOL_YEAR_RECORD ||--o{ SCHOOL_ALLOCATION : receives
    LGU ||--o{ SCHOOL_ALLOCATION : allocates
    FISCAL_YEAR ||--o{ FISCAL_SCHOOL_YEAR_ALIGNMENT : maps_to
    SCHOOL_YEAR ||--o{ FISCAL_SCHOOL_YEAR_ALIGNMENT : maps_to
```

`POVERTY_OBSERVATION` is intentionally unconnected in the diagram because its source geography can be municipal, HUC, provincial or regional.
- Municipal poverty comes from the 2023 PSA SAE workbook (2018/2021/2023), linked to PSGC through the correspondence code.
- HUC and regional poverty come from the PSA official series. The 2023 regional series includes NIR.
- Aggregate estimates are never copied onto ordinary municipalities.

`REGIONAL_LITERACY_OBSERVATION` holds PSA FLEMMS literacy by region, survey year, type (functional / basic) and sex.
- It measures the **population aged 10–64**, not current pupils.
- It has no municipal counterpart and is never joined to `LGU` as an LGU value.
- The `PHL` national-total row is excluded from regional comparisons.

`REGION` carries `valid_from` and `predecessor_regions` because NIR was created in 2024 from Negros Occidental and Negros Oriental (formerly Regions VI and VII) and Siquijor (formerly Region VII). `REGIONAL_DEPED_GAA.nir_status` records how the FY 2024 GAA, which has no NIR tag, is treated (join rule 15).

`MAP_AREA` is a versioned geographic shape or area reference, not a fiscal unit.
- `LGU_MAP_MATCH` and `REGION_MAP_MATCH` record reviewed, period-compatible matches and let boundary vintages change without altering analytical records.
- A click selects a region or an LGU only through an approved match. A region shape selects region-level analysis; it does not sum LGU government budgets.
- The boundary asset's source, permitted use, version and effective dates must be recorded before enabling the map.
- `geometry_ref` points to a validated geometry asset; shapes are not inferred from fiscal names.

`SEF_BUDGET_EXECUTION`, `SCHOOL_RESOURCE_RECORD` and `SCHOOL_ALLOCATION` are future entities. The supplied files do not establish approved budgets, obligations, disbursements, school equipment or allocations to individual schools. They remain empty and unavailable until official compatible records are obtained and validated.

The school-assessment entity (`ASSESSMENT_OBSERVATION`) and regional NAT entity (`REGIONAL_NAT_OBSERVATION`) from ERD v0.7 are **removed** in v0.8, because PRD v0.10 drops NAT, ELLNA and CRLA.

## Entity grains and source mapping

| Entity | Grain / key | Source | Purpose |
|---|---|---|---|
| `LGU` | One government unit per geography version | PSGC 3Q 2026, with fiscal and enrolment names resolved through crosswalks | Stable join target; distinguishes province, city and municipality governments |
| `REGION` | One administrative region per geography version | PSGC regions, reviewed against DepEd, PSA and BetterGov labels | Regional analysis key (18 regions incl. NIR); excludes national-total and Central/Nationwide pseudo-regions |
| `MAP_AREA` | One geographic area per boundary version and validity period | Permitted administrative-boundary asset (e.g. OCHA HDX COD-AB) | Map shape, level, parent area and provenance; no fiscal amount stored |
| `LGU_MAP_MATCH` | LGU × map area × validity period | Reviewed join between LGUs and boundary asset | Maps an LGU to the correct geometry |
| `REGION_MAP_MATCH` | Region × map area × validity period | Reviewed join; NIR may be dissolved from province shapes | Lets a region shape select the regional analysis |
| `LGU_NAME_CROSSWALK` | One reviewed source-name mapping per validity period | Fiscal `PROVINCE/LGU NAME/LGU TYPE`; enrolment `region/province/municipality` | Prevents accidental joins between similarly named places |
| `SEF_ANNUAL` | LGU × fiscal year | `lgu_sef_2009_2025.csv` | Collections and expenditure by category; `reporting_status` separates true zero from non-reporting |
| `SEF_BUDGET_EXECUTION` | LGU × fiscal year × accounting basis | Future official records | True budget utilization, if available |
| `ARI_ANNUAL` | LGU × fiscal year | `lgu_ari_2009_2025.csv` | Revenue capacity and transfer context |
| `SRE_ANNUAL` | LGU × fiscal year | `lgu_finance_1992_2025.csv` | Total and broad sectoral expenditure context |
| `SCHOOL_YEAR_RECORD` | School ID × school year, if unique after validation | `enrollment_2024-25.csv` for the snapshot; other years for a later year selector | School location, sector, management and grade-level enrolment |
| `REGIONAL_PUBLIC_ENROLLMENT` | Region × school year | Validated public school enrolment aggregated by school region | Regional learner and school counts; not PSA enrolment rates |
| `REGIONAL_DEPED_GAA` | Region × fiscal year for a validated DepEd agency selection | BetterGov `open_budget_gaa_agency_region_panel_2020_2026.csv` | Region-tagged GAA appropriations, separate from LGU SEF and actual expenditure |
| `REGIONAL_LITERACY_OBSERVATION` | Region × survey year × literacy type × sex | PSA `region_learning_literacy_2013_2024.csv` literacy columns (FLEMMS 2013, 2019, 2024) | Regional learning-outcome criterion (2024 functional literacy) |
| `SCHOOL_RESOURCE_RECORD` | School × school year × resource type | Future official school inventory | Equipment and facilities context |
| `SCHOOL_ALLOCATION` | One documented allocation decision | Future official LGU-to-school records | Trace allocations to schools, if available |
| `FISCAL_SCHOOL_YEAR_ALIGNMENT` | Fiscal year × school year × rule | Product-defined | Makes FY 2024 ↔ SY 2024–25 explicit |
| `POVERTY_OBSERVATION` | Source geography × survey year | 2023 municipal SAE workbook; PSA HUC/province/regional files | Poverty at its measured geography, with CV/SE |

## Required transformation and join rules

1. **Preserve source rows.** Store source filename, row number, version and extraction date in staging tables. Never overwrite the original files.
2. **Normalize SEF sheets.** The SEF file stacks `Income` and `Expenditures` rows. Separate them using `source_sheet`, validate one record of each type per LGU-year, then assemble `SEF_ANNUAL`. Sum mutually exclusive expenditure leaves; do not add parent totals to their children. Flag zero or missing collections for non-reporting review before any per-learner or fairness use.
3. **Resolve fiscal geography.** Derive `lgu_key` from the reviewed crosswalk (region, province, locality, LGU type, period). Reject ambiguous or unmatched names from analytical joins and report their counts.
4. **Build school-year records.** Preserve school ID as text. Calculate enrolment from the documented grade/sex fields; distinguish missing from zero. Filter to `sector == "Public"` and the observed DepEd management value. The SY 2024–25 CSV uses `school_management == "DepEd"`, while its README says `DepEd Managed`.
5. **Aggregate learners to LGUs.** Join school location to `lgu_key` through the reviewed enrolment crosswalk. Sum enrolment and count schools only after verifying unique school-year records. School location is where learners attend, not necessarily where they live.
6. **Align time explicitly.** The snapshot pairs FY 2024 with SY 2024–25, literacy 2024 and poverty 2023. Show every period label in the interface. Never interpolate or project poverty to 2024.
7. **Keep fiscal measures distinct.** SEF elementary and secondary expenditure are the identifiable basic education categories. Do not sum SEF and SRE without proving they don't overlap.
8. **Join poverty only at its measured level.** Map SAE 6-digit codes to 10-digit PSGC through the correspondence code, restricted to City/Mun/SubMun levels. HUCs use the PSA HUC series. Province and regional estimates are never copied onto municipalities. Flag CV > 20%.
9. **Separate accounting stages.** Collections, approved budget, obligations, disbursements and expenditure are distinct measures. Expenditure ÷ collections is a spending-to-collection ratio, not budget utilization.
10. **Treat outcomes as context.** Literacy and enrolment are shown alongside finance after valid joins. They do not establish that spending caused an outcome.
11. **Join map areas explicitly.** Require one approved `LGU_MAP_MATCH` per selectable LGU and boundary version; suppress and report ambiguous, unmatched or obsolete shapes. Never merge province-government values with component LGUs. Search works without the map.
12. **Render the PDF from dashboard results.** The report consumes the exact result object and filter/weight state used on screen. It does not recalculate.
13. **Build regional learners from schools.** Sum validated public K–12 enrolment and school counts by the school's current PSGC region (NIR included).
14. **Assign LGUs to current regions.** Roll up city and municipal SEF using the current PSGC region code, so Negros Occidental, Negros Oriental and Siquijor LGUs belong to NIR. Province-government SEF is reported separately, never summed with component LGUs.
15. **Keep regional appropriations separate, with the NIR rule.**
    - Filter the BetterGov panel to DepEd Office of the Secretary (`department_code == "07"`, `agency_code == "001"`) and validate scope and units.
    - `Central/Nationwide` amounts are disclosed separately and never assigned to a region.
    - **FY 2024 GAA has no NIR tag.** Store `source_region_tag` as published and set `nir_status`. GAA-per-learner comparisons either use Regions VI + VII + NIR as one combined group, or show NIR as "not separately appropriated". Never split VI/VII amounts by assumption.
    - GAA is never summed with SEF or called actual spending.
16. **Store literacy at its measured grain.** Keep FLEMMS values by region, survey year, type and sex, with the population definition (10–64 for functional literacy). Exclude `PHL` from comparisons. Never join regional literacy to an LGU as its own value; municipal profiles may display it only as labeled regional context.
17. **Derive level-specific results.**
    - **Municipal object:** all non-HUC cities and municipalities, with HUCs as a separate peer set. Carries FY 2024 SEF, SY 2024–25 public learners and schools, and 2023 poverty with CV.
    - **Regional object:** all 18 regions. Carries FY 2024 region-tagged GAA with NIR status, FY 2024 city+municipal SEF, SY 2024–25 public learners and schools, 2023 official regional poverty, and 2024 functional literacy.
    - Both carry source versions, rule version, thresholds, evidence, follow-up action and suppression reasons.
    - Never join the two into one ranked cohort.
18. **Compute fairness (PRD §10).** `FAIRNESS_RESULT` is derived per place × level × snapshot × weight setting × method version. It stores:
    - need percentiles and the need index (municipal: poverty + learners per school; regional: + low literacy);
    - resource percentile, fairness gap and quadrant;
    - needs-weighted benchmark, fair-share ratio and top-up;
    - for regions, need with and without literacy.

    System summaries (concentration index with bootstrap CI, Gini) are stored per comparison set. Weights and method version are stored with every row.
19. **Gate action rules before display.** Apply prespecified peer-size, denominator, poverty-reliability, zero-SEF, geographic-match and period rules. Each fired rule prompts a review task:
    - High need with low SEF prompts a national-support review.
    - A region with low literacy and low resources prompts a regional learning-needs review.
    - An unusual spending-to-collection ratio prompts a request for official execution records.

    Store and display inputs and suppression reasons; these are derived outputs, not measured facts.

## Analytical outputs

| Output | Grain | Required inputs |
|---|---|---|
| LGU fiscal profile | LGU × fiscal year | `SEF_ANNUAL`, optionally `ARI_ANNUAL` and `SRE_ANNUAL` |
| Verified budget utilization | LGU × fiscal year × accounting basis | `SEF_BUDGET_EXECUTION`, only after official validation |
| LGU enrolment profile | LGU × school year | Validated `SCHOOL_YEAR_RECORD` rows |
| Municipal profile | City/municipality × FY 2024 / SY 2024–25 / poverty 2023 | `SEF_ANNUAL`, public `SCHOOL_YEAR_RECORD` (learners, schools), municipal `POVERTY_OBSERVATION` 2023, `FISCAL_SCHOOL_YEAR_ALIGNMENT` |
| Regional profile | One of 18 regions × 2024 snapshot | `REGIONAL_PUBLIC_ENROLLMENT`, `REGIONAL_DEPED_GAA` (with NIR status), city+municipal `SEF_ANNUAL` sum (labeled), regional `POVERTY_OBSERVATION` 2023, `REGIONAL_LITERACY_OBSERVATION` 2024 |
| Fairness result (derived) | Place × level × snapshot × weight setting × method version | Municipal or regional profile; need percentiles, need index, gap, quadrant, benchmark, fair-share ratio; regional need with/without literacy; concentration index and Gini per comparison set |
| Evidence-gated action queue (derived view) | Level × geography × snapshot × rule version | One profile and its fairness result, gates, peer reference, source versions, follow-up text and suppression reason; no cross-level ranking |
| Optional indicator heatmap (derived view, later) | Level × geography × indicator × snapshot | Reuses validated peer-table values; missing/suppressed cells are distinct from low values; never mixes levels |
| Poverty overlay | Measured municipal, HUC, province or region × survey year | `POVERTY_OBSERVATION` plus reviewed PSGC correspondence |
| Map selection | LGU or region × boundary version | Approved `LGU_MAP_MATCH` / `REGION_MAP_MATCH`, `MAP_AREA` |
| Optional PDF payload | Selected place × level × snapshot × filter, weights and data version | Same profile, fairness result and action queue as the dashboard; generated on request |

## Validation gates

- Confirm uniqueness of `(school_year, school_id)` and `(lgu_key, fiscal_year)` after normalization. If a key is not unique, retain source-row identifiers and resolve the cause before aggregation.
- Reconcile SY 2024–25 enrolment grade sums with published totals. Validate other school years before enabling the later year selector.
- Check every crosswalk match and publish unmatched/ambiguous counts per source and year.
- Detect school-ID changes, school relocations and boundary changes (including the 2024 NIR creation) before regional or longitudinal analysis.
- Review zero or missing FY 2024 SEF collections (e.g. Hadji Muhtamad, Basilan) for non-reporting before per-learner or fairness use.
- Keep per-learner measures disabled for LGU-years without a verified enrolment match. Keep per-capita measures disabled until population data are validated and joined.
- Validate the 2023 SAE workbook's PSGC correspondence and reliability. Reproduce the 2024-snapshot prototype figures (₱580 vs ₱125 per-learner quintile medians; concentration index +0.45) in the pipeline before citing them.
- Reconcile regional learner sums to included school records; confirm 18 regions with NIR; exclude `PHL` rows from literacy comparisons.
- Verify the regional GAA subset, report Central/Nationwide separately, and confirm the NIR rule is applied in every GAA-per-learner view.
- Confirm that no NAT or other school-assessment value enters any table, view or PDF, and that regional literacy is never stored or shown as an LGU's own value.
- Verify snapshot periods, distinct funding measures, peer cohorts, weights, rule versions and suppression reasons in every result and PDF. No cross-level rank may enter the output.
- If the heatmap is enabled, reconcile every cell to the peer table and show missing/suppressed values distinctly from low values.
- Confirm a PDF's values, source versions, weights and filter state match the dashboard; PDF generation is never required for basic use.
- Record source versions and update dates so each chart can be reproduced.
- Validate boundary source rights, identifiers, topology and validity periods, including NIR. Report mapped, unmatched and obsolete areas; compare every map value with its table row.

## Source files reviewed for this model

- Fiscal CSV headers: `data/LGF/SEF/lgu_sef_2009_2025.csv`, `data/LGF/ARI/lgu_ari_2009_2025.csv`, `data/LGF/SRE/lgu_finance_1992_2025.csv`
- Enrolment: `data/External/Enrollment/Enrollment-in-SY-2024-2025/.../enrollment_2024-25.csv` (uses NIR for Negros Occidental, Negros Oriental and Siquijor) and READMEs for other years
- Municipal SAE workbooks and SEF-to-PSGC crosswalk: `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` (2018/2021/2023; all 1,612 codes map to PSGC in the prototype), `data/External/2018 - 2021 SAE_with PSGC_noHUC.xlsx` (earlier rounds), `data/External/sef_psgc_crosswalk.csv`
- Regional literacy: `data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.csv` (FLEMMS 2024: 18 regions + PHL)
- Regional poverty: `data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.csv` (2023 regional series includes NIR)
- Regional GAA: `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv` (FY 2024 has no NIR tag)
- Dictionaries: `docs/DATA_DICTIONARY_SEF.md`, `docs/DATA_DICTIONARY_ARI.md`, `docs/SRE_DATA_DICTIONARY.md`, `docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
