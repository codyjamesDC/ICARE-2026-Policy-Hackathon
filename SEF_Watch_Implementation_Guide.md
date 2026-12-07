# EDU-MONEYTOR: Following the School Fund

*How the project works, in simple terms*

## 1. The idea in one sentence

We build a tool that shows which local governments (LGUs) are not using their school money, cannot show where it went, or are in poor areas where that money is needed most, so officials know where to look first.

### What is the Special Education Fund (SEF)?

- Every LGU collects an extra 1% tax on real property. This money is the SEF.
- By law, it can only be used for public schools: classrooms, teachers, and school operations.
- The Local School Board of each LGU decides how to spend it.

### What is an LGU?

- LGU = Local Government Unit.
- Our data has three kinds: provinces (approximately 87), cities (approximately 147), and municipalities (approximately 1,480).
- A province's SEF is separate money from its towns' SEF. We never add them together.

## 2. The three gaps we look for

| Gap | Simple meaning | How we measure it |
|---|---|---|
| **1. Spending gap** | Money was collected but not spent. | Utilization = spending ÷ collections. Low if under 60%. "Chronic" if low in 4 or more of the 7 years (2019–2025). |
| **2. Traceability gap** | Money was spent but we cannot tell which school level got it. | Share of spending under "General Administration" + "Others". |
| **3. Need gap** | Idle money sits in places where schools need it most. | Province poverty rate, plus regional teachers per school. |

### What the data already shows (our first checks)

- The typical LGU spends only about 64–88% of its SEF collections each year.
- 28% of LGU-years spent less than half of what they collected.
- About 456 LGUs are chronic underspenders (2019–2025).
- Unspent collections add up to about PHP 98.5 billion (2019–2025, counting only LGUs that underspent).
- 61% of SEF spending is filed as "General Administration", so it is not traceable to a school level.

*These are first-pass numbers. Final numbers may shift slightly after we fix LGU name spellings across years.*

---

## 3. Datasets we will use

The product uses the official ICARE 2026 repository and the listed outside context sources.

| Dataset (folder) | What we take from it | What we use it for |
|---|---|---|
| **SEF** (`data/LGF/SEF`) | Collections (RPT for SEF), total spending, spending by office (General Admin, Elementary, Secondary, Others), LGU type | Main data: spending gap and traceability gap |
| **ARI** (`data/LGF/ARI`) | Income class (1st to 6th class) | Fair comparison: compare LGUs only with similar LGUs |
| **PSA Poverty** (`data/PSA/Poverty/Poverty_Thresholds_Incidence`) | Poverty rate per province (2018, 2021, 2023) | Need gap: rank idle money in poor provinces higher |
| **PSA Basic Education** (`data/PSA/Education/Region_Basic_Ed`) | Public teachers, public schools, enrolment rates (by region) | Context: where schools are short on teachers |
| **SRE** (`data/LGF/SRE`) | SEF collections as reported in the main LGU finance report | Quality check: matches SEF data in 99.99% of cases |
| **Optional: Learning & Literacy, Open Budget GAA** | NAT scores (regional), DepEd budget per region | Extra context only, not used for scoring |

## 4. How we build it, step by step

| # | Step | What happens |
|---:|---|---|
| 1 | **Clean the SEF data** | Income and spending are on separate rows. We split them, remove 99 duplicate rows, and join them back into one row per LGU per year. |
| 2 | **Fix LGU names** | Make one key per LGU (province + LGU name, lowercase, no symbols) so the same LGU matches across years and datasets. |
| 3 | **Compute the gap numbers** | Utilization, unspent pesos, low years, chronic flag, traceability share, and year-to-year swings. |
| 4 | **Add fair comparisons** | Group LGUs by type + income class and rank each LGU only inside its group. |
| 5 | **Add the need layer** | Join province poverty rates and regional teacher-per-school numbers. |
| 6 | **Make one risk score** | Spending gap 30% + traceability 30% + need 30% + swings 10% (the three gaps count equally). Users can change the weights. |
| 7 | **Build the app** | A dashboard with LGU triage, place profiles and regional context. |
| 8 | **Write the policy paper and video** | One policy for each gap. A 5-minute video showing the app working. |

---

## 5. What the app looks like

| Tab | What you see | Decision it helps |
|---|---|---|
| **1. Triage** | Ranked list of LGUs by risk score. Filters for region, province, type, and year. Click an LGU to see a chart of collections vs. spending from 2009 to 2025, with the gap shaded. | Which LGUs should DILG, DepEd, or COA review or help first? |
| **2. Regional context** | Sortable regional indicators with poverty and school resources. | Which regions merit closer review? |

> **Future work (not built in this release):** a **Simulator** with sliders for the minimum spending-to-collection threshold and the number of low years, showing how many LGUs would be flagged and the collection–spending gap they hold. It answers "what rule should we set?". For now, the threshold (T) and low years (K) stay adjustable settings, and their effect shows in the ranking and action groups (see PRD v1.2 §10).

---

## 6. Our policy recommendations

| Gap | Policy | Shown in the app by |
|---|---|---|
| **Spending gap** | Set a minimum SEF utilization rate. If an LGU is below it for 2 years in a row, it gets technical help for its Local School Board. | Triage ranking and the "Technical assistance" / "Priority review" action groups (simulator is future work) |
| **Traceability gap** | Require SEF spending to be reported by school level, not lumped under General Administration. | Traceability score in Triage tab |
| **Need gap** | Reprogram idle SEF first to high-need schools, and publish a public SEF scorecard for every LGU. | Regional context and LGU profiles |

## 7. Rules we must follow

- We say **"flagged for review"**, never **"corrupt"**. These are risk signals, not proof.
- Spending above 100% can be normal (LGUs can use money left from past years). We do not penalize it.
- "General Administration" can include real costs. We call it a traceability gap, not misuse.
- Outcome data (test scores) is only by region, so we do not claim spending causes results.
- No scraping. Every outside dataset is reported to organizers, shared, and cited in the README and on every chart.
- Public GitHub repo named `icare2026-[team-name]-[project-name]`, with `LICENSE.md` (MIT) and `README.md`.

## 8. Timeline and roles

| When | Who | What |
|---|---|---|
| Dec 6, tonight | Analyst | Clean data, compute all gap numbers, fix LGU names |
| Dec 6, tonight | Developer | Streamlit app with 3 tabs using sample data |
| Dec 6, tonight | Policy Lead | Outline of the policy recommendation paper |
| Dec 7, morning | Everyone | Connect real data, polish charts, test setup on a fresh laptop |
| Dec 7, by 11:00 | Pitch Lead | Record and upload the 5-minute video (Unlisted on YouTube) |
| Dec 7, by 12:30 | Everyone | Final README, `LICENSE.md`, policy PDF; last push |
| **Dec 7, 1:30 PM** | — | **Deadline. Submit GitHub + YouTube links on Discord.** |

---

*EDU-MONEYTOR \| ICARE 2026 Policy Hackathon (Student Track)*
