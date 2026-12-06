# DepEd Basic Education Budget Transparency DSS — Provisional Data Model

**Version:** 0.4
**Date:** 6 December 2026  
**Companion:** [PRD.md](PRD.md)

This model supports three views: My LGU's Education Funds, Compare LGUs, and Education Context. Its education scope is DepEd public Kindergarten through Grade 12. LGU fiscal, poverty, and other SEF categories provide context, with clear labels. A separate geographic-area entity supports map navigation and comparison without treating a province government as the sum of component governments. Source files and map boundaries have not yet been fully reconciled, so proposed keys and relationships are subject to validation.

## Conceptual ERD

```mermaid
erDiagram
    LGU {
        string lgu_key PK
        string region
        string province
        string municipality_or_city
        string lgu_type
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
    LGU_POVERTY_OBSERVATION {
        string geography_key PK
        int survey_year PK
        string geography_level
        decimal poverty_incidence_pct
        decimal estimate_cv_pct
        string source_version
    }

    LGU ||--o{ SEF_ANNUAL : reports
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

`LGU_POVERTY_OBSERVATION` is intentionally unconnected in the diagram. The supplied poverty file includes regions, provinces, highly urbanized cities, and NCR districts, but no municipal observations. A vetted geography-specific crosswalk and matching analytical level are required before it can be joined to an LGU or region view.

`MAP_AREA` is a versioned geographic shape or area reference, not a fiscal unit. `LGU_MAP_MATCH` records reviewed, period-compatible matches and allows boundary vintages to change without altering fiscal records. A map value requires exactly one approved match for the LGU, fiscal year, and chosen boundary version. Region areas may be available for navigation without any region-government fiscal record. The boundary asset's source, permitted use, version, and effective dates must be recorded before the map is enabled. `geometry_ref` points to a validated geometry asset; shapes are not inferred from fiscal names.

`SEF_BUDGET_EXECUTION`, `SCHOOL_RESOURCE_RECORD`, and `SCHOOL_ALLOCATION` are future entities. The supplied files reviewed so far do not establish approved budgets, obligations, disbursements, school equipment, or allocations to individual schools. They must remain empty and unavailable in the product until official compatible records are obtained and validated.

## Entity grains and source mapping

| Entity | Grain / key | Source | Purpose |
|---|---|---|---|
| `LGU` | One government unit per geography version | Derived from fiscal and enrollment place names | Stable join target; distinguishes province, city, and municipality governments |
| `MAP_AREA` | One geographic area per boundary version and validity period | Future permitted Philippine administrative-boundary asset | Map shape, level, parent area, and provenance; no fiscal amount is stored here |
| `LGU_MAP_MATCH` | LGU × map area × validity period | Reviewed join between fiscal LGUs and boundary asset | Allows an LGU to map to the correct geometry for each fiscal year and boundary version |
| `LGU_NAME_CROSSWALK` | One reviewed source-name mapping per validity period | Fiscal `REGION/PROVINCE/LGU NAME/LGU TYPE`; enrollment `region/province/municipality` | Prevents accidental joins between similarly named places |
| `SEF_ANNUAL` | LGU × fiscal year | `lgu_sef_2009_2025.csv` | Collections and expenditure by category |
| `SEF_BUDGET_EXECUTION` | LGU × fiscal year × documented accounting basis | Future official budget and execution records | True budget utilization, if comparable stages and denominators are present |
| `ARI_ANNUAL` | LGU × fiscal year | `lgu_ari_2009_2025.csv` | Revenue capacity and transfer context |
| `SRE_ANNUAL` | LGU × fiscal year | `lgu_finance_1992_2025.csv` | Total and broad sectoral expenditure context |
| `SCHOOL_YEAR_RECORD` | School ID × school year, if unique after validation | Nine `enrollment_YYYY-YY.csv` files, SY 2017–18 through 2025–26 | School location, sector, management, and grade-level enrollment |
| `SCHOOL_RESOURCE_RECORD` | School × school year × resource type | Future official school inventory | Context on equipment and facilities |
| `SCHOOL_ALLOCATION` | One documented allocation decision | Future official LGU-to-school allocation records | Trace allocation amounts to recipient schools, if available |
| `ASSESSMENT_OBSERVATION` | One source assessment row or explicitly defined result measure | NAT Grade 6 and ELLNA SY 2023–24; CRLA SY 2025–26 | Selected-school learning outcomes |
| `FISCAL_SCHOOL_YEAR_ALIGNMENT` | Fiscal year × school year × analytical rule | Product-defined and documented | Makes the fiscal/school-year pairing explicit |
| `LGU_POVERTY_OBSERVATION` | Source geography × survey year | PSA poverty files, 2018, 2021, 2023 | Contextual need measure at a compatible geographic level |

## Required transformation and join rules

1. **Preserve source rows.** Store source filename, row number, version, and extraction date in staging tables. Never overwrite the original files.
2. **Normalize SEF sheets.** The SEF file stacks `Income` and `Expenditures` rows. Separate them using `source_sheet`, validate one intended record of each type per LGU-year, and only then assemble `SEF_ANNUAL`. Sum mutually exclusive expenditure leaves; do not add parent totals to their children.
3. **Resolve fiscal geography.** Derive `lgu_key` from a reviewed crosswalk that includes region, province, locality, LGU type, and applicable boundary period. Reject ambiguous or unmatched names from analytical joins and report their counts.
4. **Build school-year records.** Preserve school ID as text to retain leading zeros. Calculate enrollment from the documented grade/sex fields; distinguish missing values from zero. Filter to `sector == "Public"` and the observed DepEd management value for that year. The inspected SY 2024–25 CSV uses `school_management == "DepEd"`, while its README says `DepEd Managed`.
5. **Aggregate learners to LGUs.** Join school location to `lgu_key` using a reviewed locality crosswalk. Sum enrollment only after verifying unique school-year records, school sector, management, and complete grade cells. School location represents where learners attend, not necessarily their residence.
6. **Join assessments through school-year records.** Match on both `school_id` and school year, then check region/division concordance. Do not assume one assessment row per school; CRLA may have language-specific rows. Report selected-school coverage and test-taker counts; neither equals total enrollment.
7. **Align time explicitly.** Fiscal years and school years are different periods. Select and document an alignment rule per analysis, and show both labels in the interface. Do not silently assign SY 2023–24 to FY 2023 or FY 2024.
8. **Keep fiscal measures distinct.** SEF elementary and secondary expenditure are the identifiable basic education categories. Broad SRE education spending and total SEF spending may include other levels or programs. Do not sum SEF and SRE without proving they are non-overlapping.
9. **Join poverty only at its measured level.** Province and HUC poverty estimates cannot be copied onto ordinary municipalities. Do not sum province-government and component-city fiscal records as though they were one government. Regional aggregation requires separate coverage and double-counting checks.
10. **Separate accounting stages.** SEF collections, approved available budget, obligations, disbursements, and expenditure are distinct measures. The currently supplied SEF file does not support a true budget utilization or idle-funds calculation. Spending greater than current-year collections can reflect prior balances.
11. **Treat outcomes as context.** Enrollment and assessment results can be displayed alongside LGU finance after valid geographic and temporal joins. They do not establish that LGU spending caused a score or enrollment level. School-level spending and equipment claims require the future entities above.
12. **Join map areas explicitly.** Match the LGU government to a boundary area at the correct level and validity period through `LGU_MAP_MATCH`. Require one approved match per mapped LGU-year and boundary version; suppress ambiguous, unmatched, or obsolete shapes and report their counts. Map a province-government record to its province area only with that label; do not sum or merge its value with component-city or municipality-government records. Keep map layers by government level and fiscal year.

## Analytical outputs

| Output | Grain | Required inputs |
|---|---|
| LGU fiscal profile | LGU × fiscal year | `SEF_ANNUAL`, optionally `ARI_ANNUAL` and `SRE_ANNUAL` |
| Verified budget utilization | LGU × fiscal year × accounting basis | `SEF_BUDGET_EXECUTION`, only after official source and denominator validation |
| LGU enrollment profile | LGU × school year | Validated `SCHOOL_YEAR_RECORD` rows |
| Per-learner fiscal profile | LGU × documented fiscal/school-year pair | Fiscal profile, enrollment profile, `FISCAL_SCHOOL_YEAR_ALIGNMENT` |
| School assessment profile | School × school year × assessment | Matched `ASSESSMENT_OBSERVATION` and `SCHOOL_YEAR_RECORD` |
| Compatible poverty overlay | Province/HUC or region × survey year | PSA poverty observations plus reviewed geographic aggregation |
| Map-ready LGU comparison | LGU × fiscal year × indicator × boundary version | Validated fiscal profile, approved `LGU_MAP_MATCH`, `MAP_AREA`; no value for unmatched shapes |

## Validation gates

- Confirm uniqueness of `(school_year, school_id)` and `(lgu_key, fiscal_year)` after source normalization. If a key is not unique, retain source-row identifiers and resolve the cause before aggregation.
- Reconcile enrollment grade sums with any published source totals and compare coverage across years. The SY 2024–25 file alone has been structurally checked; the other eight files still need validation.
- Check every crosswalk match and publish unmatched/ambiguous counts for each source and year.
- Detect school-ID changes, school relocations, annex changes, and administrative boundary changes before longitudinal analysis.
- Assess whether assessment schools are representative enough for any LGU-level result; otherwise keep results at school or division level.
- Keep per-learner measures disabled for LGU-years without a verified enrollment match. Keep per-capita measures disabled until a compatible population source is integrated.
- Record source versions and update dates so each chart can be reproduced.
- Validate boundary source rights, area identifiers, topology, and validity periods. Report mapped, unmatched, and obsolete LGUs by year; compare every map value with its peer-table row.

## Source files reviewed for this model

- Fiscal CSV headers: `data/LGF/SEF/lgu_sef_2009_2025.csv`, `data/LGF/ARI/lgu_ari_2009_2025.csv`, `data/LGF/SRE/lgu_finance_1992_2025.csv`
- Enrollment README files: `data/External/Enrollment/Enrollment-in-SY-*/.../README.md`; SY 2024–25 CSV structure checked
- Assessment CSV headers: `data/External/.../nat_2023-24_selected.csv`, `ellna_2023-24_selected.csv`, `crla_2025-26_selected.csv`
- Existing dictionaries: `docs/DATA_DICTIONARY_SEF.md`, `docs/DATA_DICTIONARY_ARI.md`, `docs/SRE_DATA_DICTIONARY.md`, `docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`
