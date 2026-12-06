# SEF Watch: Provisional Data Model

**Version:** 1.0 (aligned to PRD v1.0)
**Date:** 6 December 2026
**Companion:** [PRD.md](PRD.md)

This model supports SEF Watch, which flags LGUs on three gaps:
- **Spending:** spending-to-collection ratio over FY 2019–2025.
- **Traceability:** General Administration + Others as a share of spending.
- **Need:** 2023 poverty and SY 2024–25 learners per school.

There are **two geographic levels only**:
- **LGU:** every LGU in the SEF panel, identified by its 10-digit PSGC code. Each type (municipality, component city, HUC, province government) is scored within its own peer group.
- **Region:** 18 regions including NIR. Holds aggregates of city and municipal results plus context.

There is no province, district or barangay analysis level. Risk scores, simulator results and action prompts are **derived, versioned results** with weights, thresholds and evidence. They are never source observations or automatic funding decisions.

## Conceptual ERD

```mermaid
erDiagram
    REGION {
        string region_code PK
        string region_name
        date valid_from
        string predecessor_regions
    }
    LGU {
        string psgc10 PK
        string region_code FK
        string name
        string province_name
        string lgu_type
        string income_class
        string peer_group FK
        string geography_version
    }
    PEER_GROUP {
        string peer_group PK
        string lgu_type
        string income_classes
        int size
        string merge_note
    }
    LGU_NAME_CROSSWALK {
        string source_system PK
        string source_province PK
        string source_name PK
        string source_lgu_type PK
        string psgc10 FK
        string match_method
        string reviewed_by
    }
    FISCAL_YEAR {
        int fiscal_year PK
    }
    SEF_ANNUAL {
        string psgc10 PK, FK
        int fiscal_year PK, FK
        decimal collections_php
        decimal total_spending_php
        decimal general_admin_php
        decimal others_php
        decimal elementary_php
        decimal secondary_php
        decimal other_categories_php
        string reporting_status
        string source_version
    }
    SRE_SEF_CHECK {
        string psgc10 PK, FK
        int fiscal_year PK, FK
        decimal sre_rpt_sef_php
        boolean agrees_within_1pct
    }
    POVERTY_OBSERVATION {
        string geography_key PK
        int survey_year PK
        string geography_level
        decimal poverty_incidence_pct
        decimal estimate_cv_pct
        string source_series
    }
    LGU_ENROLMENT {
        string psgc10 PK, FK
        string school_year PK
        int public_learners
        int public_schools
        string match_method
    }
    REGIONAL_CONTEXT {
        string region_code PK, FK
        int reference_year PK
        decimal functional_literacy_pct
        decimal poverty_pct
        decimal learners_per_school
        decimal gaa_per_learner_php
        string nir_status
    }
    MAP_AREA {
        string map_area_key PK
        string geography_level
        string psgc_code
        string boundary_version
        string geometry_ref
    }
    RULE_SHEET {
        string rule_version PK
        string weights
        decimal threshold_T
        int low_years_K
        string window
        string rules_text
    }
    RISK_RESULT {
        string psgc10 PK, FK
        string rule_version PK, FK
        string setting_key PK
        decimal pooled_ratio
        int low_years
        boolean chronic
        decimal gap_php_total
        decimal untraceable_share_pooled
        decimal volatility
        decimal S
        decimal T
        decimal N
        decimal V
        decimal risk
        int rank
        boolean robust_flag
        int years_valid
    }
    ACTION_PROMPT {
        string psgc10 PK, FK
        string rule_version PK, FK
        string setting_key PK
        string rule PK
        string condition_text
        string follow_up
        string suppression_reason
    }

    REGION ||--o{ LGU : contains
    REGION ||--o{ REGIONAL_CONTEXT : has_context
    PEER_GROUP ||--o{ LGU : groups
    LGU ||--o{ LGU_NAME_CROSSWALK : resolves
    LGU ||--o{ SEF_ANNUAL : reports
    FISCAL_YEAR ||--o{ SEF_ANNUAL : contains
    LGU ||--o{ SRE_SEF_CHECK : validated_by
    LGU ||--o{ LGU_ENROLMENT : hosts
    LGU ||--o{ RISK_RESULT : scored_as
    RULE_SHEET ||--o{ RISK_RESULT : parameterizes
    LGU ||--o{ ACTION_PROMPT : prompts
    RULE_SHEET ||--o{ ACTION_PROMPT : defines
    MAP_AREA }o--|| LGU : shapes
    MAP_AREA }o--|| REGION : shapes
```

### Notes on the entities

**`POVERTY_OBSERVATION`** is unconnected in the diagram because its geography can be an LGU or a region.
- Cities and municipalities use the 2023 municipal SAE, mapped to PSGC through the correspondence code.
- HUCs and independent cities use the PSA 2023 HUC series.
- Regions use the PSA 2023 regional series, which includes NIR.
- Province governments get no poverty value at LGU level, so N is not available for them.
- Estimates are never copied across levels or interpolated.

**`REGIONAL_CONTEXT`** holds region-only values: FLEMMS 2024 functional literacy (population aged 10–64), 2023 regional poverty, learners per school, and FY 2024 GAA per learner. These are never joined to an LGU as its own value.

**`MAP_AREA`** holds simplified PSGC-keyed shapes from faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).
- LGU-level shapes exist for cities and municipalities only.
- Province governments have no separate shape and are reached through the table and search.
- Region shapes include NIR.

**`RISK_RESULT` and `ACTION_PROMPT`** are derived per LGU × rule version × setting (weights, T, K, window). The API recomputes them on request. They are stored only as pre-computed defaults and are never treated as source facts.

**`SEF_BUDGET_EXECUTION`** (approved budgets, obligations, disbursements, balances) is a future entity. It is not supplied, so true budget utilization cannot be computed and the product uses the spending-to-collection ratio.

## Entity grains and sources

| Entity | Grain / key | Source |
|---|---|---|
| `REGION` | One of 18 regions (PSGC 2-digit) | PSGC 3Q 2026 |
| `LGU` | One LGU (PSGC 10-digit) | PSGC 3Q 2026, restricted to LGUs in the SEF panel |
| `PEER_GROUP` | LGU type × income class (merged to ≥ 15) | Derived from PSGC income class (ARI fallback) |
| `LGU_NAME_CROSSWALK` | One reviewed source-name mapping | `data/External/sef_psgc_crosswalk.csv` + fix tables; enrolment fix table |
| `SEF_ANNUAL` | LGU × fiscal year, FY 2009–2025 | `data/LGF/SEF/lgu_sef_2009_2025.csv` |
| `SRE_SEF_CHECK` | LGU × fiscal year | `data/LGF/SRE/lgu_finance_1992_2025.csv` |
| `POVERTY_OBSERVATION` | Geography × survey year | 2023 municipal SAE workbook; PSA HUC and regional series |
| `LGU_ENROLMENT` | LGU × school year (SY 2024–25) | DepEd enrolment, public schools, aggregated by school location |
| `REGIONAL_CONTEXT` | Region × reference year | FLEMMS 2024, PSA poverty 2023, enrolment, BetterGov DepEd GAA FY 2024 |
| `MAP_AREA` | Area × boundary version | faeldon/philippines-json-maps (PSGC 3Q 2026) |
| `RULE_SHEET` | One version of weights / T / K / window / rules | Product-defined (PRD §6–7) |
| `RISK_RESULT` | LGU × rule version × setting | Derived (PRD §6.1–6.4) |
| `ACTION_PROMPT` | LGU × rule version × setting × rule | Derived (PRD §7.6) |

## Transformation and join rules

1. **Preserve source rows.** Raw files are never overwritten. Transformations write to `outputs/`.
2. **Normalize SEF.**
   - Split by `source_sheet`, then merge on (fiscal year, province, LGU name, **LGU type**).
   - Report duplicate counts with and without LGU type. The 99 "duplicates" without type are distinct LGUs that share a name and are **not dropped**.
   - Spending = `Total Expenditures`; never also sum the category columns.
3. **Flag reporting status.** Zero or missing collections, and zero spending with positive collections, are marked as possible non-reporting. These years are excluded from ratio scoring and trigger a data-verification prompt.
4. **Resolve LGU identity.** Link SEF names to PSGC only through the reviewed crosswalk. Where one PSGC code carries two SEF names in different years (cityhood), sum by PSGC and year after verifying there is no overlap. Report matched, excluded and unmatched counts.
5. **Assign type, income class and region** from PSGC 3Q 2026:
   - HUC = city class HUC; other cities are component cities.
   - Income class falls back to ARI when blank.
   - The region is the current PSGC region, so Negros Occidental, Negros Oriental and Siquijor LGUs belong to NIR.
6. **Build peer groups.** LGU type × income class. Groups smaller than 15 are merged with the adjacent income class, and the merge is recorded in `PEER_GROUP.merge_note` and the rule sheet.
7. **Join need inputs to cities and municipalities only.**
   - Poverty comes from the SAE (City/Mun correspondence codes only) or the HUC series.
   - Enrolment is linked through the reviewed enrolment crosswalk: Manila districts roll up to the City of Manila, and Maguindanao resolves to del Norte / del Sur.
   - Report unmatched places and learners.
8. **Validate against SRE.** Compare SEF collections with SRE `Real Property Tax | Special Education Fund` by LGU-year and report the agreement rate.
9. **Build regional context.**
   - Exclude `PHL` rows.
   - Use only the DepEd OSEC GAA subset and keep Central/Nationwide separate.
   - FY 2024 GAA has no NIR tag, so VI + VII + NIR share one combined GAA-per-learner value and amounts are never split.
10. **Aggregate to regions** from city and municipal `RISK_RESULT` rows only. Province governments are reported in a separate regional table, never added in.
11. **Derive results only from a `RULE_SHEET`.**
    - Window metrics, peer percentiles and the risk score follow PRD §6.1–6.4.
    - Robust flags compare the current setting with the four sensitivity settings (PRD §6.4).
    - Action prompts follow PRD §7.6.
    - Every result stores its rule version and setting.
12. **Keep the two levels separate.** Regional and LGU results are never ranked together. Province governments are never ranked against cities or municipalities, since each type is ranked within its own peer group.

## Validation gates

- 0 duplicate SEF keys when keyed with LGU type; SEF totals reconcile with no double counting.
- Every join reports matched, excluded and unmatched counts (SEF → PSGC, SAE → PSGC, enrolment → PSGC, regional context).
- The SRE agreement rate is reported in the coverage panel.
- Metrics match a hand calculation for 3 sample LGUs (one HUC, one with zero collections).
- Missing components are never imputed; an LGU with fewer than 3 valid years gets no spending score and is marked "insufficient data".
- Poverty CV > 20% is flagged and tested in the sensitivity setting that excludes it.
- Province governments are never shaded on the LGU map layer and never summed with their municipalities.
- Regional literacy and poverty never appear as an LGU's own value.
- Every displayed value carries its source, unit, level and period; missing values are distinct from low values.
- The wording rules (PRD §2) hold in every label, export and document.
