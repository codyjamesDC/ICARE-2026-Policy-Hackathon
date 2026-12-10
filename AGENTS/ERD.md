# EDU-MONEYTOR: Provisional Data Model

**Version:** 1.2 (aligned to PRD v1.2)
**Date:** 7 December 2026
**Companions:** [PRD.md](PRD.md) · [UI/UX plan](UX.md)

This model supports EDU-MONEYTOR. It flags LGUs on three gaps:
- **Spending:** spending-to-collection ratio over FY 2019–2025.
- **Traceability:** General Administration + Others as a share of spending.
- **Need:** need (75% poverty 2023 + 25% crowding, SY 2024–25; regions add low literacy 2024) minus SEF spending per public learner (FY 2022–2024 average), ranked within peer groups.

Every LGU is placed in one **action group** (PRD §6.5). Results are shown on an **interactive Philippine map** (click a region or a city/municipality) alongside ranked tables and search.

There are **two geographic levels only**:
- **LGU:** every LGU in the SEF panel, identified by its 10-digit PSGC code. Each type (municipality, component city, HUC, province government) is scored within its own peer group.
- **Region:** 18 regions including NIR. Holds aggregates of city and municipal results, the regional Need gap and context.

There is no province, district or barangay analysis level.

Risk scores, Need gaps, action groups and action prompts are **derived, versioned results** with weights, thresholds and evidence. They are never source observations or automatic funding decisions. The rule simulator is future work and has no entity in this release.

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
        string source_row_refs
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
        decimal sef_per_learner_php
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
        int min_valid_years
        decimal need_gap_threshold
        string need_weights
        string rules_text
    }
    NEED_GAP_RESULT {
        string geography_key PK
        string rule_version PK, FK
        string setting_key PK
        string geography_level
        decimal poverty_pct_rank
        decimal crowding_pct_rank
        decimal low_literacy_pct_rank
        decimal need_score
        decimal sef_per_learner_php
        int sef_valid_years
        decimal resource_pct_rank
        decimal need_gap
        boolean crowding_alert
    }
    RISK_RESULT {
        string psgc10 PK, FK
        string rule_version PK, FK
        string setting_key PK
        decimal pooled_ratio
        int low_years
        int years_valid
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
        string action_group
        string secondary_tags
        int rank_in_group
    }
    REGIONAL_SUMMARY {
        string region_code PK, FK
        string rule_version PK, FK
        string setting_key PK
        decimal pooled_ratio
        decimal pct_chronic
        decimal untraceable_share_pooled
        decimal gap_php_total
        decimal median_risk
        string action_group_counts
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
    REGION ||--o{ REGIONAL_SUMMARY : summarized_as
    PEER_GROUP ||--o{ LGU : groups
    LGU ||--o{ LGU_NAME_CROSSWALK : resolves
    LGU ||--o{ SEF_ANNUAL : reports
    FISCAL_YEAR ||--o{ SEF_ANNUAL : contains
    LGU ||--o{ SRE_SEF_CHECK : validated_by
    LGU ||--o{ LGU_ENROLMENT : hosts
    LGU ||--o{ RISK_RESULT : scored_as
    RULE_SHEET ||--o{ RISK_RESULT : parameterizes
    RULE_SHEET ||--o{ NEED_GAP_RESULT : parameterizes
    RULE_SHEET ||--o{ REGIONAL_SUMMARY : parameterizes
    LGU ||--o{ ACTION_PROMPT : prompts
    RULE_SHEET ||--o{ ACTION_PROMPT : defines
    MAP_AREA }o--o| LGU : shapes
    MAP_AREA }o--o| REGION : shapes
```

### Notes on the entities

**`POVERTY_OBSERVATION`** is unconnected in the diagram because its geography can be an LGU or a region.
- Cities and municipalities use the 2023 municipal SAE, mapped to PSGC through the correspondence code.
- HUCs and independent cities use the PSA 2023 HUC series.
- Regions use the PSA 2023 regional series, which includes NIR.
- Province governments get no poverty value at LGU level, so the Need gap is not available for them.
- Estimates are never copied across levels or interpolated.

**`NEED_GAP_RESULT`** is keyed by geography (an LGU PSGC code or a region code) and level, because the Need gap exists at both levels:
- **LGU:** need = 0.75 poverty + 0.25 crowding, as percentiles within the peer group.
- **Region:** need = 0.50 poverty + 0.25 crowding + 0.25 low literacy, as percentiles across the 18 regions.
- **Resource:** `sef_per_learner_php` is SEF total spending ÷ public learners, averaged over FY 2022–2024, using valid years only. It needs at least 2 valid years; otherwise the result is "insufficient data" and nothing is imputed.
- `need_gap = need_score − resource_pct_rank`.
- `crowding_alert` = top quarter of learners per school within the peer group. It is reported separately and never changes the gap's sign.

**`REGIONAL_CONTEXT`** holds region-only values:
- FLEMMS 2024 functional literacy (population aged 10–64);
- 2023 regional poverty;
- learners per school;
- city+municipal SEF per learner;
- FY 2024 GAA per learner, with `nir_status` recording the VI + VII + NIR rule.

These values are never joined to an LGU as its own value.

**`MAP_AREA`** holds simplified PSGC-keyed shapes from faeldon/philippines-json-maps (PSGC 3Q 2026, MIT) for the interactive map.
- **Region shapes** (18, including NIR) are clickable and open the regional profile (`REGIONAL_SUMMARY` + `REGIONAL_CONTEXT` + the regional `NEED_GAP_RESULT`).
- **City/municipality shapes** are clickable and open the LGU profile.
- Province governments have no separate shape (their area overlaps their towns), so they are reached through search and the table.
- LGUs without a matched shape stay reachable through search.

**`RISK_RESULT`** carries both the ranking and the typology:
- `action_group` is one of: priority review, technical assistance, national support candidate, reporting fix, insufficient data, no major flag (PRD §6.5, checked in that order).
- `secondary_tags` lists extra issues (untraceable, crowding alert, robust flag, unusual year).
- `rank_in_group` orders LGUs within their group.

**`RISK_RESULT`, `NEED_GAP_RESULT`, `REGIONAL_SUMMARY` and `ACTION_PROMPT`** are derived per rule version × setting (weights, T, K, window). The API recomputes them on request. They are stored only as pre-computed defaults and never treated as source facts.

**`SEF_BUDGET_EXECUTION`** (approved budgets, obligations, disbursements, balances) is a future entity. It is not supplied, so true budget utilization cannot be computed, and the product uses the spending-to-collection ratio.

### UI/UX planning impact (10 December 2026)

The proposed 2D/3D switch changes how existing `MAP_AREA`, `RISK_RESULT`, `NEED_GAP_RESULT`, and `REGIONAL_SUMMARY` values are displayed. A 3D height represents one selected continuous indicator and does not create a new observation or alter its calculation. Light/dark mode and “View as” presets likewise change presentation, not the entities or scoring. The planned one-LGU HTML report reads the same versioned profile values and active settings and is printed by the browser; it does not require a stored `REPORT` entity.

No new entity is proposed for these presentation features. If “tracking” later means recording staff follow-up actions, define the responsible users, case status, event history, document references, and access rules with an agency partner before extending this ERD. The current `ACTION_PROMPT` is a derived recommendation, not a record of an action taken.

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
| `REGIONAL_CONTEXT` | Region × reference year | FLEMMS 2024, PSA poverty 2023, enrolment, SEF, BetterGov DepEd GAA FY 2024 |
| `MAP_AREA` | Area × boundary version | faeldon/philippines-json-maps (PSGC 3Q 2026, MIT) |
| `RULE_SHEET` | One version of weights / T / K / window / coverage / Need-gap settings / rules | `config/rules.v1.json` (PRD §6–7) |
| `NEED_GAP_RESULT` | Geography × rule version × setting | Derived (PRD §6.3.1) |
| `RISK_RESULT` | LGU × rule version × setting | Derived (PRD §6.1–6.5) |
| `REGIONAL_SUMMARY` | Region × rule version × setting | Derived (PRD §6.6) |
| `ACTION_PROMPT` | LGU × rule version × setting × rule | Derived (PRD §7.5) |

## Transformation and join rules

1. **Preserve source rows.** Raw files are never overwritten. Transformations write to `outputs/` with source-row references.
2. **Normalize SEF.**
   - Split by `source_sheet`, then merge on (fiscal year, province, LGU name, **LGU type**).
   - Report duplicate counts with and without LGU type. The 99 "duplicates" without type are distinct LGUs that share a name and are **not dropped**.
   - Spending = `Total Expenditures`; never also sum the category columns.
3. **Flag reporting status.** Zero or missing collections, and zero spending with positive collections, are marked as possible non-reporting. These years are excluded from ratio scoring and trigger a data-verification prompt.
4. **Resolve LGU identity.**
   - Link SEF names to PSGC only through the reviewed crosswalk.
   - Where one PSGC code carries two SEF names in different years (cityhood), sum by PSGC and year after verifying there is no overlap.
   - Report matched, excluded and unmatched counts.
5. **Assign type, income class and region** from PSGC 3Q 2026:
   - HUC = city class HUC; other cities are component cities.
   - Income class falls back to ARI when blank.
   - The region is the current PSGC region, so Negros Occidental, Negros Oriental and Siquijor LGUs belong to NIR.
6. **Build peer groups.** LGU type × income class. Groups smaller than 15 are merged with the adjacent income class, and the merge is recorded in `PEER_GROUP.merge_note` and the rule sheet.
7. **Apply the coverage rule.** An LGU needs **at least 5 of 7** valid FY 2019–2025 years to receive a spending score, a `chronic` flag or an action group. Low years are counted only among valid years. Fewer valid years means *insufficient coverage* and the "Insufficient data" group.
8. **Join need inputs to cities and municipalities only.**
   - Poverty comes from the SAE (City/Mun correspondence codes only) or the HUC series.
   - Enrolment is linked through the reviewed enrolment crosswalk: Manila districts roll up to the City of Manila, and Maguindanao resolves to del Norte / del Sur.
   - SEF per learner = FY 2022–2024 average spending ÷ SY 2024–25 public learners, with at least 2 valid years.
   - Report unmatched places and learners.
9. **Validate against SRE.** Compare SEF collections with SRE `Real Property Tax | Special Education Fund` by LGU-year and report the agreement rate.
10. **Build regional context.**
    - Exclude `PHL` rows.
    - Map source region labels to PSGC codes (e.g. "Region IV-B" → MIMAROPA, "CARAGA" → Region XIII).
    - Use only the DepEd OSEC GAA subset and keep Central/Nationwide separate.
    - FY 2024 GAA has no NIR tag, so VI + VII + NIR share one combined GAA-per-learner value and amounts are never split.
11. **Aggregate to regions** from city and municipal `RISK_RESULT` rows only. Province governments are reported in a separate regional table, never added in.
12. **Derive results only from a `RULE_SHEET`.**
    - Window metrics, the Need gap, peer percentiles and the risk score follow PRD §6.1–6.4.
    - Robust flags compare the current setting with the **five** sensitivity settings (PRD §6.4).
    - Action groups follow PRD §6.5; action prompts follow PRD §7.5.
    - Every result stores its rule version and setting.
13. **Join map areas on PSGC.** Report LGUs and regions with and without a shape. A click on a shape resolves to the same profile record that search and the table use.
14. **Keep the two levels separate.** Regional and LGU results are never ranked together. Province governments are never ranked against cities or municipalities, since each type is ranked within its own peer group.

## Validation gates

- 0 duplicate SEF keys when keyed with LGU type; SEF totals reconcile with no double counting.
- Every join reports matched, excluded and unmatched counts: SEF → PSGC, SAE → PSGC, enrolment → PSGC, regional context, map shapes.
- The SRE agreement rate is reported in the coverage panel.
- Metrics match a hand calculation for 3 sample LGUs (one HUC, one with zero collections).
- Missing components are never imputed. An LGU with fewer than 5 of 7 valid years gets no spending score, no `chronic` flag and no action group, and is shown as "insufficient data" with its coverage.
- Every scorable LGU is in exactly one action group, and group counts match the table and the map.
- Poverty CV > 20% is flagged and tested in the sensitivity setting that excludes it.
- Province governments are never summed with their municipalities and never shaded on the city/municipality map layer.
- Regional literacy and poverty never appear as an LGU's own value.
- Map values equal table values, and every map click opens the same profile as search.
- Every displayed value carries its source, unit, level and period; missing values are distinct from low values.
- The wording rules (PRD §2) hold in every label, export and document.
