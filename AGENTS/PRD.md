# Product Requirements Document

**Product:** EDU-MONEYTOR: Following the School Fund
**Version:** 1.3: EDU-MONEYTOR web-app DSS (three-gap SEF accountability method, interactive map, ranked tables)
**Date:** 7 December 2026
**Event:** ICARE 2026 Policy Hackathon, Student Track, "Debugging the Bureaucracy"
**Deadline:** 7 December 2026, 1:30 PM PHT (internal; official cutoff 2:00 PM PHT)

## 1. Product purpose

**One-line idea:** EDU-MONEYTOR is a map-based decision support tool. It flags cities and municipalities where Special Education Fund (SEF) money is **not being spent**, **cannot be traced** to a school level, or **does not reach the learners who need it most**, so DepEd, DILG, COA and Local School Boards know where to look first.

The SEF is a 1% real property tax that LGUs collect for public schools. The BLGF panel (FY 2009–2025) shows three recurring problems:
- a large share of collections is not spent in the same year;
- some LGUs spend well below collections year after year;
- much spending is reported under "General Administration" or "Others", which hides which school level benefits.

Oversight bodies have no simple tool that says which LGUs to review first, or what rule would fix the pattern.

### The three gaps

| Gap | Plain meaning | Measured by |
|---|---|---|
| **Spending gap** | SEF was collected but not spent in the same year, repeatedly | Spending-to-collection ratio over FY 2019–2025; years below threshold; collection–spending gap in PHP |
| **Traceability gap** | SEF was spent, but reports do not say which school level received it | Share of spending under "General Administration" + "Others" |
| **Need gap** | Learners here need the most support, but the least SEF money reaches each of them | Need (75% poverty 2023 + 25% crowding, i.e. public learners per school SY 2024–25; regions also add low functional literacy 2024) minus SEF spending per public learner (FY 2022–2024 average), ranked within peer groups |

EDU-MONEYTOR is decision support only. Every output is a **review prompt**, not a finding of misuse, and never an automatic allocation.

### Goals

- **G1:** Rank LGUs by SEF accountability risk using the three gaps.
- **G2:** Assign every flagged LGU to one **action group** (the typology in section 6.5) so each ranking comes with a recommended follow-up.
- **G3:** Show where repeated low spending sits relative to poverty and school resources.
- **G4:** Be fully reproducible by judges from the public repository.

### Non-goals

- Proving corruption or naming wrongdoing by individuals.
- Measuring the causal effect of SEF on learning outcomes.
- Barangay-level analysis.
- Automatic funding decisions or reallocation.

## 2. Wording rules (mandatory in the UI, API labels, README, PDF and video script)

The SEF data contain collections and expenditures only. There are no approved budgets, obligations or balances. Therefore:

- Say **"spending-to-collection ratio"**, not "budget utilization".
- Say **"collection–spending gap"**, not "idle funds", "unspent budget" or "missing money".
- Say **"flagged for review"** or **"risk indicator"**, never "corrupt", "misuse" or "inefficient".
- Say **"traceability gap"** for General Administration + Others, and never imply that those costs are illegitimate.
- A ratio above 100% can be legitimate, since LGUs can spend carried-over balances. It is never penalized.
- Next to every flag, show: *"Associations and flags do not establish inefficiency or wrongdoing."*

## 3. Users and decisions

| User | Need | Key question |
|---|---|---|
| DILG / DepEd Schools Division Offices | Know which LGUs need follow-up or technical help | Who do we act on first? |
| COA / internal audit | Prioritize limited audit time | Which LGUs show the strongest risk signals? |
| DBM / policymakers | Choose a rule for repeated low spending | What threshold reaches the most pesos with the fewest LGUs flagged? |
| Local School Boards, CSOs, media | Compare their LGU with peers | How does our LGU compare with similar LGUs? |

## 4. Geographic levels

There are only **two levels: Regional and LGU.** This matches the grains of the supplied datasets: the BLGF SEF panel is LGU × year, and the regional context files are region × year. There is no province, district or barangay analysis level.

- **LGU level: every LGU in the SEF panel.** The three-gap risk score is computed here, one row per LGU, identified by its 10-digit PSGC code.
  - LGU types are municipality, component city, HUC and province government. Each type is scored only within its own peer group (section 5.3), so a province government is never compared with a town.
  - Cities, municipalities and HUCs are shaded and clickable on the map. Province governments have no separate shape (their area overlaps their towns), so they, like every LGU, are also reachable through search and the triage table.
  - A province government's SEF is never summed with its municipalities' SEF; they are separate funds.
  - The Need gap (N) uses municipal or HUC poverty and learners per school, so it is not available for province governments.
- **Regional level (zoomed out): all 18 regions, including NIR.** Shows regional aggregates of city and municipal results (section 6.6) plus regional context:
  - 2024 functional literacy;
  - 2023 regional poverty;
  - DepEd GAA per learner, using the NIR rule in section 5.3.

  Regions are never ranked together with LGUs.
- All v0.10 rules continue to apply: PSGC 10-digit identity, NIR assignment by current PSGC region, HUC poverty from the PSA HUC series, no regional literacy copied onto LGUs, and no interpolation of poverty.

## 5. Data

### 5.1 Sources

| Source | Path | Use |
|---|---|---|
| BLGF SEF panel | `data/LGF/SEF/lgu_sef_2009_2025.csv` | Collections, total and category expenditure, LGU × FY 2009–2025 |
| BLGF SRE | `data/LGF/SRE/lgu_finance_1992_2025.csv` | Validation: `Real Property Tax \| Special Education Fund` vs SEF collections |
| PSA PSGC 3Q 2026 | `data/External/PSGC-3Q-2026-Publication-Datafile.xlsx` | Codes, region, city class (HUC), income class |
| SEF → PSGC crosswalk | `data/External/sef_psgc_crosswalk.csv` (+ reviewed fix tables) | Links SEF names to PSGC |
| PSA municipal SAE 2023 | `data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx` | Municipal poverty incidence and CV |
| PSA poverty (HUC, region) | `data/PSA/Poverty/Poverty_Thresholds_Incidence/` | HUC and regional poverty 2023 |
| DepEd enrolment SY 2024–25 | `data/External/Enrollment/.../enrollment_2024-25.csv` | Public learners and schools per city/municipality |
| PSA FLEMMS 2024 | `data/PSA/Education/Regional_Learning_Literacy/` | Regional functional literacy (context) |
| DepEd GAA agency-region panel | `data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv` | Regional DepEd appropriations per learner (context) |
| ARI | `data/LGF/ARI/lgu_ari_2009_2025.csv` | Income-class fallback |
| Map boundaries | `data/External/boundaries/` (faeldon/philippines-json-maps, PSGC 3Q 2026, MIT licence) | Region and city/municipality shapes for the interactive map, joined on PSGC |

Team-supplied outside sources used by the product (PSGC, 2023 SAE, DepEd enrolment and map boundaries) are cited in the README and on charts, and the Organizing Committee is notified with links (HACKATHON_GUIDE §4.1).

### 5.2 Periods

- **Spending and traceability:** the FY 2019–2025 window, year-parameterized. The default reference year is FY 2024.
- **Need gap:** 2023 municipal SAE poverty, SY 2024–25 public learners and schools, and SEF spending per learner averaged over FY 2022–2024 (regions add 2024 functional literacy).
- **Regional context:** literacy 2024, regional poverty 2023, GAA FY 2024.

### 5.3 Data handling

- Split SEF rows by `source_sheet` (`Income` / `Expenditures`), then merge to one row per LGU-year on (fiscal year, province, LGU name, **LGU type**).
  - Keyed this way, the raw file has **0 duplicate keys**.
  - The "99 duplicates per sheet" appear only if LGU type is left out of the key. They are distinct LGUs that share a name (e.g. a province and a city), so they are **not dropped**. The pipeline reports duplicate counts under both keys.
- Collections: `Income | RPT Collections (SEF)`. Spending: `... | Total Expenditures`. The category columns are never also summed.
- Categories:
  - General Administration and Others form the traceability gap.
  - Elementary School and Secondary School form the school share.
  - The other categories are kept for the composition chart.
- **Zero collections** make the ratio undefined, and the row is flagged for non-reporting review. **Zero spending with positive collections** is also flagged as possible non-reporting, and dependent flags are suppressed.
- True zero, missing and non-reporting values are kept distinct.
- Structural breaks are recorded: the 2022 Maguindanao split, 2024 NIR, and the pandemic years 2020–2021.
- Every join reports matched, excluded and unmatched counts. As a validation check, SEF collections are compared with SRE `Real Property Tax | Special Education Fund`, and the agreement rate is reported in the coverage panel.
- **Peer groups:** LGU type (municipality / component city / HUC / province government) × income class (PSGC 3Q 2026, with ARI as fallback). A minimum cohort size of 15 applies. Smaller cohorts are merged with the adjacent income class, and the merge is recorded in the rule sheet.
- **NIR rule:** FY 2024 GAA has no NIR tag. GAA-per-learner comparisons therefore treat Regions VI + VII + NIR as one combined group, or show NIR as "not separately appropriated", and never split amounts.

### 5.4 Reproducible data processing

The Python pipeline uses the BLGF SEF panel as the source of truth for **reported collections, expenditures and categories**. Other datasets provide identity checks, peer attributes or context; they do not replace SEF amounts. Run these stages in order:

1. **Snapshot and profile the source.** Read the SEF CSV without editing it. Record its checksum, source filename, CSV row number, extraction date and pipeline version. Confirm FY 2009–2025 coverage, `source_sheet` values, nominal PHP units, field types, and row counts by year, LGU type and sheet. Stop if required columns are missing or units are unexpected.

2. **Audit source keys and completeness.** Check uniqueness of `(fiscal_year, Region, Province, LGU Name, LGU Type, source_sheet)`. Report the apparent duplicates that arise when `LGU Type` is omitted. Inspect exact duplicates and conflicting records rather than dropping them automatically. Keep missing, reported zero and possible non-reporting as distinct states. Unresolved conflicting keys block publication of the annual table.

3. **Resolve geography.** Apply the reviewed SEF-to-PSGC crosswalk and fix tables. Preserve original place labels, PSGC code, LGU type, region and match method. Keep province governments separate from component governments and check boundary changes. Report matched, excluded, ambiguous and unmatched counts by year. Ambiguous or unmatched units stay in the audit output but cannot enter PSGC-based joins or rankings.

4. **Build annual SEF records.** Split `Income` and `Expenditures`, then join one row from each sheet on the full LGU-year key, including LGU type. Read collections from `Income | RPT Collections (SEF)` and spending from `Expenditures | Total Expenditures`. Preserve General Administration, Others, Elementary, Secondary and all remaining expenditure categories separately. Each `sef_annual` row retains both source-row references and an explicit missing-sheet status. Never add `Total Expenditures` to its category children.

5. **Reconcile and validate.** Compare the sum of mutually exclusive expenditure categories with the reported total, using a documented rounding tolerance. Check negative or nonnumeric amounts, missing sheets, year coverage, duplicate annual keys and SEF-versus-SRE collection agreement. Publish machine-readable exceptions and a coverage report. Unexplained total mismatches or duplicate annual keys block scoring for affected rows; SRE values never replace SEF values.

6. **Derive and publish results.** Calculate section 6.1 metrics for eligible rows, then window metrics for the selected years. Add peer attributes and separately dated poverty, enrolment and regional context through reviewed joins. Calculate peer percentiles, risk, sensitivity, the action typology and action rules from the same versioned metrics. Publish `sef_window`, peer/risk, regional summary and action outputs with source versions, periods, coverage and suppression reasons. Never fill missing context from another geography or year.

**Coverage and interpretation gates:** **Coverage rule (resolved 7 Dec 2026):** an LGU needs **at least 5 of the 7** FY 2019–2025 years with valid collection and spending observations to receive a spending score (S), a `chronic` flag or an action group from section 6.5. Low years are counted only among valid years; missing or non-reporting years are never counted as low or as non-low. LGUs with fewer than 5 valid years are labeled *insufficient coverage*, placed in the "Insufficient data" group, and shown with their coverage (e.g. "4 of 7 years"). A ratio requires collections greater than zero. Positive collections with zero reported spending trigger verification and suppress conclusions that money remained available. The nonnegative `gap_php` in section 6.1 is a same-year arithmetic difference, not a cash balance or an amount available for reallocation.

**Why 5 of 7 (tested 7 Dec 2026):**

| Rule | Eligible LGUs | Chronic | Priority review |
|---|---|---|---|
| ≥ 3 valid years | 1,560 | 257 | 63 |
| **≥ 5 valid years (adopted)** | **1,466** | **257** | **63** |
| All 7 valid years | 1,229 | 229 | 53 |

- Requiring all 7 years would drop about 330 LGUs (20%). They are poorer than average (median poverty 23% vs 18%) and concentrated in BARMM, Eastern Visayas and CAR, which are the places the Need gap is meant to catch. Losing them would bias the tool away from high-need areas.
- At least 3 years is too thin for a 7-year pattern.
- At least 5 years keeps every chronic and priority case found under the looser rule, while still requiring most of the window.
- Gaps in reporting are not hidden: they are surfaced in the "Insufficient data" group as a data-verification task. Incomplete reporting in those regions is itself an accountability finding.

**Release order:** Publish the annual SEF table and quality report first. Enable rankings, typology groups, map layers and regional summaries only after their input gates pass. The API, charts, exports and optional PDF consume the same versioned outputs so every displayed figure traces to source rows and its calculation rule.

## 6. Methods

All methods are rank- or ratio-based, deterministic, computed in Python, and published in the app and PDF. The v0.10 fairness benchmark and concentration index are retired from the main method (at most an optional "Equity context" panel). Its need-versus-resource idea returns in simplified form as the **Need gap** (section 6.3.1).

### 6.1 Per LGU-year metrics

| Metric | Formula |
|---|---|
| `ratio` | spending ÷ collections; undefined if collections ≤ 0 |
| `ratio_capped` | min(ratio, 1.5), used for scoring only |
| `gap_php` | max(collections − spending, 0) |
| `low_year` | ratio < **T** (default 0.60; adjustable) |
| `untraceable_share` | (General Administration + Others) ÷ spending; undefined if spending ≤ 0 |
| `school_share` | (Elementary + Secondary) ÷ spending |

### 6.2 Per-LGU window metrics (FY 2019–2025)

| Metric | Formula |
|---|---|
| `pooled_ratio` | Σ spending ÷ Σ collections over valid years |
| `low_years` | count of `low_year` |
| `chronic` | `low_years ≥ K` (default K = 4) among valid years, and `years_valid ≥ 5` |
| `gap_php_total` | Σ `gap_php` |
| `volatility` | std. dev. of `ratio_capped`; requires ≥ 4 valid years |
| `untraceable_share_pooled` | Σ (GA + Others) ÷ Σ spending |
| `years_valid` | number of years with a defined ratio, shown as coverage ("x of 7"); minimum 5 for scoring |

### 6.3 Component scores

Each score is a percentile within the peer group, oriented so that higher means more risk or need.

- **S (spending):** percentile of −min(`pooled_ratio`, 1.5).
- **T (traceability):** percentile of `untraceable_share_pooled`.
- **N (need gap):** percentile of the Need gap (section 6.3.1) within the peer group. It is not available for province governments.
- **V (volatility):** percentile of `volatility`.

#### 6.3.1 Need gap

**Plain meaning:** learners here need the most support, but the least SEF money reaches each of them.

1. **Need score** (percentiles within the peer group, higher = more need):
   - **LGU:** `Need = 0.75 · poverty_pct + 0.25 · crowding_pct`, where crowding = public learners ÷ public schools (SY 2024–25).
   - **Region:** `Need = 0.50 · poverty_pct + 0.25 · crowding_pct + 0.25 · low_literacy_pct`, where low literacy = −functional literacy 2024 (PSA FLEMMS).
   - The poverty/crowding weight is adjustable with a slider (default 75/25).
2. **SEF reaching learners:** `sef_per_learner` = average of SEF total spending ÷ public learners over FY 2022–2024, using valid years only. At least 2 valid years are required; otherwise the LGU is marked "insufficient data" and no value is imputed. `resource_pct` is its percentile within the peer group.
3. **Need gap** = `Need − resource_pct`, ranging from −1 to 1. A large positive value means high need with little SEF per learner (under-served).
4. **Crowding alert:** a separate flag for LGUs in the top quarter for learners per school within their peer group. It is shown in the profile and on the map, not mixed into the gap's sign.

**Why these choices (tested on the data, 6 Dec 2026):**
- Poverty and crowding move in opposite directions: Spearman −0.22 within peer groups, because poorer towns tend to have smaller schools. An equal-weight average cancels the signal (need vs SEF per learner ρ = −0.14). Poverty-led weighting restores it (75/25: ρ = −0.35; poverty only: ρ = −0.43). The 75/25 and poverty-only gaps rank LGUs almost identically (ρ = 0.98).
- **Total** SEF spending is used, not Elementary + Secondary only. Most LGUs report ₱0 under those categories (median ₱0 per learner), and that reporting problem is already measured by the traceability gap. The school-level amount is shown in the profile as information only.
- A 3-year average keeps the 93 LGUs with no FY 2024 spending from dropping out and smooths unusual years.

**Coverage at the time of testing:** 1,517 of 1,634 cities and municipalities have all inputs. 182 are high need (top quarter) with low SEF per learner (bottom quarter) within peers. Only 7 of the large gaps rely on poverty CV > 20%.

**Cautions shown in the app:**
- It measures **SEF reaching each learner**, not total school funding; DepEd's national budget is larger.
- Learners are counted by school location, and cross-border enrolment can inflate a town's count.
- Literacy is regional only. It is used as a sign of need, never as an effect of spending.

### 6.4 Risk score

`Risk = (w_S·S + w_T·T + w_N·N + w_V·V) / Σ w`, using only the components available for the LGU. A missing component is shown and never imputed.

- **Default weights (team decision, 7 Dec 2026):** S 0.30, T 0.30, N 0.30, V 0.10. They are published, adjustable with sliders, and recomputed in Python through the API.
  - **Why:** the three gaps are the study's three questions (is the fund spent, can it be traced, does it reach need), so they count equally. Volatility is the weakest signal (a swing can be legitimate, e.g. a one-off building project), so it is a small fourth factor that mainly separates near-ties.
  - The weights are a transparent policy judgment, not estimated from data. The defence is the sensitivity check below, and the fact that the action groups (§6.5) are rule-based and do not use the weights.
  - **Tested (7 Dec 2026):** the action groups are identical under 40/30/20/10, 30/30/30/10 and equal weights (0 LGUs change group). 88% of the top-10% list is shared with the earlier 40/30/20/10 default. Pure equal weights (25% each) were not chosen because they place more unflagged LGUs in the top 10% (10 vs 6), driven by volatility.
  - Previous default (v1.0–v1.3): 0.40 / 0.30 / 0.20 / 0.10, carried over from the SEF Watch draft without a documented rationale.
- **Sensitivity:** risk is recomputed under five alternative settings:
  - equal weights;
  - spending-heavy (0.6 / 0.2 / 0.1 / 0.1);
  - traceability-heavy (0.2 / 0.6 / 0.1 / 0.1);
  - default weights with poverty CV > 20% excluded from N;
  - default weights with the Need gap computed from poverty only (no crowding).

  The app reports Spearman rank stability against the default. LGUs in the top 10% under the default and every alternative setting are marked **robust flags** (61 with the 30/30/30/10 default). Stability vs default: equal 0.94, spending-heavy 0.78, traceability-heavy 0.81, CV-excluded 0.98, poverty-only 1.00.

### 6.5 Action typology (core output)

The ranking says **how strongly** an LGU is flagged. The typology says **what kind of problem** it is and **what to do**. Every LGU is placed in exactly one group, checked in this order:

| # | Group | Rule | Recommended action | Count in test (FY 2019–25, T 0.60, K 4) |
|---|---|---|---|---|
| 1 | **Priority review** | `chronic` **and** Need gap ≥ 0.5 | DILG / DepEd division review first: high-need area with repeated low spending relative to collections | 63 |
| 2 | **Technical assistance** | `chronic`, Need gap < 0.5 or not available | Technical assistance to the Local School Board on planning and spending; request approved budget, obligations and balances | 194 |
| 3 | **National support candidate** | Need gap ≥ 0.5, **not** chronic | The LGU spends what it collects, but little SEF reaches each learner. Candidate for DepEd or equalization support; resources, not management, are the likely issue | 169 |
| 4 | **Reporting fix** | Not in groups 1–3, and `untraceable_share_pooled` = 100% (all spending under General Administration + Others) | Require SEF expenditure reporting by school level | 429 |
| 5 | **Insufficient data** | Fewer than 5 of 7 valid years, or possible non-reporting | Data-verification prompt; no group assigned until verified | — |
| 6 | **No major flag** | None of the above | Routine monitoring; compare with peers | 748 |

- **Secondary tags** are shown alongside the group, because an LGU can have more than one issue: untraceable (if in groups 1–3), crowding alert, robust flag, unusual year.
- **Ranking within groups:** each group has its own sorted list.
  - Groups 1–2: by spending score S, then gap PHP.
  - Group 3: by Need gap.
  - Group 4: by total SEF spending (largest untraced amounts first).
- **Thresholds** (T, K, Need gap 0.5) are published in the rule sheet and adjustable in the app. Changing them updates group membership live.
- Labels describe follow-up, not fault. The disclaimer appears beside every group: *"Associations and flags do not establish inefficiency or wrongdoing."*

### 6.6 Regional aggregates (cities and municipalities only)

- pooled spending-to-collection ratio
- % chronic
- pooled untraceable share
- total collection–spending gap
- median risk

Plus the **regional Need gap** (section 6.3.1, including low literacy), ranked across the 18 regions as a descriptive comparison (n = 18).

Context layers: 2024 functional literacy, 2023 regional poverty, learners per school, and GAA per learner (NIR rule applies). Province-government figures appear in a separate table and are never added in.

### 6.7 Supporting methods

- **Modified z-score** `0.6745 (x − median) / MAD` of single-year ratios within the peer cohort. |M| > 3.5 flags an unusual year. It is suppressed when MAD = 0 or the cohort is small.
- **Spearman correlations** for regional context are descriptive only (n = 18, no significance claims).

## 7. Dashboard design

A single page with no tabs, collapsible sections and one shared filter state. **An interactive Philippine map is the main entry point**; the ranked tables, search and profiles sit beside it and share its selection. Tables, map and charts label missing values distinctly and keep the context strip and accessibility rules.

### 7.1 Interactive Philippine map and place finder

- **Zoomed out:** 18 regions, shaded by a selectable regional layer from section 6.6.
- **Zoomed in (LGU level):** cities and municipalities, shaded by a selectable layer. Province governments are reached through search and the triage table:
  - risk score (the default);
  - pooled ratio;
  - % low years;
  - untraceable share;
  - gap PHP;
  - need gap;
  - crowding alert.
- Each level has its own colour scale, and its legend names the level, indicator, unit and period. "Not available" is hatched or grey, never shaded as low.
- **Click a region** to open its regional profile: the region's aggregates (section 6.6), typology group counts, regional Need gap, context (literacy, poverty, learners per school, GAA per learner) and its ranked LGU list. The map then zooms to that region's cities and municipalities.
- **Click a city or municipality** to open its place profile (section 7.4).
- Hovering shows the name, the selected layer's value, unit and period.
- The map, tables and search share one selection: choosing a place in any of them highlights it everywhere.
- Search and filters work without the map, so every LGU (including province governments and places without a shape) stays reachable.

### 7.2 Ranking and typology (the core view)

- **Typology summary** at the top: one card per action group (section 6.5) showing its count and the collection–spending gap it holds. Clicking a card filters the table to that group.
- **Ranked table columns:** rank, LGU, province, region, type, income class, **action group**, secondary tags, risk, S/T/N/V percentiles, pooled ratio, low years, chronic, gap PHP, untraceable share, Need gap, robust flag, coverage.
- Sortable, and filterable by region, province, LGU type, income class and action group.
- CSV export of the displayed rows.

### 7.3 Weights, thresholds and sensitivity

- Four weight sliders, with the defaults shown and a reset button.
- Threshold **T** and low-years **K** as simple settings. Changing them updates chronic flags, the ranking and typology group counts.
- A Spearman rank-stability readout and a robust-flag count.

### 7.4 Place profile

The profile opens from the map, search or any table. It shows, in order:

1. **Header:** name, level, type, income class, peer group and size, **action group and secondary tags**, rank, periods, data version.
2. **Collections vs spending, FY 2009–2025.** The gap area is shaded, the threshold line is drawn and low years are marked. This is the signature chart.
3. **Component breakdown:** S/T/N/V percentiles with their weights and contributions to the risk score.
4. **Spending composition:** General Administration, Others, Elementary, Secondary and the other categories, for the reference year and pooled.
5. **Peer comparison:** pooled ratio and untraceable share against the peer median.
6. **Need gap panel:** need score and its inputs (poverty 2023 with CV flag, learners per school), SEF spending per learner (FY 2022–2024 average) against the peer median, the gap value, the crowding alert, the school-level (Elementary + Secondary) amount as information, and the region's literacy as labeled regional context.
7. **Fired action rules**, sources and calculation details.

### 7.5 Action queue (versioned rule sheet)

The action queue lists the detailed rules behind each typology group, plus data-quality prompts.

| Condition | Follow-up action |
|---|---|
| `chronic` | Technical assistance to the Local School Board; request approved budget, obligations and balances before drawing conclusions |
| `chronic` and Need gap ≥ 0.5 | Priority review: high-need area with repeated low spending relative to collections (typology group 1) |
| Need gap ≥ 0.5 and **not** chronic | Candidate for national support or equalization review: the LGU spends what it collects, but too little SEF reaches each learner. Resources, not management, are the likely issue |
| Crowding alert | Flag for DepEd division school-capacity review; context only |
| `untraceable_share_pooled` = 100% | Request SEF expenditure reports broken down by school level (typology group 4) |
| `untraceable_share_pooled` ≥ peer 90th percentile (but below 100%) | Secondary "untraceable" tag; same request, lower priority |
| Robust flag | Include in the DILG / DepEd division priority list |
| Modified z-score unusual year | Verify that year's records |
| Zero collections or spending (possible non-reporting), poverty CV > 20%, or invalid join | Data-verification prompt; suppress dependent flags |

### 7.6 Context strip

Shows level, place, type, peer group, spending window, need periods, weights, T and K, and data version.

## 8. Policy recommendations (shown in "About this method", the README and the policy paper)

1. **Spending gap:** set a minimum SEF spending-to-collection benchmark, with technical assistance to Local School Boards after K years below it. The ranking and the "Technical assistance" and "Priority review" groups show who it would reach.
2. **Traceability gap:** require SEF expenditure reporting by school level instead of lumping it under General Administration. The traceability score shows why.
3. **Need gap:** direct national support (DepEd funds or an equalization mechanism) first to LGUs and regions where need is high but little SEF reaches each learner, and prioritize review where repeated low spending coincides with high need. Publish a public SEF scorecard per LGU; the map is the prototype.

## 9. Technical approach

- **Pipeline:** a Python pipeline (`pipeline/build_sefwatch.py`, pandas, SciPy) writes pre-computed tables to `outputs/`. No ML.
- **Method layer:** `sefwatch/core.py` holds the pure functions (window metrics, peer percentiles, risk, sensitivity, action typology, regional aggregates), which are unit-tested.
- **API:** a FastAPI read-only JSON API (`api/main.py`). Every response carries level, periods, weights, T, K and data version. Endpoints:
  - `/api/risk`
  - `/api/map/{level}` (level = `region` or `lgu`; values for the selected layer)
  - `/api/typology` (group counts, gap held per group, ranked list per group)
  - `/api/place/{psgc}`
  - `/api/actions`
  - `/api/coverage`
  - `/api/regions`
  - `/api/meta`
- **Frontend:** React + TypeScript + Vite with Plotly.js (`web/`). The map is a Plotly choropleth using simplified PSGC-keyed GeoJSON. The browser only displays API values and never recalculates.
- **Hosting:** one self-hosted FastAPI process serves the built frontend and the API, host-local by default.
- **Next UI iteration, planned:** a dedicated print-friendly HTML page for an LGU profile, using the same result values and active settings; users preview it and use the browser's Print / Save as PDF action. See [UI/UX plan](UX.md). The earlier WeasyPrint proposal is superseded for this planned iteration.

## 10. Build priority

**Must:**
1. The pipeline and metrics, with tests.
2. The API.
3. The interactive Philippine map (region layer and clickable city/municipality layer), place search, the LGU triage table and a regional summary table.
4. The profile charts (collections vs spending; component breakdown).
5. The action typology: group assignment, summary cards and group filter.
6. Weight sliders and T/K settings with live recompute.
7. Source and period labels and the wording rules.
8. The README (9 sections), `LICENSE.md` (MIT) and tested setup.

**Should:** additional regional context charts, sensitivity and robust flags, the action queue, the province-government list, the composition bar, and the peer comparison.

**Could (original release plan):** the PDF, the equity context panel, the modified z-score, and literacy by sex. The PDF approach is superseded for the next UI iteration by the print-friendly HTML plan below.

**Future work (not in this release):** a **rule simulator** ("What if we set a rule?").
- Inputs: threshold T, low years K, year window, and a "need first" toggle.
- Outputs: LGUs flagged, collection–spending gap held, breakdown by region and province, and share in the top need quartile. All outputs are labeled hypothetical.

It was deferred so the release can focus on the ranking and typology, which already answer "who first, and what to do". T and K remain adjustable settings, so the reach of a threshold can still be seen in the typology counts.

### Proposed next UI iteration (planning, 10 December 2026)

The [UI/UX plan](UX.md) proposes a task-led overview and clearer search and follow-up paths. For Phase 8, the selected “View as” presets are National / regional reviewer and Local School Board / LGU. They change the starting page, explanation, and suggested follow-up without changing evidence, scoring, or permissions. Each has a Simple / Advanced detail toggle that defaults to Simple. Tracking means a read-only FY 2019–2025 yearly indicator view from existing LGU profile data; staff follow-up tracking remains future work.

National / regional Advanced includes the former Analyst dashboard: overview indicators, the map with action-group or selected-region summary, priority LGUs, and regional breakdown, followed by the follow-up queue. Advanced ranking, CSV export, method parameters, sensitivity, and detailed profile charts remain accessible. National / regional Simple keeps the queue; LGU Advanced keeps the map alongside its LGU list.

Move map exploration out of the crowded initial overview. Keep **2D as the default** and consider an optional **3D mode** in Explore. A 3D height must represent one named continuous indicator with a visible unit, period, and scale; categorical action groups should be shown with color or labels. Higher total spending must not be presented as inherently higher concern. The same place and values must remain available through 2D, search, and the result list, including province governments without separate map shapes.

Plan light and dark themes for the page, map, charts, legends, and tooltips, with consistent color meanings and a readable treatment for missing data. The report uses a light print palette. First report scope is one LGU: **profile → HTML preview → browser Print / Save as PDF**. It must carry the active analysis settings, periods, versions, coverage, sources, recommended follow-up, and the required interpretation note. This section records a proposal, not completed functionality or a change to the original release gates.

## 11. Acceptance checks

- [ ] SEF totals reconcile with no double counting and no unexplained duplicate keys. Join counts are reported.
- [ ] The metrics in sections 6.1–6.4 match a hand calculation for 3 sample LGUs, including one HUC and one with zero collections.
- [ ] Changing a weight, T or K updates the ranking, typology counts, regional summary, profile and context strip consistently.
- [ ] Every scorable LGU is in exactly one action group, and group counts match the table.
- [ ] Clicking a region or a city/municipality on the map opens the same profile as search and the table; map values match table values.
- [ ] Search reaches every LGU type, and regional summary values match the source output for all 18 regions.
- [ ] No UI text presents "utilization", "idle", "unspent budget", "corrupt" or "misuse" as a finding.
- [ ] Province governments remain separate from their municipalities in rankings and regional totals.
- [ ] Regional literacy never appears as a municipality's own value.
- [ ] Every chart shows its source, unit, level and period. Missing values are distinct from low values.
- [ ] Weights, thresholds and formulas are visible in the app.
- [ ] A clean environment can rebuild the data, build the frontend and start the single FastAPI server from documented commands.

## 12. Changes in v1.2

- Restored the **interactive Philippine map** as the main entry point (click a region for its regional profile and zoom; click a city/municipality for its place profile), alongside search, ranked tables and regional summaries.
- Re-added the map boundary source and `/api/map/{level}`.
- Aligned the action queue with the typology rules and corrected the sensitivity count to five settings.

### v1.1 changes

- Made place search, ranked tables, regional summaries and profiles the geographic access points (now alongside the map).

### Earlier v1.0 changes

- Replaced the v0.10 fairness method with the **EDU-MONEYTOR three-gap method**: spending gap, traceability gap and **Need gap** (need vs SEF spending per learner; replaces the earlier "need context"). It adds a peer-percentile risk score with adjustable weights, sensitivity with robust flags, an **action typology** (priority review, technical assistance, national support candidate, reporting fix) as the core output, and a new action queue. The rule simulator is deferred to future work.
- Kept the v0.10 design: zoomable map, single page, place profile, context strip, search fallback, missing-value hatching, provenance and validation rules, and the FastAPI + React architecture.
- Added mandatory wording rules (section 2).
- Clarified that the SEF raw file has 0 duplicate LGU-year keys when keyed with LGU type, so nothing is dropped.
- Simplified geography to **two levels only: Regional and LGU**. Province governments are scored within their own peer group at the LGU level.
- Regional level: 18 regions with aggregates of city and municipal results and the v0.10 context layers.
- Changed the product name to EDU-MONEYTOR: Following the School Fund.

Earlier history: v0.10 had the 2024 snapshot, no NAT and regional literacy context; v0.8 had evidence-gated actions.

## 13. References

- `../README.md`, `../ETHICAL_USE.md`, `../HACKATHON_GUIDE.md`
- `../docs/DATA_DICTIONARY_SEF.md`, `../docs/SRE_DATA_DICTIONARY.md`, `../docs/DATA_DICTIONARY_POVERTY_THRESHOLDS_INCIDENCE.md`, `../docs/DATA_DICTIONARY_Regional_Learning_Literacy.md`
- [PSA: 2023 City and Municipal Level Poverty Estimates](https://psa.gov.ph/content/881-cities-and-municipalities-recorded-poverty-incidence-20-percent-or-lower-2023)
- [PSA Philippine Standard Geographic Code](https://psa.gov.ph/classification/psgc)
- [faeldon/philippines-json-maps (MIT)](https://github.com/faeldon/philippines-json-maps)
- [NIST: detection of outliers (modified z-score)](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm)
- [DBM: obligation rate and budget utilization](https://www.dbm.gov.ph/wp-content/uploads/Our%20Budget/Our%20Budget/2016/2016%20People%27s%20Budget%20PART%202%20OLD.pdf#page=77)

### v1.3 (7 Dec 2026)

- Renamed the product to **EDU-MONEYTOR** (formerly SEF Watch). Internal code names (`pipeline/build_sefwatch.py`, `sefwatch/`) are unchanged.
- Changed the interface to a **web-app DSS layout**: a left sidebar with views (Dashboard, LGU Ranking, Regions, Follow-up Queue, Method & Sources, Settings), a top bar with global LGU search, and a shared filter bar (region, LGU type, action group).
- The Dashboard shows KPI cards, an action-group donut, follow-up needs by region (stacked bar) and the interactive map, plus a top-priority table. This supersedes the "single page, no tabs" rule in section 7.
- The region map menu now mirrors the LGU menu (Overview / Spending / Traceability / Need).
