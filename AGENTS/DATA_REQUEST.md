# SEF budget data request

**Status:** Prepared 10 December 2026. Nothing has been sent and no budget data has been obtained.

The current data has only SEF collections and spending, so the product reports a spending-to-collection ratio. Budget utilization needs approved budgets and obligations as well ([PRD](PRD.md) §2).

## Data needed

One row per LGU per fiscal year, FY 2019–2025, SEF only:

| Field | Why |
| --- | --- |
| LGU name, province, PSGC code, fiscal year | Joining to the current data |
| Original and final approved SEF budget (appropriations), including supplemental budgets | What was planned |
| Continuing appropriations from earlier years | Explains spending above same-year collections |
| Obligations | What was committed |
| Disbursements | What was paid |
| Unobligated and unpaid balances; beginning and ending cash balance | What was left |
| Breakdown by school level or expense item, if available | Closes the traceability gap |

## Where it may be found

Found by web search on 10 December 2026. The pages were not opened or checked for completeness.

| Source | What it appears to offer | Limit |
| --- | --- | --- |
| COA annual audit reports ([coa.gov.ph](https://www.coa.gov.ph); [example, Isabela City 2023](https://isabelacity.gov.ph/wp-content/uploads/2025/08/IsabelaCity2023_Audit_Report.pdf)) | Statement of Comparison of Budget and Actual Amounts, with SEF figures | PDFs, one per LGU per year; may not show obligations and balances separately |
| LGU Full Disclosure Policy postings ([example, Bohol](https://bohol.gov.ph/dilg-full-disclosure-compliance)) | Quarterly SEF utilization reports | Posted per LGU; completeness and format are likely to vary |
| BLGF ([SRE manual](https://blgf.gov.ph/wp-content/uploads/2015/12/SREManual.pdf)) | Source of the current receipts and expenditure data | It is not confirmed that BLGF holds SEF budgets or obligations |
| DepEd regional offices | One guideline says Local School Boards submit quarterly SEF utilization reports to them | Not confirmed as current practice |
| eFOI portal ([foi.gov.ph](https://www.foi.gov.ph/faqs/)) | Formal requests to participating national agencies | LGUs are outside the national FOI order; ask them directly |

## Suggested order

1. **Pilot (this can start now):** pick 5 LGUs flagged for Technical assistance. Look for their COA reports and SEF utilization postings, and check whether the fields above can be filled in.
2. **Ask BLGF** for a national file, using the letter below.
3. **Ask the pilot LGUs** and their DepEd division for anything missing.

## Request letter

Replace the bracketed parts before sending.

> **Subject:** Request for Special Education Fund budget execution data, FY 2019–2025
>
> Dear [FOI Receiving Officer / Executive Director],
>
> I am [name], of [team or institution]. We are building a research tool that helps offices decide which Special Education Fund (SEF) records to review.
>
> We use the published SEF collections and expenditure data. To report budget utilization accurately, we respectfully request, per local government unit and fiscal year from 2019 to 2025:
>
> 1. original and final SEF appropriations, including supplemental and continuing appropriations;
> 2. SEF obligations;
> 3. SEF disbursements;
> 4. unobligated balances, unpaid obligations, and beginning and ending cash balances; and
> 5. any breakdown by school level or expense item.
>
> A spreadsheet or CSV file with PSGC codes would be ideal. Partial years or regions would also help. If your office does not hold this data, we would be grateful to know which office does.
>
> We will use the data for research, cite your office as the source, and state its limits.
>
> Thank you,
> [name]
> [contact details]

For a single LGU, address the Local School Board through the Mayor or Governor, and ask only about that LGU.

## When data arrives

- Keep the spending-to-collection ratio for LGUs and years without budget data; never mix the two measures in one ranking.
- Define the measure before using the word “utilization” (for example, obligations ÷ final appropriations, and disbursements ÷ obligations shown separately).
- Add the `SEF_BUDGET_EXECUTION` entity described in [ERD](ERD.md), with source and coverage per row.

---

# SEF spending by school level

**Status:** Prepared 10 December 2026. Nothing has been sent.

The BLGF panel already has columns for elementary, secondary and other levels, but much spending is filed under General Administration or “Others”. In the current default data, 569 of 1,603 cities and municipalities with a computable share report 100% there, and 378 are in the Reporting fix group.

## Lead

[The 2020 revised SEF guidelines, as summarized by TeacherPH](https://www.teacherph.com/special-education-fund-sef/), say the Local Accountant prepares quarterly and annual SEF utilization reports on **SEF Budget Accountability Form No. 1**, submitted to DepEd and posted publicly. Confirm this against the official circular. We have not seen the form, so we do not know whether it shows spending by school or school level.

## Suggested order

1. Pick 5 Reporting fix LGUs with large SEF spending (Generate → CSV, filtered to Reporting fix).
2. Look for their SEF utilization reports on their full disclosure pages and check what detail the form gives.
3. If it helps, ask the DepEd regional office for the consolidated reports; otherwise ask each LGU using the letter below.

## Request letter

> **Subject:** Request for Special Education Fund spending by school level, FY 2019–2025
>
> Dear [Local School Board Co-Chairs / DepEd Regional Director],
>
> I am [name], of [team or institution]. We are building a research tool that helps offices decide which Special Education Fund (SEF) records to review.
>
> In the published data, much SEF spending of [LGU or region] appears under “General Administration” or “Others”, so it cannot be traced to a school level. This may simply reflect how it was recorded. We respectfully request, for fiscal years 2019 to 2025:
>
> 1. the quarterly and annual SEF utilization reports;
> 2. spending broken down by school level, and by school where available; and
> 3. a description of what was recorded under “General Administration” and “Others”.
>
> A spreadsheet or CSV file would be ideal. Partial years would also help.
>
> Thank you,
> [name]
> [contact details]

## When data arrives

Keep the BLGF figures as reported. Store the new breakdown separately with its source, and show where it does not add up to the BLGF total.
