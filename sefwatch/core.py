"""Pure, deterministic method layer for EDU-MONEYTOR (PRD v1.1).

All functions operate on in-memory DataFrames with no hardcoded file paths and
no mutation of input DataFrames. Calculations follow PRD v1.1 (§2, §4, §5.3–5.4,
§6.1–6.7, §7.5), including the 7 Dec 2026 coverage rule requiring at least 5 of 7
valid years (FY 2019–2025) by default for scoring, chronic flags, and typology
assignment.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

MANDATORY_DISCLAIMER = (
    "Associations and flags do not establish inefficiency or wrongdoing."
)

# Team decision 2026-12-07: the three gaps count equally; volatility is a small fourth factor.
DEFAULT_WEIGHTS: dict[str, float] = {
    "spending": 0.30,
    "traceability": 0.30,
    "need": 0.30,
    "volatility": 0.10,
}

SENSITIVITY_WEIGHTS: dict[str, dict[str, float]] = {
    "equal": {"spending": 0.25, "traceability": 0.25, "need": 0.25, "volatility": 0.25},
    "spending_heavy": {
        "spending": 0.60,
        "traceability": 0.20,
        "need": 0.10,
        "volatility": 0.10,
    },
    "traceability_heavy": {
        "spending": 0.20,
        "traceability": 0.60,
        "need": 0.10,
        "volatility": 0.10,
    },
}

INCOME_CLASS_ORDER: tuple[str, ...] = ("1st", "2nd", "3rd", "4th", "5th", "6th")
INCOME_CLASS_RANK: dict[str, int] = {
    cls: idx + 1 for idx, cls in enumerate(INCOME_CLASS_ORDER)
}

ACTION_GROUPS: tuple[str, ...] = (
    "Priority review",
    "Technical assistance",
    "National support candidate",
    "Reporting fix",
    "Insufficient data",
    "No major flag",
)

ACTION_FOLLOW_UPS: dict[str, str] = {
    "chronic_low_ratio": (
        "Technical assistance to the Local School Board; request approved budget, "
        "obligations and balances before drawing conclusions"
    ),
    "high_need_chronic": (
        "Priority review: high-need area with repeated low spending relative to "
        "collections"
    ),
    "national_support_candidate": (
        "Candidate for national support or equalization review: the LGU spends what "
        "it collects, but too little SEF reaches each learner. Resources, not "
        "management, are the likely issue"
    ),
    "crowding_alert": "Flag for DepEd division school-capacity review; context only",
    "high_traceability_share": (
        "Request SEF expenditure reports broken down by school level"
    ),
    "robust_risk": "Include in the DILG / DepEd division priority list",
    "unusual_year": "Verify source records for that fiscal year",
    "data_verification": "Data-verification prompt; suppress dependent flags",
}

_BLOCKED_REPORTING_STATUSES = frozenset(
    {
        "missing_sheet",
        "missing_income_sheet",
        "missing_expenditure_sheet",
        "missing_income_or_expenditure_sheet",
        "category_mismatch",
        "category_total_mismatch",
        "duplicate_or_conflicting_source_rows",
        "missing_or_ambiguous_psgc",
        "invalid",
    }
)


def load_rules(path: str | Path) -> dict[str, Any]:
    """Load a versioned JSON rule sheet from *path*."""
    with open(Path(path), encoding="utf-8") as fh:
        return json.load(fh)


def _pick_col(df: pd.DataFrame, *candidates: str) -> str | None:
    """Return the first matching column name in *df*, or None."""
    for name in candidates:
        if name in df.columns:
            return name
    return None


def _numeric_series(df: pd.DataFrame, *candidates: str) -> pd.Series:
    """Return a float64 Series for the first matching column, or all-NaN."""
    col = _pick_col(df, *candidates)
    if col is None:
        return pd.Series(np.nan, index=df.index, dtype="float64")
    return pd.to_numeric(df[col], errors="coerce").astype("float64")


def _bool_flag(df: pd.DataFrame, col: str | None, *, invert: bool = False) -> pd.Series:
    """Safely convert an optional boolean flag column into a bool Series."""
    if col is None or col not in df.columns:
        return pd.Series(False, index=df.index, dtype=bool)
    series = df[col].fillna(False).astype(bool)
    return ~series if invert else series


def _normalize_lgu_type(value: Any) -> str:
    """Normalize LGU type labels into canonical PRD/rules.v1.json identifiers."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return ""
    raw = str(value).strip().lower().replace("-", "_").replace(" ", "_")
    mapping = {
        "mun": "municipality",
        "municipality": "municipality",
        "cc": "component_city",
        "icc": "component_city",
        "component_city": "component_city",
        "city": "component_city",
        "huc": "highly_urbanized_city",
        "highly_urbanized_city": "highly_urbanized_city",
        "prov": "province_government",
        "province": "province_government",
        "province_government": "province_government",
    }
    return mapping.get(raw, raw)


def _normalize_income_class(value: Any) -> str | None:
    """Normalize DOF/PSGC income class strings into '1st'..'6th' or None."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return None
    text = str(value).strip().lower()
    if not text or text in {"-", "--", "nan", "none", "na", "n/a", "unclassified"}:
        return None
    text = text.replace("*", "").replace("class", "").strip()
    digit_map = {
        "1": "1st",
        "1st": "1st",
        "first": "1st",
        "2": "2nd",
        "2nd": "2nd",
        "second": "2nd",
        "3": "3rd",
        "3rd": "3rd",
        "third": "3rd",
        "4": "4th",
        "4th": "4th",
        "fourth": "4th",
        "5": "5th",
        "5th": "5th",
        "fifth": "5th",
        "6": "6th",
        "6th": "6th",
        "sixth": "6th",
    }
    if text in digit_map:
        return digit_map[text]
    m = re.match(r"^([1-6])(?:st|nd|rd|th)?$", text)
    if m:
        return INCOME_CLASS_ORDER[int(m.group(1)) - 1]
    return None


def _peer_percentile(values: pd.Series) -> pd.Series:
    """Compute deterministic [0, 1] percentile ranks using average rank / (n - 1).

    Higher raw values receive higher percentiles. Single-element cohorts receive
    0.5; missing values remain NaN.
    """
    out = pd.Series(np.nan, index=values.index, dtype="float64")
    valid = values.dropna()
    n = len(valid)
    if n == 0:
        return out
    if n == 1:
        out.loc[valid.index] = 0.5
        return out
    ranks = valid.rank(method="average")
    out.loc[valid.index] = (ranks - 1.0) / (n - 1.0)
    return out


def _normalize_weights(weights: dict[str, float] | None) -> dict[str, float]:
    """Normalize component weights dict (supporting short or long keys)."""
    if weights is None:
        return dict(DEFAULT_WEIGHTS)
    alias_map = {
        "s": "spending",
        "spending": "spending",
        "t": "traceability",
        "traceability": "traceability",
        "n": "need",
        "need": "need",
        "v": "volatility",
        "volatility": "volatility",
    }
    out = {k: 0.0 for k in DEFAULT_WEIGHTS}
    for key, val in weights.items():
        canon = alias_map.get(str(key).strip().lower())
        if canon is not None:
            out[canon] = float(val)
    return out


def compute_annual_metrics(
    sef_annual_df: pd.DataFrame,
    threshold_t: float = 0.60,
    ratio_cap: float = 1.5,
) -> pd.DataFrame:
    """Compute PRD §6.1 annual SEF metrics and reporting validity gates per LGU-year.

    Valid years require positive collections and positive spending with no missing
    sheet, category mismatch, or invalid numeric values. Positive collections with
    zero reported spending triggers verification (``positive_collections_zero_spending``)
    and sets ``is_valid_year = False`` so dependent ratio/gap/low-year flags are
    suppressed.
    """
    df = sef_annual_df.copy()
    if df.empty:
        for col in (
            "collections_php",
            "total_spending_php",
            "general_admin_php",
            "others_php",
            "elementary_php",
            "secondary_php",
            "untraceable_php",
            "school_php",
            "ratio",
            "ratio_capped",
            "gap_php",
            "untraceable_share",
            "school_share",
        ):
            df[col] = pd.Series(dtype="float64")
        df["low_year"] = pd.Series(dtype=bool)
        df["is_valid_year"] = pd.Series(dtype=bool)
        df["is_zero_spending_verification"] = pd.Series(dtype=bool)
        df["verification_flag"] = pd.Series(dtype="object")
        df["suppression_reason"] = pd.Series(dtype="object")
        return df

    collections = _numeric_series(df, "collections_php", "collections")
    spending = _numeric_series(df, "total_spending_php", "spending", "total_spending")
    general_admin = _numeric_series(df, "general_admin_php", "general_admin")
    others = _numeric_series(df, "others_php", "others")
    elementary = _numeric_series(df, "elementary_php", "elementary")
    secondary = _numeric_series(df, "secondary_php", "secondary")

    status_col = _pick_col(df, "reporting_status")
    if status_col is not None:
        status_norm = df[status_col].fillna("").astype(str).str.strip().str.lower()
    else:
        status_norm = pd.Series("", index=df.index, dtype="object")

    missing_sheet = (
        _bool_flag(df, _pick_col(df, "missing_sheet"))
        | (
            ~df["has_income_sheet"].fillna(True).astype(bool)
            if "has_income_sheet" in df.columns
            else False
        )
        | (
            ~df["has_expenditure_sheet"].fillna(True).astype(bool)
            if "has_expenditure_sheet" in df.columns
            else False
        )
        | status_norm.isin(
            {
                "missing_sheet",
                "missing_income_sheet",
                "missing_expenditure_sheet",
                "missing_income_or_expenditure_sheet",
            }
        )
    )

    category_mismatch = (
        _bool_flag(df, _pick_col(df, "category_mismatch"))
        | (
            ~df["category_reconciled"].fillna(True).astype(bool)
            if "category_reconciled" in df.columns
            else False
        )
        | status_norm.isin({"category_mismatch", "category_total_mismatch"})
    )

    other_blocked = status_norm.isin(
        {
            "duplicate_or_conflicting_source_rows",
            "missing_or_ambiguous_psgc",
            "invalid",
        }
    )

    invalid_numeric = collections.isna() | spending.isna()
    nonpositive_collections = (~invalid_numeric) & (collections <= 0)
    negative_spending = (~invalid_numeric) & (spending < 0)

    gates_ok = (~missing_sheet) & (~category_mismatch) & (~other_blocked)
    zero_spending_verif = (
        gates_ok & (~invalid_numeric) & (collections > 0) & (spending == 0)
    )
    is_valid_year = (
        gates_ok & (~invalid_numeric) & (collections > 0) & (spending > 0)
    )

    # Set suppression reasons deterministically in priority order.
    suppression = pd.Series("", index=df.index, dtype="object")
    suppression = np.where(
        zero_spending_verif,
        "positive_collections_zero_spending_pending_verification",
        suppression,
    )
    suppression = np.where(negative_spending, "negative_spending", suppression)
    suppression = np.where(
        nonpositive_collections, "invalid_or_zero_collections", suppression
    )
    suppression = np.where(invalid_numeric, "invalid_or_missing_numeric", suppression)
    suppression = np.where(
        other_blocked,
        np.where(status_norm != "", status_norm, "blocked_source_row"),
        suppression,
    )
    suppression = np.where(
        category_mismatch, "category_total_mismatch", suppression
    )
    suppression = np.where(
        missing_sheet, "missing_income_or_expenditure_sheet", suppression
    )

    ratio = pd.Series(np.nan, index=df.index, dtype="float64")
    ratio.loc[is_valid_year] = (
        spending.loc[is_valid_year] / collections.loc[is_valid_year]
    )

    ratio_capped = pd.Series(np.nan, index=df.index, dtype="float64")
    ratio_capped.loc[is_valid_year] = np.minimum(ratio.loc[is_valid_year], ratio_cap)

    gap_php = pd.Series(np.nan, index=df.index, dtype="float64")
    gap_php.loc[is_valid_year] = np.maximum(
        collections.loc[is_valid_year] - spending.loc[is_valid_year], 0.0
    )

    low_year = pd.Series(False, index=df.index, dtype=bool)
    low_year.loc[is_valid_year] = ratio.loc[is_valid_year] < float(threshold_t)

    untraceable_php = general_admin + others
    school_php = elementary + secondary

    untraceable_share = pd.Series(np.nan, index=df.index, dtype="float64")
    valid_spend_mask = is_valid_year & (spending > 0)
    untraceable_share.loc[valid_spend_mask] = (
        untraceable_php.loc[valid_spend_mask] / spending.loc[valid_spend_mask]
    )

    school_share = pd.Series(np.nan, index=df.index, dtype="float64")
    school_share.loc[valid_spend_mask] = (
        school_php.loc[valid_spend_mask] / spending.loc[valid_spend_mask]
    )

    df["collections_php"] = collections
    df["total_spending_php"] = spending
    df["general_admin_php"] = general_admin
    df["others_php"] = others
    df["elementary_php"] = elementary
    df["secondary_php"] = secondary
    df["untraceable_php"] = untraceable_php
    df["school_php"] = school_php
    df["ratio"] = ratio
    df["ratio_capped"] = ratio_capped
    df["gap_php"] = gap_php
    df["low_year"] = low_year
    df["untraceable_share"] = untraceable_share
    df["school_share"] = school_share
    df["is_valid_year"] = is_valid_year.astype(bool)
    df["is_zero_spending_verification"] = zero_spending_verif.astype(bool)
    df["verification_flag"] = np.where(
        zero_spending_verif, "positive_collections_zero_spending", ""
    )
    df["suppression_reason"] = suppression
    return df


def _merge_small_cohorts(
    class_counts: list[tuple[str, int]], min_cohort_size: int
) -> list[dict[str, Any]]:
    """Apply small_cohort_policy deterministically to ordered (class, count) pairs."""
    bins: list[dict[str, Any]] = [
        {
            "classes": [cls],
            "count": int(cnt),
            "min_rank": INCOME_CLASS_RANK[cls],
            "notes": [],
        }
        for cls, cnt in class_counts
        if cnt > 0
    ]
    if not bins:
        return []

    total = sum(b["count"] for b in bins)
    if total < min_cohort_size:
        merged_classes = [cls for b in bins for cls in b["classes"]]
        return [
            {
                "classes": merged_classes,
                "count": total,
                "min_rank": min(b["min_rank"] for b in bins),
                "eligible": False,
                "note": f"peer_group_below_minimum ({total} < {min_cohort_size})",
            }
        ]

    while len(bins) > 1:
        below = [
            (idx, b) for idx, b in enumerate(bins) if b["count"] < min_cohort_size
        ]
        if not below:
            break
        # Smallest bin below min_cohort_size; tie-breaker: lower class number.
        target_idx, target = min(
            below, key=lambda item: (item[1]["count"], item[1]["min_rank"])
        )
        neighbors: list[tuple[int, dict[str, Any]]] = []
        if target_idx > 0:
            neighbors.append((target_idx - 1, bins[target_idx - 1]))
        if target_idx < len(bins) - 1:
            neighbors.append((target_idx + 1, bins[target_idx + 1]))

        # Merge with adjacent bin having more units; tie-breaker: lower class number.
        partner_idx, partner = max(
            neighbors, key=lambda item: (item[1]["count"], -item[1]["min_rank"])
        )

        lo_idx, hi_idx = min(target_idx, partner_idx), max(target_idx, partner_idx)
        lo_bin, hi_bin = bins[lo_idx], bins[hi_idx]
        target_label = "+".join(target["classes"])
        partner_label = "+".join(partner["classes"])
        new_classes = lo_bin["classes"] + hi_bin["classes"]
        new_count = lo_bin["count"] + hi_bin["count"]
        note = (
            f"Merged {target_label} ({target['count']}) with {partner_label} "
            f"({partner['count']}) -> {'+'.join(new_classes)} ({new_count})"
        )
        merged_bin = {
            "classes": new_classes,
            "count": new_count,
            "min_rank": min(lo_bin["min_rank"], hi_bin["min_rank"]),
            "notes": lo_bin["notes"] + hi_bin["notes"] + [note],
        }
        bins = bins[:lo_idx] + [merged_bin] + bins[hi_idx + 1 :]

    for b in bins:
        b["eligible"] = b["count"] >= min_cohort_size
        b["note"] = "; ".join(b["notes"]) if b["notes"] else ""
    return bins


def assign_peer_groups(
    lgu_df: pd.DataFrame, min_cohort_size: int = 15
) -> pd.DataFrame:
    """Assign LGU peer groups by ``lgu_type x income_class`` with small-cohort merges.

    Implements ``config/rules.v1.json`` ``small_cohort_policy`` and
    ``missing_income_class_policy``.
    """
    df = lgu_df.copy()
    if df.empty:
        df["lgu_type"] = pd.Series(dtype="object")
        df["income_class_clean"] = pd.Series(dtype="object")
        df["peer_group"] = pd.Series(dtype="object")
        df["peer_group_size"] = pd.Series(dtype="int64")
        df["income_classes_merged"] = pd.Series(dtype="object")
        df["merge_note"] = pd.Series(dtype="object")
        df["peer_eligible"] = pd.Series(dtype=bool)
        df["peer_suppression_reason"] = pd.Series(dtype="object")
        return df

    type_col = _pick_col(df, "lgu_type", "type")
    if type_col is None:
        raise KeyError("lgu_df must include an 'lgu_type' column")
    ic_col = _pick_col(df, "income_class", "income_classification")

    df["lgu_type"] = df[type_col].map(_normalize_lgu_type)
    if ic_col is not None:
        df["income_class_clean"] = df[ic_col].map(_normalize_income_class)
    else:
        df["income_class_clean"] = None

    df["peer_group"] = None
    df["peer_group_size"] = 0
    df["income_classes_merged"] = ""
    df["merge_note"] = ""
    df["peer_eligible"] = False
    df["peer_suppression_reason"] = ""

    missing_ic = df["income_class_clean"].isna()
    df.loc[missing_ic, "merge_note"] = "missing_income_class"
    df.loc[missing_ic, "peer_suppression_reason"] = "missing_income_class"

    valid_df = df[~missing_ic]
    for lgu_type in sorted(valid_df["lgu_type"].unique()):
        sub = valid_df[valid_df["lgu_type"] == lgu_type]
        counts = sub["income_class_clean"].value_counts().to_dict()
        ordered_counts = [(cls, int(counts.get(cls, 0))) for cls in INCOME_CLASS_ORDER]
        final_bins = _merge_small_cohorts(ordered_counts, min_cohort_size)
        for b in final_bins:
            classes = b["classes"]
            group_name = f"{lgu_type}__{'_'.join(classes)}"
            merged_label = "+".join(classes)
            mask = (df["lgu_type"] == lgu_type) & (
                df["income_class_clean"].isin(classes)
            )
            df.loc[mask, "peer_group"] = group_name
            df.loc[mask, "peer_group_size"] = int(b["count"])
            df.loc[mask, "income_classes_merged"] = merged_label
            df.loc[mask, "merge_note"] = b["note"]
            df.loc[mask, "peer_eligible"] = bool(b["eligible"])
            df.loc[mask, "peer_suppression_reason"] = (
                "" if b["eligible"] else "peer_group_below_minimum"
            )

    df["peer_group_size"] = df["peer_group_size"].astype(int)
    df["peer_eligible"] = df["peer_eligible"].astype(bool)
    return df


def compute_sef_per_learner(
    annual_df: pd.DataFrame,
    enrolment_df: pd.DataFrame | None = None,
    start_year: int = 2022,
    end_year: int = 2024,
    min_valid_years: int = 2,
) -> pd.DataFrame:
    """Compute FY 2022–2024 average annual SEF spending and SEF per public learner.

    Only valid annual observations (excluding zero-spending verification rows,
    missing sheets, category mismatches, and zero/invalid collections) are counted.
    Requires at least ``min_valid_years`` (default 2) valid years; otherwise returns
    NaN with no imputation.
    """
    df = annual_df.copy()
    if "is_valid_year" not in df.columns:
        df = compute_annual_metrics(df)

    all_psgc = sorted(df["psgc10"].dropna().astype(str).unique())
    sub = df[
        (df["fiscal_year"] >= start_year)
        & (df["fiscal_year"] <= end_year)
        & (df["is_valid_year"])
    ].copy()

    rows: list[dict[str, Any]] = []
    grouped = {k: g for k, g in sub.groupby("psgc10", sort=False)} if not sub.empty else {}
    for psgc in all_psgc:
        grp = grouped.get(psgc)
        n_valid = int(len(grp)) if grp is not None else 0
        if n_valid >= min_valid_years:
            avg_spend = float(grp["total_spending_php"].mean())
            avg_school_spend = (
                float(grp["school_php"].mean())
                if grp["school_php"].notna().all()
                else np.nan
            )
        else:
            avg_spend = np.nan
            avg_school_spend = np.nan
        rows.append(
            {
                "psgc10": psgc,
                "sef_spending_years_2022_2024": n_valid,
                "avg_annual_spending_2022_2024_php": avg_spend,
                "avg_annual_school_spending_2022_2024_php": avg_school_spend,
            }
        )

    out = pd.DataFrame(rows)
    if out.empty:
        out = pd.DataFrame(
            {
                "psgc10": pd.Series(dtype="object"),
                "sef_spending_years_2022_2024": pd.Series(dtype="int64"),
                "avg_annual_spending_2022_2024_php": pd.Series(dtype="float64"),
                "avg_annual_school_spending_2022_2024_php": pd.Series(dtype="float64"),
            }
        )

    if enrolment_df is not None:
        enrol = enrolment_df.copy()
        enrol["psgc10"] = enrol["psgc10"].astype(str)
        learners_col = _pick_col(enrol, "public_learners", "learners")
        if learners_col is None:
            raise KeyError("enrolment_df must include 'public_learners'")
        enrol["_learners"] = pd.to_numeric(enrol[learners_col], errors="coerce")
        out = out.merge(
            enrol[["psgc10", "_learners"]], on="psgc10", how="left"
        )
        valid_den = (out["_learners"] > 0) & out[
            "avg_annual_spending_2022_2024_php"
        ].notna()
        out["sef_per_learner"] = np.where(
            valid_den,
            out["avg_annual_spending_2022_2024_php"] / out["_learners"],
            np.nan,
        )
        out["school_sef_per_learner"] = np.where(
            valid_den & out["avg_annual_school_spending_2022_2024_php"].notna(),
            out["avg_annual_school_spending_2022_2024_php"] / out["_learners"],
            np.nan,
        )
        out = out.drop(columns=["_learners"])

    return out


def compute_modified_z_scores(
    annual_df: pd.DataFrame,
    peer_df: pd.DataFrame | None = None,
    start_year: int = 2019,
    end_year: int = 2025,
    z_threshold: float = 3.5,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Compute NIST modified z-score ``0.6745 * (x - median) / MAD`` on single-year ratio.

    Evaluated within each ``(peer_group, fiscal_year)`` cohort for valid years in
    eligible peer groups. Flags ``|M| > z_threshold`` (default 3.5) and suppresses
    when the peer cohort is ineligible or ``MAD == 0``.

    Returns ``(annual_with_z_df, lgu_unusual_summary_df)``.
    """
    df = annual_df.copy()
    if "is_valid_year" not in df.columns:
        df = compute_annual_metrics(df)

    df["psgc10"] = df["psgc10"].astype(str)
    if peer_df is not None:
        peers = peer_df[["psgc10", "peer_group", "peer_eligible"]].copy()
        peers["psgc10"] = peers["psgc10"].astype(str)
        drop_cols = [c for c in ("peer_group", "peer_eligible") if c in df.columns]
        if drop_cols:
            df = df.drop(columns=drop_cols)
        df = df.merge(peers, on="psgc10", how="left")

    if "peer_eligible" not in df.columns:
        df["peer_eligible"] = False
    else:
        df["peer_eligible"] = df["peer_eligible"].fillna(False).astype(bool)
    if "peer_group" not in df.columns:
        df["peer_group"] = None

    df["modified_z"] = np.nan
    df["is_unusual_year"] = False
    df["z_suppression_reason"] = ""

    in_window = (df["fiscal_year"] >= start_year) & (df["fiscal_year"] <= end_year)
    ineligible_mask = in_window & df["is_valid_year"] & (~df["peer_eligible"])
    df.loc[ineligible_mask, "z_suppression_reason"] = "peer_group_below_minimum"

    eligible_mask = (
        in_window & df["is_valid_year"] & df["peer_eligible"] & df["peer_group"].notna()
    )
    for (pg, fy), idx in df[eligible_mask].groupby(["peer_group", "fiscal_year"]).groups.items():
        vals = df.loc[idx, "ratio"].dropna()
        if len(vals) < 2:
            df.loc[idx, "z_suppression_reason"] = "peer_group_below_minimum"
            continue
        med = float(np.median(vals))
        mad = float(np.median(np.abs(vals - med)))
        if mad <= 0.0:
            df.loc[idx, "z_suppression_reason"] = "zero_median_absolute_deviation"
            continue
        z_vals = 0.6745 * (df.loc[vals.index, "ratio"] - med) / mad
        df.loc[vals.index, "modified_z"] = z_vals
        df.loc[vals.index, "is_unusual_year"] = z_vals.abs() > float(z_threshold)

    df["is_unusual_year"] = df["is_unusual_year"].astype(bool)

    all_psgc = sorted(df["psgc10"].unique())
    win_df = df[in_window]
    grouped = {k: g for k, g in win_df.groupby("psgc10", sort=False)} if not win_df.empty else {}
    summary_rows: list[dict[str, Any]] = []
    for psgc in all_psgc:
        grp = grouped.get(psgc)
        if grp is None or grp.empty:
            summary_rows.append(
                {
                    "psgc10": psgc,
                    "has_unusual_year": False,
                    "unusual_years": "",
                    "max_abs_modified_z": np.nan,
                }
            )
            continue
        unusual = grp[grp["is_unusual_year"]]
        years_str = ",".join(
            str(int(y)) for y in sorted(unusual["fiscal_year"].unique())
        )
        z_abs = grp["modified_z"].dropna().abs()
        summary_rows.append(
            {
                "psgc10": psgc,
                "has_unusual_year": bool(len(unusual) > 0),
                "unusual_years": years_str,
                "max_abs_modified_z": float(z_abs.max()) if len(z_abs) > 0 else np.nan,
            }
        )

    summary_df = pd.DataFrame(summary_rows)
    return df, summary_df


def compute_window_metrics(
    annual_df: pd.DataFrame,
    start_year: int = 2019,
    end_year: int = 2025,
    threshold_t: float = 0.60,
    low_years_k: int = 4,
    ratio_cap: float = 1.5,
    min_valid_years: int = 5,
    min_volatility_years: int = 4,
    peer_df: pd.DataFrame | None = None,
) -> pd.DataFrame:
    """Compute PRD §6.2 per-LGU window metrics over ``[start_year, end_year]``.

    Adopts the PRD v1.1 coverage rule (7 Dec 2026) requiring ``years_valid >= 5``
    by default for ``coverage_eligible`` and ``chronic``. Recomputes ``ratio_capped``
    and ``low_year`` on valid years using the supplied ``threshold_t`` and
    ``ratio_cap``. Also attaches FY 2022–2024 average spending helpers for
    ``sef_per_learner`` and optional modified z-score unusual-year flags when
    ``peer_df`` (or peer columns) is supplied.
    """
    df = annual_df.copy()
    if "is_valid_year" not in df.columns or "ratio" not in df.columns:
        df = compute_annual_metrics(df, threshold_t=threshold_t, ratio_cap=ratio_cap)
    else:
        # Recompute threshold/cap-dependent columns deterministically on valid years.
        valid = df["is_valid_year"].astype(bool)
        df["ratio_capped"] = np.where(
            valid, np.minimum(df["ratio"], float(ratio_cap)), np.nan
        )
        df["low_year"] = np.where(
            valid, df["ratio"] < float(threshold_t), False
        ).astype(bool)

    df["psgc10"] = df["psgc10"].astype(str)
    total_years = int(end_year - start_year + 1)

    win = df[(df["fiscal_year"] >= start_year) & (df["fiscal_year"] <= end_year)].copy()
    all_psgc = sorted(df["psgc10"].unique())
    grouped = {k: g for k, g in win.groupby("psgc10", sort=False)} if not win.empty else {}

    rows: list[dict[str, Any]] = []
    for psgc in all_psgc:
        grp = grouped.get(psgc)
        if grp is None or grp.empty:
            rows.append(
                {
                    "psgc10": psgc,
                    "years_valid": 0,
                    "total_window_years": total_years,
                    "coverage_label": f"0 of {total_years}",
                    "coverage_eligible": False,
                    "pooled_ratio": np.nan,
                    "pooled_ratio_capped": np.nan,
                    "low_years": 0,
                    "chronic": False,
                    "gap_php_total": 0.0,
                    "volatility": np.nan,
                    "untraceable_share_pooled": np.nan,
                    "school_share_pooled": np.nan,
                    "total_collections_window_php": 0.0,
                    "total_spending_window_php": 0.0,
                    "total_untraceable_window_php": 0.0,
                    "total_spending_with_trace_php": 0.0,
                    "has_zero_spending_verification": False,
                    "zero_spending_verification_years": "",
                }
            )
            continue

        valid_grp = grp[grp["is_valid_year"]]
        years_valid = int(len(valid_grp))
        coverage_eligible = bool(years_valid >= min_valid_years)

        tot_coll = float(valid_grp["collections_php"].sum()) if years_valid > 0 else 0.0
        tot_spend = (
            float(valid_grp["total_spending_php"].sum()) if years_valid > 0 else 0.0
        )
        pooled_ratio = (
            tot_spend / tot_coll if (years_valid > 0 and tot_coll > 0.0) else np.nan
        )
        pooled_ratio_capped = (
            min(pooled_ratio, float(ratio_cap)) if not np.isnan(pooled_ratio) else np.nan
        )

        low_years = int(valid_grp["low_year"].sum()) if years_valid > 0 else 0
        chronic = bool((low_years >= low_years_k) and coverage_eligible)
        gap_total = float(valid_grp["gap_php"].sum()) if years_valid > 0 else 0.0

        if years_valid >= min_volatility_years:
            volatility = float(np.std(valid_grp["ratio_capped"].to_numpy(), ddof=1))
        else:
            volatility = np.nan

        trace_valid = valid_grp[
            (valid_grp["total_spending_php"] > 0) & valid_grp["untraceable_php"].notna()
        ]
        tot_untraceable = float(trace_valid["untraceable_php"].sum())
        tot_spend_trace = float(trace_valid["total_spending_php"].sum())
        untraceable_pooled = (
            tot_untraceable / tot_spend_trace if tot_spend_trace > 0.0 else np.nan
        )

        school_valid = valid_grp[
            (valid_grp["total_spending_php"] > 0) & valid_grp["school_php"].notna()
        ]
        tot_spend_school = float(school_valid["total_spending_php"].sum())
        school_pooled = (
            float(school_valid["school_php"].sum()) / tot_spend_school
            if tot_spend_school > 0.0
            else np.nan
        )

        verif_grp = grp[grp["is_zero_spending_verification"]]
        has_verif = bool(len(verif_grp) > 0)
        verif_years = ",".join(
            str(int(y)) for y in sorted(verif_grp["fiscal_year"].unique())
        )

        rows.append(
            {
                "psgc10": psgc,
                "years_valid": years_valid,
                "total_window_years": total_years,
                "coverage_label": f"{years_valid} of {total_years}",
                "coverage_eligible": coverage_eligible,
                "pooled_ratio": pooled_ratio,
                "pooled_ratio_capped": pooled_ratio_capped,
                "low_years": low_years,
                "chronic": chronic,
                "gap_php_total": gap_total,
                "volatility": volatility,
                "untraceable_share_pooled": untraceable_pooled,
                "school_share_pooled": school_pooled,
                "total_collections_window_php": tot_coll,
                "total_spending_window_php": tot_spend,
                "total_untraceable_window_php": tot_untraceable,
                "total_spending_with_trace_php": tot_spend_trace,
                "has_zero_spending_verification": has_verif,
                "zero_spending_verification_years": verif_years,
            }
        )

    out = pd.DataFrame(rows)

    # Attach FY 2022-2024 spending average helper for sef_per_learner.
    spl = compute_sef_per_learner(df)
    out = out.merge(spl, on="psgc10", how="left")

    # Attach modified z-score unusual year flags when peer info is available.
    if peer_df is not None or (
        "peer_group" in df.columns and "peer_eligible" in df.columns
    ):
        _, z_summary = compute_modified_z_scores(
            df, peer_df=peer_df, start_year=start_year, end_year=end_year
        )
        out = out.merge(z_summary, on="psgc10", how="left")
    else:
        out["has_unusual_year"] = False
        out["unusual_years"] = ""
        out["max_abs_modified_z"] = np.nan

    return out


def compute_need_gap(
    lgu_window_df: pd.DataFrame,
    lgu_poverty_df: pd.DataFrame,
    lgu_enrolment_df: pd.DataFrame,
    poverty_weight: float = 0.75,
    crowding_weight: float = 0.25,
    exclude_cv_gt_20: bool = False,
    crowding_only: bool = False,
    poverty_only: bool = False,
) -> pd.DataFrame:
    """Compute PRD §6.3.1 Need gap for cities and municipalities within peer groups.

    Province governments receive NaN for ``need_score``, ``resource_pct``, and
    ``need_gap``. Percentiles use ``(average_rank - 1) / (n - 1)`` within each
    eligible peer group over non-province LGUs with valid observations.
    """
    if crowding_only and poverty_only:
        raise ValueError("crowding_only and poverty_only cannot both be True")

    df = lgu_window_df.copy()
    df["psgc10"] = df["psgc10"].astype(str)

    if "lgu_type" in df.columns:
        df["lgu_type"] = df["lgu_type"].map(_normalize_lgu_type)
    else:
        df["lgu_type"] = ""

    if "peer_eligible" in df.columns:
        df["peer_eligible"] = df["peer_eligible"].fillna(False).astype(bool)
    else:
        df["peer_eligible"] = df["peer_group"].notna() if "peer_group" in df.columns else False

    # Prepare poverty inputs.
    pov = lgu_poverty_df.copy()
    pov["psgc10"] = pov["psgc10"].astype(str)
    pov_col = _pick_col(
        pov, "poverty_incidence_pct", "poverty_incidence", "poverty_2023", "poverty_pct"
    )
    cv_col = _pick_col(pov, "estimate_cv_pct", "poverty_cv_pct", "cv_pct")
    pov_clean = pd.DataFrame({"psgc10": pov["psgc10"]})
    pov_clean["poverty_incidence_pct"] = (
        pd.to_numeric(pov[pov_col], errors="coerce") if pov_col else np.nan
    )
    pov_clean["poverty_cv_pct"] = (
        pd.to_numeric(pov[cv_col], errors="coerce") if cv_col else np.nan
    )
    if "poverty_cv_gt_20" in pov.columns:
        pov_clean["poverty_cv_gt_20"] = pov["poverty_cv_gt_20"].fillna(False).astype(bool)
    else:
        pov_clean["poverty_cv_gt_20"] = (
            pov_clean["poverty_cv_pct"].notna() & (pov_clean["poverty_cv_pct"] > 20.0)
        )
    pov_clean = pov_clean.drop_duplicates(subset=["psgc10"])

    # Prepare enrolment inputs.
    enrol = lgu_enrolment_df.copy()
    enrol["psgc10"] = enrol["psgc10"].astype(str)
    learners_col = _pick_col(enrol, "public_learners", "learners")
    schools_col = _pick_col(enrol, "public_schools", "schools")
    lps_col = _pick_col(enrol, "learners_per_school")
    enrol_clean = pd.DataFrame({"psgc10": enrol["psgc10"]})
    enrol_clean["public_learners"] = (
        pd.to_numeric(enrol[learners_col], errors="coerce") if learners_col else np.nan
    )
    enrol_clean["public_schools"] = (
        pd.to_numeric(enrol[schools_col], errors="coerce") if schools_col else np.nan
    )
    if lps_col is not None:
        enrol_clean["learners_per_school"] = pd.to_numeric(
            enrol[lps_col], errors="coerce"
        )
    else:
        valid_schools = enrol_clean["public_schools"] > 0
        enrol_clean["learners_per_school"] = np.where(
            valid_schools,
            enrol_clean["public_learners"] / enrol_clean["public_schools"],
            np.nan,
        )
    enrol_clean = enrol_clean.drop_duplicates(subset=["psgc10"])

    # Merge onto window frame (dropping old copies if re-computed).
    for col in (
        "poverty_incidence_pct",
        "poverty_cv_pct",
        "poverty_cv_gt_20",
        "public_learners",
        "public_schools",
        "learners_per_school",
    ):
        if col in df.columns:
            df = df.drop(columns=[col])

    df = df.merge(pov_clean, on="psgc10", how="left")
    df = df.merge(enrol_clean, on="psgc10", how="left")
    df["poverty_cv_gt_20"] = df["poverty_cv_gt_20"].fillna(False).astype(bool)

    # Compute sef_per_learner if not already explicitly provided.
    if "sef_per_learner" not in df.columns:
        avg_col = _pick_col(df, "avg_annual_spending_2022_2024_php")
        if avg_col is not None:
            valid_spl = df[avg_col].notna() & (df["public_learners"] > 0)
            df["sef_per_learner"] = np.where(
                valid_spl, df[avg_col] / df["public_learners"], np.nan
            )
        else:
            df["sef_per_learner"] = np.nan

    is_city_mun = df["lgu_type"] != "province_government"
    peer_ok = is_city_mun & df["peer_eligible"] & df["peer_group"].notna()

    # Raw values gated to eligible city/municipalities (province_government -> NaN).
    pov_raw = pd.Series(np.nan, index=df.index, dtype="float64")
    pov_raw_mask = peer_ok & df["poverty_incidence_pct"].notna()
    if exclude_cv_gt_20:
        pov_raw_mask = pov_raw_mask & (~df["poverty_cv_gt_20"])
    pov_raw.loc[pov_raw_mask] = df.loc[pov_raw_mask, "poverty_incidence_pct"]

    # Also compute CV-excluded poverty raw for sensitivity pass.
    pov_raw_cv_excl = pd.Series(np.nan, index=df.index, dtype="float64")
    pov_cv_excl_mask = (
        peer_ok & df["poverty_incidence_pct"].notna() & (~df["poverty_cv_gt_20"])
    )
    pov_raw_cv_excl.loc[pov_cv_excl_mask] = df.loc[
        pov_cv_excl_mask, "poverty_incidence_pct"
    ]

    crowd_raw = pd.Series(np.nan, index=df.index, dtype="float64")
    crowd_mask = peer_ok & df["learners_per_school"].notna()
    crowd_raw.loc[crowd_mask] = df.loc[crowd_mask, "learners_per_school"]

    res_raw = pd.Series(np.nan, index=df.index, dtype="float64")
    res_mask = peer_ok & df["sef_per_learner"].notna()
    res_raw.loc[res_mask] = df.loc[res_mask, "sef_per_learner"]

    poverty_pct = pd.Series(np.nan, index=df.index, dtype="float64")
    poverty_pct_cv_excl = pd.Series(np.nan, index=df.index, dtype="float64")
    crowding_pct = pd.Series(np.nan, index=df.index, dtype="float64")
    resource_pct = pd.Series(np.nan, index=df.index, dtype="float64")

    for _, idx in df[peer_ok].groupby("peer_group", sort=False).groups.items():
        poverty_pct.loc[idx] = _peer_percentile(pov_raw.loc[idx])
        poverty_pct_cv_excl.loc[idx] = _peer_percentile(pov_raw_cv_excl.loc[idx])
        crowding_pct.loc[idx] = _peer_percentile(crowd_raw.loc[idx])
        resource_pct.loc[idx] = _peer_percentile(res_raw.loc[idx])

    if poverty_only:
        need_score = poverty_pct.copy()
    elif crowding_only:
        need_score = crowding_pct.copy()
    else:
        w_sum = float(poverty_weight) + float(crowding_weight)
        if w_sum <= 0:
            raise ValueError("poverty_weight + crowding_weight must be positive")
        w_p = float(poverty_weight) / w_sum
        w_c = float(crowding_weight) / w_sum
        both_valid = poverty_pct.notna() & crowding_pct.notna()
        need_score = pd.Series(np.nan, index=df.index, dtype="float64")
        need_score.loc[both_valid] = (
            w_p * poverty_pct.loc[both_valid] + w_c * crowding_pct.loc[both_valid]
        )

    need_gap = need_score - resource_pct

    # Precompute sensitivity variants of need_gap cleanly.
    if not crowding_only:
        w_sum = float(poverty_weight) + float(crowding_weight)
        w_p = float(poverty_weight) / w_sum if w_sum > 0 else 0.75
        w_c = float(crowding_weight) / w_sum if w_sum > 0 else 0.25
        cv_excl_valid = poverty_pct_cv_excl.notna() & crowding_pct.notna()
        need_score_cv_excl = pd.Series(np.nan, index=df.index, dtype="float64")
        need_score_cv_excl.loc[cv_excl_valid] = (
            w_p * poverty_pct_cv_excl.loc[cv_excl_valid]
            + w_c * crowding_pct.loc[cv_excl_valid]
        )
        need_gap_cv_excluded = need_score_cv_excl - resource_pct
    else:
        need_gap_cv_excluded = need_gap.copy()

    need_gap_poverty_only = poverty_pct - resource_pct

    # Suppress raw inputs/flags for province governments explicitly.
    df.loc[~is_city_mun, "poverty_incidence_pct"] = np.nan
    df.loc[~is_city_mun, "sef_per_learner"] = np.nan

    df["poverty_pct"] = poverty_pct
    df["crowding_pct"] = crowding_pct
    df["resource_pct"] = resource_pct
    df["need_score"] = need_score
    df["need_gap"] = need_gap
    df["need_gap_cv_excluded"] = need_gap_cv_excluded
    df["need_gap_poverty_only"] = need_gap_poverty_only
    df["crowding_alert"] = (
        is_city_mun & crowding_pct.notna() & (crowding_pct >= 0.75)
    ).astype(bool)
    return df


def _score_components_and_risk(
    df: pd.DataFrame,
    weights: dict[str, float],
    need_gap_col: str,
    min_valid_years: int,
    min_volatility_years: int,
) -> pd.DataFrame:
    """Compute peer-group component percentiles (S, T, N, V), contributions, and risk."""
    work = df.copy()
    scorable = (
        work["peer_eligible"].astype(bool)
        & work["peer_group"].notna()
        & (work["years_valid"] >= min_valid_years)
    )
    if "coverage_eligible" in work.columns:
        scorable = scorable & work["coverage_eligible"].astype(bool)

    s_raw = pd.Series(np.nan, index=work.index, dtype="float64")
    s_mask = scorable & work["pooled_ratio_capped"].notna()
    s_raw.loc[s_mask] = -work.loc[s_mask, "pooled_ratio_capped"]

    t_raw = pd.Series(np.nan, index=work.index, dtype="float64")
    t_mask = scorable & work["untraceable_share_pooled"].notna()
    t_raw.loc[t_mask] = work.loc[t_mask, "untraceable_share_pooled"]

    n_raw = pd.Series(np.nan, index=work.index, dtype="float64")
    is_city_mun = work["lgu_type"] != "province_government"
    n_mask = scorable & is_city_mun & work[need_gap_col].notna()
    n_raw.loc[n_mask] = work.loc[n_mask, need_gap_col]

    v_raw = pd.Series(np.nan, index=work.index, dtype="float64")
    v_mask = (
        scorable
        & (work["years_valid"] >= min_volatility_years)
        & work["volatility"].notna()
    )
    v_raw.loc[v_mask] = work.loc[v_mask, "volatility"]

    S = pd.Series(np.nan, index=work.index, dtype="float64")
    T = pd.Series(np.nan, index=work.index, dtype="float64")
    N = pd.Series(np.nan, index=work.index, dtype="float64")
    V = pd.Series(np.nan, index=work.index, dtype="float64")

    for _, idx in work[scorable].groupby("peer_group", sort=False).groups.items():
        S.loc[idx] = _peer_percentile(s_raw.loc[idx])
        T.loc[idx] = _peer_percentile(t_raw.loc[idx])
        N.loc[idx] = _peer_percentile(n_raw.loc[idx])
        V.loc[idx] = _peer_percentile(v_raw.loc[idx])

    comp_map = {"S": (S, weights["spending"]), "T": (T, weights["traceability"]), "N": (N, weights["need"]), "V": (V, weights["volatility"])}

    avail_weight_sum = pd.Series(0.0, index=work.index, dtype="float64")
    weighted_sum = pd.Series(0.0, index=work.index, dtype="float64")
    for comp_series, w in comp_map.values():
        avail = comp_series.notna()
        avail_weight_sum.loc[avail] += w
        weighted_sum.loc[avail] += w * comp_series.loc[avail]

    has_risk = scorable & (avail_weight_sum > 0.0)
    risk = pd.Series(np.nan, index=work.index, dtype="float64")
    risk.loc[has_risk] = weighted_sum.loc[has_risk] / avail_weight_sum.loc[has_risk]

    work["S"] = S
    work["T"] = T
    work["N"] = N
    work["V"] = V
    work["available_weight_sum"] = np.where(has_risk, avail_weight_sum, np.nan)
    for label, (comp_series, w) in comp_map.items():
        avail = has_risk & comp_series.notna()
        eff_w = pd.Series(np.nan, index=work.index, dtype="float64")
        eff_w.loc[avail] = w / avail_weight_sum.loc[avail]
        contrib = pd.Series(np.nan, index=work.index, dtype="float64")
        contrib.loc[avail] = eff_w.loc[avail] * comp_series.loc[avail]
        work[f"weight_{label}_eff"] = eff_w
        work[f"contrib_{label}"] = contrib

    missing_labels: list[str] = []
    for idx in work.index:
        missing = [lbl for lbl, (cs, _) in comp_map.items() if pd.isna(cs.loc[idx])]
        missing_labels.append(",".join(missing))
    work["missing_components"] = missing_labels
    work["risk"] = risk
    return work


def compute_risk_and_sensitivity(
    window_df: pd.DataFrame,
    need_df: pd.DataFrame,
    weights: dict[str, float] | None = None,
    robust_top_fraction: float = 0.10,
    min_valid_years: int = 5,
    min_volatility_years: int = 4,
) -> tuple[pd.DataFrame, dict[str, float]]:
    """Compute PRD §6.3–6.4 peer-percentile risk score, sensitivity, and robust flags.

    Missing components are never imputed; available weights are renormalized so that
    ``contrib_S + contrib_T + contrib_N + contrib_V`` equals ``risk`` exactly.

    Returns ``(risk_df, spearman_stability_dict)``.
    """
    base_weights = _normalize_weights(weights)

    win = window_df.copy()
    win["psgc10"] = win["psgc10"].astype(str)

    need = need_df.copy()
    need["psgc10"] = need["psgc10"].astype(str)
    need_override_cols = {
        "need_gap",
        "need_gap_cv_excluded",
        "need_gap_poverty_only",
        "poverty_pct",
        "crowding_pct",
        "resource_pct",
        "need_score",
        "crowding_alert",
        "poverty_cv_gt_20",
        "poverty_incidence_pct",
        "learners_per_school",
        "sef_per_learner",
    }
    drop_from_win = [
        c for c in need.columns if c in need_override_cols and c in win.columns
    ]
    if drop_from_win:
        win = win.drop(columns=drop_from_win)
    need_cols = [c for c in need.columns if c == "psgc10" or c not in win.columns]
    merged = win.merge(need[need_cols], on="psgc10", how="left")

    if "lgu_type" in merged.columns:
        merged["lgu_type"] = merged["lgu_type"].map(_normalize_lgu_type)
    else:
        merged["lgu_type"] = ""

    if "peer_eligible" in merged.columns:
        merged["peer_eligible"] = merged["peer_eligible"].fillna(False).astype(bool)
    else:
        merged["peer_eligible"] = (
            merged["peer_group"].notna() if "peer_group" in merged.columns else False
        )

    if "coverage_eligible" not in merged.columns:
        merged["coverage_eligible"] = merged["years_valid"] >= min_valid_years

    if "need_gap_cv_excluded" not in merged.columns:
        if "poverty_cv_gt_20" in merged.columns:
            merged["need_gap_cv_excluded"] = np.where(
                merged["poverty_cv_gt_20"].fillna(False).astype(bool),
                np.nan,
                merged["need_gap"],
            )
        else:
            merged["need_gap_cv_excluded"] = merged["need_gap"]

    if "need_gap_poverty_only" not in merged.columns:
        if "poverty_pct" in merged.columns and "resource_pct" in merged.columns:
            merged["need_gap_poverty_only"] = (
                merged["poverty_pct"] - merged["resource_pct"]
            )
        else:
            merged["need_gap_poverty_only"] = merged["need_gap"]

    base = _score_components_and_risk(
        merged,
        base_weights,
        need_gap_col="need_gap",
        min_valid_years=min_valid_years,
        min_volatility_years=min_volatility_years,
    )

    # Sensitivity settings from PRD §6.4.
    sensitivity_configs: dict[str, tuple[dict[str, float], str]] = {
        "equal": (SENSITIVITY_WEIGHTS["equal"], "need_gap"),
        "spending_heavy": (SENSITIVITY_WEIGHTS["spending_heavy"], "need_gap"),
        "traceability_heavy": (SENSITIVITY_WEIGHTS["traceability_heavy"], "need_gap"),
        "cv_gt_20_excluded": (base_weights, "need_gap_cv_excluded"),
        "poverty_only": (base_weights, "need_gap_poverty_only"),
    }

    spearman_stability: dict[str, float] = {}
    top_masks: list[pd.Series] = []

    def _top_fraction_mask(score_series: pd.Series) -> pd.Series:
        valid_scores = score_series.dropna()
        if valid_scores.empty:
            return pd.Series(False, index=score_series.index, dtype=bool)
        cutoff = float(np.quantile(valid_scores, 1.0 - float(robust_top_fraction)))
        return (score_series.notna() & (score_series >= cutoff - 1e-12)).astype(bool)

    top_masks.append(_top_fraction_mask(base["risk"]))

    for setting_name, (cfg_weights, ng_col) in sensitivity_configs.items():
        alt = _score_components_and_risk(
            merged,
            cfg_weights,
            need_gap_col=ng_col,
            min_valid_years=min_valid_years,
            min_volatility_years=min_volatility_years,
        )
        base[f"risk_{setting_name}"] = alt["risk"]
        top_masks.append(_top_fraction_mask(alt["risk"]))

        both = base["risk"].notna() & alt["risk"].notna()
        if int(both.sum()) >= 2:
            rho = spearmanr(base.loc[both, "risk"], alt.loc[both, "risk"]).statistic
            spearman_stability[setting_name] = (
                float(rho) if not np.isnan(rho) else np.nan
            )
        else:
            spearman_stability[setting_name] = np.nan

    robust = pd.Series(True, index=base.index, dtype=bool)
    for m in top_masks:
        robust = robust & m
    base["robust_flag"] = (base["risk"].notna() & robust).astype(bool)

    # Deterministic ranking across scorable LGUs.
    scorable_idx = base[base["risk"].notna()].sort_values(
        by=["risk", "pooled_ratio", "gap_php_total", "psgc10"],
        ascending=[False, True, False, True],
    ).index
    base["risk_rank"] = np.nan
    base.loc[scorable_idx, "risk_rank"] = np.arange(1, len(scorable_idx) + 1, dtype=float)
    base.attrs["spearman_stability"] = dict(spearman_stability)
    return base, spearman_stability


def assign_action_typology(
    risk_df: pd.DataFrame,
    need_gap_threshold: float = 0.50,
    untraceable_threshold: float = 1.0 - 1e-9,
    high_untraceable_percentile: float = 0.90,
) -> pd.DataFrame:
    """Assign each LGU to exactly one PRD §6.5 action group, secondary tags,
    within-group ranks, and fired PRD §7.5 action prompts.
    """
    df = risk_df.copy()
    if df.empty:
        df["action_group"] = pd.Series(dtype="object")
        df["group_rank"] = pd.Series(dtype="float64")
        df["secondary_tags"] = pd.Series(dtype="object")
        df["fired_action_ids"] = pd.Series(dtype="object")
        df["fired_actions"] = pd.Series(dtype="object")
        df["disclaimer"] = pd.Series(dtype="object")
        return df

    df["psgc10"] = df["psgc10"].astype(str)
    coverage_ok = df["coverage_eligible"].fillna(False).astype(bool)
    chronic = df["chronic"].fillna(False).astype(bool) & coverage_ok
    has_verif = (
        df["has_zero_spending_verification"].fillna(False).astype(bool)
        if "has_zero_spending_verification" in df.columns
        else pd.Series(False, index=df.index, dtype=bool)
    )
    verif_years = (
        df["zero_spending_verification_years"].fillna("").astype(str)
        if "zero_spending_verification_years" in df.columns
        else pd.Series("", index=df.index, dtype="object")
    )
    need_gap = (
        pd.to_numeric(df["need_gap"], errors="coerce")
        if "need_gap" in df.columns
        else pd.Series(np.nan, index=df.index, dtype="float64")
    )
    untraceable = (
        pd.to_numeric(df["untraceable_share_pooled"], errors="coerce")
        if "untraceable_share_pooled" in df.columns
        else pd.Series(np.nan, index=df.index, dtype="float64")
    )

    high_need = need_gap.notna() & (need_gap >= float(need_gap_threshold))
    low_or_na_need = need_gap.isna() | (need_gap < float(need_gap_threshold))

    # Mutual exclusivity in exact PRD §6.5 order 1..6.
    g1 = chronic & high_need
    g2 = (~g1) & chronic & low_or_na_need
    g3 = (~g1) & (~g2) & coverage_ok & (~chronic) & high_need
    g4 = (
        (~g1)
        & (~g2)
        & (~g3)
        & coverage_ok
        & untraceable.notna()
        & (untraceable >= float(untraceable_threshold))
    )
    # Option B (decided 2026-12-07): zero-spending years are already excluded from
    # scoring, so an LGU with >= min valid years keeps its group and gets a
    # "verify_fy_..." tag plus a data-verification prompt instead of being suppressed.
    g5 = (~g1) & (~g2) & (~g3) & (~g4) & (~coverage_ok)

    action_group = pd.Series("No major flag", index=df.index, dtype="object")
    action_group.loc[g5] = "Insufficient data"
    action_group.loc[g4] = "Reporting fix"
    action_group.loc[g3] = "National support candidate"
    action_group.loc[g2] = "Technical assistance"
    action_group.loc[g1] = "Priority review"
    df["action_group"] = action_group

    # Secondary tags and fired PRD §7.5 action prompts.
    t_pct = (
        pd.to_numeric(df["T"], errors="coerce")
        if "T" in df.columns
        else pd.Series(np.nan, index=df.index, dtype="float64")
    )
    n_pct = (
        pd.to_numeric(df["N"], errors="coerce")
        if "N" in df.columns
        else pd.Series(np.nan, index=df.index, dtype="float64")
    )
    high_trace = (t_pct.notna() & (t_pct >= float(high_untraceable_percentile))) | (
        untraceable.notna() & (untraceable >= float(untraceable_threshold))
    )
    crowding_alert = (
        df["crowding_alert"].fillna(False).astype(bool)
        if "crowding_alert" in df.columns
        else pd.Series(False, index=df.index, dtype=bool)
    )
    robust_flag = (
        df["robust_flag"].fillna(False).astype(bool)
        if "robust_flag" in df.columns
        else pd.Series(False, index=df.index, dtype=bool)
    )
    unusual_year = (
        df["has_unusual_year"].fillna(False).astype(bool)
        if "has_unusual_year" in df.columns
        else pd.Series(False, index=df.index, dtype=bool)
    )
    pov_cv_gt_20 = (
        df["poverty_cv_gt_20"].fillna(False).astype(bool)
        if "poverty_cv_gt_20" in df.columns
        else pd.Series(False, index=df.index, dtype=bool)
    )

    tags_col: list[list[str]] = []
    action_ids_col: list[list[str]] = []
    actions_col: list[list[dict[str, str]]] = []

    for idx in df.index:
        grp = action_group.loc[idx]
        tags: list[str] = []
        if grp in {"Priority review", "Technical assistance", "National support candidate"} and bool(
            high_trace.loc[idx]
        ):
            tags.append("untraceable")
        if bool(crowding_alert.loc[idx]):
            tags.append("crowding_alert")
        if bool(robust_flag.loc[idx]):
            tags.append("robust_flag")
        if bool(unusual_year.loc[idx]):
            tags.append("unusual_year")
        if bool(has_verif.loc[idx]) and bool(coverage_ok.loc[idx]):
            yrs = str(verif_years.loc[idx] or "").replace(",", "_")
            tags.append(f"verify_fy_{yrs}" if yrs else "verify_fy")
        tags_col.append(tags)

        fired_ids: list[str] = []
        if bool(chronic.loc[idx]):
            fired_ids.append("chronic_low_ratio")
        # PRD v1.2 §7.5: same rule as typology group 1 (chronic and need gap >= threshold).
        if bool(g1.loc[idx]):
            fired_ids.append("high_need_chronic")
        if bool(g3.loc[idx]):
            fired_ids.append("national_support_candidate")
        if bool(crowding_alert.loc[idx]):
            fired_ids.append("crowding_alert")
        if bool(high_trace.loc[idx]) and bool(coverage_ok.loc[idx]):
            fired_ids.append("high_traceability_share")
        if bool(robust_flag.loc[idx]):
            fired_ids.append("robust_risk")
        if bool(unusual_year.loc[idx]):
            fired_ids.append("unusual_year")
        if (not bool(coverage_ok.loc[idx])) or bool(has_verif.loc[idx]) or bool(
            pov_cv_gt_20.loc[idx]
        ):
            fired_ids.append("data_verification")

        action_ids_col.append(fired_ids)
        actions_col.append(
            [{"id": aid, "follow_up": ACTION_FOLLOW_UPS[aid]} for aid in fired_ids]
        )

    df["secondary_tags"] = tags_col
    df["fired_action_ids"] = action_ids_col
    df["fired_actions"] = actions_col
    df["disclaimer"] = MANDATORY_DISCLAIMER

    # Within-group deterministic ranking (PRD §6.5).
    sort_specs: dict[str, tuple[list[str], list[bool]]] = {
        "Priority review": (["S", "gap_php_total", "psgc10"], [False, False, True]),
        "Technical assistance": (["S", "gap_php_total", "psgc10"], [False, False, True]),
        "National support candidate": (
            ["need_gap", "S", "psgc10"],
            [False, False, True],
        ),
        "Reporting fix": (
            ["total_spending_window_php", "untraceable_share_pooled", "psgc10"],
            [False, False, True],
        ),
        "Insufficient data": (
            ["years_valid", "total_collections_window_php", "psgc10"],
            [False, False, True],
        ),
        "No major flag": (["risk", "gap_php_total", "psgc10"], [False, False, True]),
    }

    df["group_rank"] = np.nan
    for grp_name, (cols, asc) in sort_specs.items():
        sub = df[df["action_group"] == grp_name]
        if sub.empty:
            continue
        use_cols = [c for c in cols if c in sub.columns]
        use_asc = [a for c, a in zip(cols, asc) if c in sub.columns]
        ordered_idx = sub.sort_values(
            by=use_cols, ascending=use_asc, na_position="last"
        ).index
        df.loc[ordered_idx, "group_rank"] = np.arange(
            1, len(ordered_idx) + 1, dtype=float
        )

    return df


def _aggregate_subset_by_region(
    subset_df: pd.DataFrame, region_codes: list[str]
) -> pd.DataFrame:
    """Aggregate an LGU subset (either city/mun or province_government) by region."""
    rows: list[dict[str, Any]] = []
    grouped = (
        {k: g for k, g in subset_df.groupby("region_code", sort=False)}
        if not subset_df.empty
        else {}
    )
    for reg in region_codes:
        grp = grouped.get(reg)
        if grp is None or grp.empty:
            rows.append(
                {
                    "region_code": reg,
                    "lgu_count": 0,
                    "eligible_count": 0,
                    "chronic_count": 0,
                    "pct_chronic": np.nan,
                    "total_collections_window_php": 0.0,
                    "total_spending_window_php": 0.0,
                    "pooled_ratio": np.nan,
                    "untraceable_share_pooled": np.nan,
                    "gap_php_total": 0.0,
                    "median_risk": np.nan,
                }
            )
            continue

        lgu_count = int(len(grp))
        elig_mask = grp["coverage_eligible"].fillna(False).astype(bool)
        eligible_count = int(elig_mask.sum())
        chronic_count = int(
            (grp["chronic"].fillna(False).astype(bool) & elig_mask).sum()
        )
        pct_chronic = (
            chronic_count / eligible_count if eligible_count > 0 else np.nan
        )

        tot_coll = float(grp["total_collections_window_php"].fillna(0.0).sum())
        tot_spend = float(grp["total_spending_window_php"].fillna(0.0).sum())
        pooled_ratio = tot_spend / tot_coll if tot_coll > 0.0 else np.nan

        if (
            "total_untraceable_window_php" in grp.columns
            and "total_spending_with_trace_php" in grp.columns
        ):
            tot_untrace = float(grp["total_untraceable_window_php"].fillna(0.0).sum())
            tot_spend_trace = float(
                grp["total_spending_with_trace_php"].fillna(0.0).sum()
            )
        else:
            valid_trace = grp["untraceable_share_pooled"].notna() & (
                grp["total_spending_window_php"] > 0
            )
            tot_untrace = float(
                (
                    grp.loc[valid_trace, "untraceable_share_pooled"]
                    * grp.loc[valid_trace, "total_spending_window_php"]
                ).sum()
            )
            tot_spend_trace = float(
                grp.loc[valid_trace, "total_spending_window_php"].sum()
            )
        untraceable_pooled = (
            tot_untrace / tot_spend_trace if tot_spend_trace > 0.0 else np.nan
        )

        gap_total = float(grp["gap_php_total"].fillna(0.0).sum())
        risk_vals = pd.to_numeric(grp["risk"], errors="coerce").dropna()
        median_risk = float(risk_vals.median()) if len(risk_vals) > 0 else np.nan

        rows.append(
            {
                "region_code": reg,
                "lgu_count": lgu_count,
                "eligible_count": eligible_count,
                "chronic_count": chronic_count,
                "pct_chronic": pct_chronic,
                "total_collections_window_php": tot_coll,
                "total_spending_window_php": tot_spend,
                "pooled_ratio": pooled_ratio,
                "untraceable_share_pooled": untraceable_pooled,
                "gap_php_total": gap_total,
                "median_risk": median_risk,
            }
        )
    return pd.DataFrame(rows)


def compute_regional_aggregates(
    lgu_risk_df: pd.DataFrame,
    regional_context_df: pd.DataFrame,
    annual_df: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Compute PRD §6.6 regional summaries (cities & municipalities ONLY) plus
    a separate ``province_gov_summary`` table.

    Province governments are strictly excluded from the regional municipal/city
    aggregates and regional Need gap.

    Returns ``(regional_summary_df, province_gov_summary_df)``.
    """
    lgu_df = lgu_risk_df.copy()
    lgu_df["psgc10"] = lgu_df["psgc10"].astype(str)
    lgu_df["lgu_type"] = lgu_df["lgu_type"].map(_normalize_lgu_type)
    lgu_df["region_code"] = lgu_df["region_code"].astype(str)

    ctx = regional_context_df.copy()
    ctx["region_code"] = ctx["region_code"].astype(str)
    region_codes = sorted(
        set(ctx["region_code"].unique()) | set(lgu_df["region_code"].unique())
    )

    is_prov = lgu_df["lgu_type"] == "province_government"
    city_mun_df = lgu_df[~is_prov].copy()
    prov_df = lgu_df[is_prov].copy()

    reg_agg = _aggregate_subset_by_region(city_mun_df, region_codes)
    prov_agg = _aggregate_subset_by_region(
        prov_df, sorted(prov_df["region_code"].unique()) if not prov_df.empty else []
    )
    prov_agg = prov_agg.rename(columns={"lgu_count": "province_gov_count"})

    # Attach region_name and context fields onto province_gov_summary if available.
    if "region_name" in ctx.columns and not prov_agg.empty:
        prov_agg = prov_agg.merge(
            ctx[["region_code", "region_name"]].drop_duplicates("region_code"),
            on="region_code",
            how="left",
        )

    # Compute regional FY 2022-2024 average annual SEF spending from annual_df
    # (cities and municipalities only).
    ann = annual_df.copy()
    if not ann.empty:
        if "is_valid_year" not in ann.columns:
            ann = compute_annual_metrics(ann)
        ann["psgc10"] = ann["psgc10"].astype(str)
        city_mun_map = city_mun_df[["psgc10", "region_code"]].drop_duplicates("psgc10")
        ann_cm = ann.merge(city_mun_map, on="psgc10", how="inner")
        spl_cm = compute_sef_per_learner(ann_cm)
        spl_cm = spl_cm.merge(city_mun_map, on="psgc10", how="left")
        reg_spend_22_24 = (
            spl_cm.groupby("region_code", as_index=False)[
                "avg_annual_spending_2022_2024_php"
            ]
            .sum(min_count=1)
            .rename(
                columns={
                    "avg_annual_spending_2022_2024_php": "regional_avg_spending_2022_2024_php"
                }
            )
        )
    else:
        reg_spend_22_24 = pd.DataFrame(
            {
                "region_code": pd.Series(dtype="object"),
                "regional_avg_spending_2022_2024_php": pd.Series(dtype="float64"),
            }
        )

    # Standardize regional context fields without mutating caller input.
    ctx_clean = pd.DataFrame({"region_code": ctx["region_code"]})
    if "region_name" in ctx.columns:
        ctx_clean["region_name"] = ctx["region_name"]
    pov_col = _pick_col(ctx, "poverty_incidence_pct", "poverty_pct")
    lit_col = _pick_col(ctx, "functional_literacy_pct")
    lps_col = _pick_col(ctx, "learners_per_school")
    learners_col = _pick_col(ctx, "public_learners", "learners")
    schools_col = _pick_col(ctx, "public_schools", "schools")
    gaa_col = _pick_col(ctx, "gaa_per_learner_php")
    nir_col = _pick_col(ctx, "nir_status")
    reg_spl_col = _pick_col(ctx, "sef_per_learner")

    ctx_clean["poverty_incidence_pct"] = (
        pd.to_numeric(ctx[pov_col], errors="coerce") if pov_col else np.nan
    )
    ctx_clean["functional_literacy_pct"] = (
        pd.to_numeric(ctx[lit_col], errors="coerce") if lit_col else np.nan
    )
    ctx_clean["public_learners"] = (
        pd.to_numeric(ctx[learners_col], errors="coerce") if learners_col else np.nan
    )
    ctx_clean["public_schools"] = (
        pd.to_numeric(ctx[schools_col], errors="coerce") if schools_col else np.nan
    )
    if lps_col is not None:
        ctx_clean["learners_per_school"] = pd.to_numeric(
            ctx[lps_col], errors="coerce"
        )
    else:
        ctx_clean["learners_per_school"] = np.where(
            ctx_clean["public_schools"] > 0,
            ctx_clean["public_learners"] / ctx_clean["public_schools"],
            np.nan,
        )
    if gaa_col is not None:
        ctx_clean["gaa_per_learner_php"] = pd.to_numeric(ctx[gaa_col], errors="coerce")
    if nir_col is not None:
        ctx_clean["nir_status"] = ctx[nir_col]
    if reg_spl_col is not None:
        ctx_clean["_ctx_sef_per_learner"] = pd.to_numeric(
            ctx[reg_spl_col], errors="coerce"
        )
    ctx_clean = ctx_clean.drop_duplicates("region_code")

    reg = reg_agg.merge(ctx_clean, on="region_code", how="left").merge(
        reg_spend_22_24, on="region_code", how="left"
    )

    if "_ctx_sef_per_learner" in reg.columns:
        computed_spl = np.where(
            reg["regional_avg_spending_2022_2024_php"].notna()
            & (reg["public_learners"] > 0),
            reg["regional_avg_spending_2022_2024_php"] / reg["public_learners"],
            np.nan,
        )
        reg["sef_per_learner"] = reg["_ctx_sef_per_learner"].combine_first(
            pd.Series(computed_spl, index=reg.index)
        )
        reg = reg.drop(columns=["_ctx_sef_per_learner"])
    else:
        reg["sef_per_learner"] = np.where(
            reg["regional_avg_spending_2022_2024_php"].notna()
            & (reg["public_learners"] > 0),
            reg["regional_avg_spending_2022_2024_php"] / reg["public_learners"],
            np.nan,
        )

    # Regional Need gap (PRD §6.3.1): 0.50*poverty_pct + 0.25*crowding_pct + 0.25*low_literacy_pct
    reg["poverty_pct"] = _peer_percentile(reg["poverty_incidence_pct"])
    reg["crowding_pct"] = _peer_percentile(reg["learners_per_school"])
    reg["low_literacy_pct"] = _peer_percentile(-reg["functional_literacy_pct"])

    all_need_valid = (
        reg["poverty_pct"].notna()
        & reg["crowding_pct"].notna()
        & reg["low_literacy_pct"].notna()
    )
    reg["need_score"] = np.where(
        all_need_valid,
        0.50 * reg["poverty_pct"]
        + 0.25 * reg["crowding_pct"]
        + 0.25 * reg["low_literacy_pct"],
        np.nan,
    )
    reg["resource_pct"] = _peer_percentile(reg["sef_per_learner"])
    reg["need_gap"] = reg["need_score"] - reg["resource_pct"]

    return reg, prov_agg
