# EDU-MONEYTOR UI/UX Plan

**Status:** Preset, yearly-indicator, and detail-level decisions implemented; other sections remain planning proposals.
**Updated:** 10 December 2026  
**Scope:** Website navigation, information hierarchy, user views, LGU profiles, tracking, maps, color themes, and printable reports.

## Goal

Help a user answer three questions in order: **Which SEF report needs attention? Why was it flagged? What should be checked next?** The first screen should make that path clear without requiring the user to interpret every chart or method setting.

EDU-MONEYTOR remains a decision support tool. A flag prompts records review; it does not establish wrongdoing, inefficiency, an available cash balance, or an effect on learning outcomes. The definitions and evidence remain the same across all proposed views.

### Product context for UI work

The current product direction is **SEF reporting, traceability, and records review**: identify which reports warrant a closer look and what an office should check next. DepEd is a primary national user of the overview, but it does not directly control every LGU's SEF. National and regional staff may prioritize follow-up; DepEd divisions, LGUs, and Local School Boards may help check and explain individual records. BLGF and DILG are relevant reporting and oversight partners. Make the responsible next step clear without implying that a flag proves poor spending. Poverty and enrolment provide context for the existing need measure; this interface does not claim that SEF spending causes learning outcomes.

## Current interface and friction

The application currently has Dashboard, LGU Ranking, Regions, Follow-up Queue, and Method & Sources views. The Dashboard combines headline figures, a map, action groups, a priority table, and a regional breakdown. Its shared filter bar also exposes the analysis window, threshold, weights, and parameters. The LGU profile opens in a drawer with summary facts plus yearly, component, composition, and peer charts. The Follow-up Queue lists prompts by rule; it does not record whether an office has acted on them.

These are useful capabilities, but the first screen offers several competing places to start. Users who only need an LGU's status and next step must pass through controls and charts intended for analysis.

## Proposed information architecture

The main path is **Choose a purpose → find a place or follow-up → read a concise summary → inspect evidence → preview and print a report**.

| Area | Primary question | First content | Details on demand |
| --- | --- | --- | --- |
| Overview | What needs attention? | A few headline figures, action-group summary, and clear links to search or follow-up | Map and regional comparisons |
| Find an LGU | What does this place's record show? | Search, region filter, concise results | Full ranking, extra columns, export |
| Follow-ups | What should be checked next? | Action group, reason, suggested records to request | Individual rule matches and source details |
| Explore | How do places or regions compare? | One selected map or comparison at a time | More indicators and analytical charts |
| Method & sources | How were findings produced? | Plain-language definitions and limits | Formulas, settings, versions, source notes |

This is a proposed grouping, not a final route list. Avoid duplicating the same large chart or table on the overview and its dedicated page.

### Implemented layout (10 December 2026, awaiting review)

```text
Sidebar: Overview · Find an LGU · Follow-ups · Explore · Method & Sources

Overview     statement + primary action for the preset
             3 headline figures
             action groups -> open follow-ups
Find an LGU  search + filters shown directly, with a Reset button
             LGU, location, action group, why, coverage; CSV export
             "More columns": full sortable ranking
Follow-ups   Review first | Request or check records | Context
             recommended follow-up -> list -> LGU profile
LGU profile  name -> why -> next step -> coverage -> three gaps
             evidence and charts in closed, expandable sections
Explore      2D map + region or action-group summary, region comparison, follow-up share by region
```

## Map exploration: 2D and optional 3D

Keep **2D as the default** for precise comparison and for users who cannot or do not want to use a 3D map. Put an optional **2D / 3D** switch in Explore, rather than adding another prominent control to the overview. Both modes should use the same selected geography, indicator, filters, data values, and place selection.

In 3D, polygon elevation may represent **one continuous indicator at a time**. The legend and hover or focus detail must state the exact measure, unit, period, and whether height has been scaled. Do not describe a tall shape as more concerning unless the selected measure genuinely supports that reading. In particular, higher total SEF spending is not itself a risk signal; a large LGU can spend more because it serves more learners. A normalized measure such as reported LGU SEF spending per public learner may be more useful for comparison, with its limits stated. Action groups are categories, so use colors or labels for them rather than implying they have a meaningful numeric height.

First evaluate regional polygons or one selected region's cities and municipalities. Check whether small or hidden LGUs remain findable, whether the map runs acceptably on ordinary devices, and whether users read height accurately. Preserve search, a text value, and the 2D map as routes to the same profile. Province governments have no separate map shape and must remain reachable by search and results.

### Implemented 3D view (10 December 2026)

- 2D stays the default. 3D shows the 18 regions, or the selected region's cities and municipalities.
- One height indicator at a time, chosen from: untraceable spending share (default), collection–spending gap, spending-to-collection ratio, need gap, and risk score. The legend states the scale, unit, period and what “taller” means.
- The national map starts flat; a Height slider raises it. Opening a region zooms it into view and raises it to half height (no animation when reduced motion is on). Sides are lit from one direction, with a soft shadow underneath. The shape under the pointer lifts and shows a card with its name, value and action group. Scroll to zoom, drag to move, Ctrl+drag or right-drag to rotate and tilt (rotate buttons also work). Names appear when zoomed in.
- Cities and municipalities are colored by action group, with small shade steps between neighbors. Region colors are stretched from the lowest to the highest value, with that range shown.
- A full-screen button (2D and 3D) expands the map; Esc leaves it.
- A text list of every shape is under the map; search and 2D reach the same profiles.
- **Crowding check:** in an early test with taller heights, 176 of 540 municipalities in four regions were mostly hidden at the default angle. This led to the flat start, lower maximum height and rotation controls.
- **Performance check:** geometry builds in under 40 ms per view on the development machine. Not yet tested on a low-end device or phone.

## Color and themes

Plan coordinated **light and dark modes** across the page, maps, charts, legends, tooltips, and report preview. The current browser interface uses a light theme; the older roadmap's completed dark-theme claim should not be treated as evidence that a current theme switch exists. Prefer a clear user toggle and remember the choice where feasible. The printable HTML report should use a legible light print palette regardless of the screen theme.

Color should carry a stable meaning: categorical colors for action groups; an ordered scale for a numeric indicator; a distinct treatment for unavailable data. Keep the same direction of concern across map and chart legends where possible. Pair color with labels or values so the interface does not rely on color alone. Check text, controls, map boundaries, and selected states in both themes for contrast and legibility.

### Implemented themes (10 December 2026)

- A toggle in the top bar switches light and dark. The first visit follows the device setting; the choice is then remembered in the browser.
- Action groups keep the same hue in both themes, with brighter steps in dark. Numeric map and chart scales are identical in both, so a color means the same value.
- “Not available” is a labeled neutral gray in both themes.
- Text, button, action-group marker and selected-state colors pass WCAG contrast ratios (4.5:1 for text, 3:1 for markers and outlines) in both themes. Numeric map scales were not contrast-tested.
- The planned printable report still uses a light palette.

## “View as” presets

**Phase 8 decision:** Use National / regional reviewer and Local School Board / LGU. The reviewer starts at the follow-up queue, the local user at LGU ranking and search. Analyst is merged into National / regional reviewer. The queue uses 10 results per page with Previous/Next controls and a page selector, without an internal scroll area. These are presentation presets; they do not change the underlying values, scoring, or method settings.

The interface has five areas: Overview, Find an LGU, Follow-ups, Explore, and Method & Sources. There is no Simple/Advanced toggle (removed 10 December 2026): pages start with the essentials, and details open where they are needed through “More columns”, expandable evidence sections, and the Parameters panel.

“View as” should change the starting page, explanations, and suggested follow-up. It should not silently change the data, scoring, thresholds, or permissions. Show the active preset clearly and let users change it at any time.

| Preset | First task | Default emphasis |
| --- | --- | --- |
| National or regional reviewer | Find reports that merit follow-up | Action groups, coverage, region, suggested record request |
| Local School Board or LGU | Understand one local record | LGU search, plain-language summary, peer context |

The selected names and entry points are the implementation baseline. Test their wording and suggested follow-ups with intended users during later review.

**Detail on demand (replaces the Simple / Advanced toggle, 10 December 2026):**

- **Shown first:** action group, the three gaps, data coverage, and one suggested next step.
- **Opened when needed:** yearly trends, peer comparison, spending composition, full ranking columns, and method parameters.

A preset must never imply that one user sees a different underlying finding.

## Screen priorities

### Overview

Lead with a short statement of what the tool does and one primary action: **Find an LGU** or **Review follow-ups**, depending on the preset. Keep only a small set of headline figures that help users choose that action. Put the map and regional breakdown in Explore. Give every figure a period and a clear denominator or scope.

### Search and results

Make name, province, or PSGC search easy to find. Show filters directly, with only those that apply to the current page and a way to reset them. Results should prioritize LGU name, location, action group, short reason, and coverage. Keep analytical columns behind “More columns.” Preserve a clear path from a result to its profile.

### LGU profile

Lead with the LGU name, reporting period, action group, data coverage, why it was flagged, and the next records-review step. Then show one concise fact for each of the spending, traceability, and need gaps. Put yearly trends, peer comparison, composition, score components, and source details in labeled expandable sections. Show missing or insufficient data explicitly, without implying that an unavailable measure is zero.

### Follow-up view

Group prompts by the decision a reviewer needs to make, with counts and plain-language explanations. A record may match several rules, so distinguish its single action group from additional rule tags. Provide a direct path from a queue item to the LGU profile and its report preview.

## Tracking: Phase 8 scope

**Phase 8 decision:** Tracking means a read-only FY 2019–2025 per-year view of an LGU's reported collections, spending, ratios, and flags, using the existing profile data. It adds no storage or staff action status. Show missing years and the active scoring window explicitly.

The other possible meaning remains future work:

- **Follow-up tracking:** record who requested documents, when, the status, notes, and the next action. The current queue does not store this workflow; it would require a data model, persistence, ownership rules, and access decisions.

Define the follow-up workflow with an agency user before building it. Do not label a flag “confirmed” without specifying what a records review confirmed.

## HTML report and PDF flow

The agreed first report is a **dedicated, print-friendly HTML page for one LGU**. The flow is **LGU profile → Preview report → Print / Save as PDF** using the browser's print function. A regional or batch report can be considered later.

The initial report should fit roughly one or two A4 pages and include:

- LGU identity, geography, report generation date, reporting period, action group, and suggested follow-up;
- plain-language explanations of the three gaps, relevant values, and data coverage;
- at most one compact yearly trend visual when useful;
- data and rule versions, active analysis settings, sources, and interpretation limits;
- the note: **“Associations and flags do not establish inefficiency or wrongdoing.”**

The preview should show the same figures and settings used on the selected profile. Print styling should avoid clipped charts, split headings, and UI controls. The generated date must be distinguished from the dates of the underlying SEF and context data. The report must not call an arithmetic collection–spending gap a cash balance or “missing money.”

### Implemented report (10 December 2026)

A **Generate** button offers **CSV** (the filtered LGU list) or **PDF** (enabled once a region is chosen). Both reports preview as numbered A4 pages, in black and white apart from charts. The PDF is a regional summary: headline figures, action groups with follow-up, regional context, every flagged city and municipality ranked within its group, records to verify, province governments separately, and the settings and sources. Batch printing of individual LGU reports is not built.

LGU profile → **Preview report** → **Print / Save as PDF**. The report is A4 (two pages in the samples checked), always light, and uses the active analysis settings, labeled as default or custom. It shares its gap summaries and yearly status wording with the profile. Values were checked against profile data for six LGUs of different types.

## Planning order and review checks

1. Confirm the primary user presets and what “tracking” means with teammates and at least one intended user.
2. Agree on the overview, search, follow-up, Explore, profile, and report content priorities using low-fidelity screen sketches.
3. Check a simple user journey: locate an LGU, understand its flag and coverage, identify the next record request, and preview a printable report.
4. Check an analyst journey: compare places or regions, inspect methods and source periods, and return to the same LGU without losing context.
5. Review a sample A4 report for legibility, source traceability, correct wording, and agreement with the profile.
6. Compare 2D and 3D using the same indicator and region. Check that users understand what height and color mean, can find small LGUs, and can complete the task in either theme and without 3D.

Success means a first-time user can complete the simple journey without needing to interpret the risk formula or open several charts. Analysts must still be able to reach the full evidence and settings.

## Open decisions

- Do the selected preset names and suggested follow-ups match intended users' actual authority in user review?
- Which two or three figures belong on the initial overview for each preset?
- The report uses the current settings and labels them. Should it also offer a default-settings version when settings are custom?

## Source documents

- [Product requirements](PRD.md)
- [Implementation roadmap](ROADMAP.md)
- [Project overview and current application](../README.md)

The PRD and roadmap should keep the proposed UX scope distinct from completed implementation. This document is the detailed planning reference for the next UI iteration.
